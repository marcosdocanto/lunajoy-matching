import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type MouseEvent,
} from "react";
import {
  genders,
  label,
  languages,
  needs,
  plans,
  services,
  states,
  urgencies,
  windows,
  type Intake,
} from "./catalog";
import { Icon, InsurerLogo, Motif } from "./Artwork";
import { SceneButton } from "./Scene";
import { Sheet } from "./Sheet";
import { currentState } from "./location";
import { enter, intro, play, selectMotion } from "./motion";
import {
  type Draft,
  featured,
  preferredLanguage,
  stateName,
} from "./preferences";

const steps = ["Care & location", "Preferences", "Schedule"];
const headings = [
  "What care do you need?",
  "What matters to you?",
  "When would you like to start?",
];
const descriptions = {
  therapy: ["Therapy", "Talk with a therapist"],
  medication: ["Medication", "Discuss prescriptions"],
  flexible: ["I’m flexible", "Balance fit and timing"],
  immediate: ["I’d like it soon", "Prioritize earlier visits"],
};
const allStates = [...featured, ...states.filter((s) => !featured.includes(s))];
const subscribe = () => () => {};
type State = Intake["state"];

function Tick() {
  return (
    <span className="tick" aria-hidden="true">
      <Icon name="check" />
    </span>
  );
}

function Group<T extends string>({
  field,
  prompt,
  options,
  selected,
  pick,
  decline,
  extra,
  hidden,
  render,
}: {
  field: keyof Intake;
  prompt: string;
  options: readonly T[];
  selected: T | T[] | undefined;
  pick: (item: T) => void;
  decline?: { text: string; pressed: boolean; toggle: () => void };
  extra?: ReactNode;
  hidden?: boolean;
  render?: (item: T) => ReactNode;
}) {
  return (
    <fieldset data-field={field} hidden={hidden}>
      <legend>
        <span>{prompt}</span>
        {extra}
      </legend>
      <div
        className={field === "preferred_time_slots" ? "picks periods" : "picks"}
      >
        {options.map((item) => (
          <button
            key={item}
            data-value={item}
            aria-pressed={
              Array.isArray(selected)
                ? selected.includes(item)
                : selected === item
            }
            onClick={() => pick(item)}
          >
            {render ? (
              render(item)
            ) : (
              <>
                <Motif name={item} />
                {label(item)}
              </>
            )}
          </button>
        ))}
        {decline && (
          <button
            data-decline=""
            aria-pressed={decline.pressed}
            onClick={decline.toggle}
          >
            {field === "gender_preference" && <Motif name="anyGender" />}
            {decline.text}
          </button>
        )}
      </div>
    </fieldset>
  );
}

function toggle<T>(values: T[] = [], value: T): T[] {
  return values.includes(value)
    ? values.filter((v) => v !== value)
    : [...values, value];
}

function Progress({ step }: { step: number }) {
  const previous = useRef(step);
  const sector = 360 / steps.length;
  const arc = sector - 20;
  const ring = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = step;
    if (from === step) return;
    const changed =
      ring.current!.querySelectorAll("circle:not(.track)")[
        Math.max(from, step)
      ];
    const frames = [
      { strokeDasharray: "0 360", opacity: 0 },
      { strokeDasharray: `${arc} 360`, opacity: 1 },
    ];
    play(changed, from < step ? frames : frames.reverse(), 460, 175);
  }, [step, arc]);
  return (
    <span className="next-ring" aria-hidden="true">
      <svg
        ref={ring}
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
        strokeDasharray={`${arc} ${360 - arc}`}
      >
        <circle
          className="track"
          cx="14"
          cy="14"
          r="12"
          pathLength="360"
          transform="rotate(-80 14 14)"
          strokeDasharray={`${arc} 20`}
        />
        {steps.map((name, i) => (
          <circle
            key={name}
            className={i <= step ? "filled" : ""}
            cx="14"
            cy="14"
            r="12"
            pathLength="360"
            transform={`rotate(${i * sector - 80} 14 14)`}
          />
        ))}
      </svg>
      <Icon name="arrow" />
    </span>
  );
}

export function IntakeForm({
  answer,
  edit,
  submit,
  announce,
  initial,
}: {
  answer: Draft;
  edit: (changes: Partial<Intake>) => void;
  submit: (input: Intake) => void;
  announce: (message: string) => void;
  initial: boolean;
}) {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [step, setStep] = useState(0);
  const [declinedNeeds, setDeclinedNeeds] = useState(false);
  const [declinedGender, setDeclinedGender] = useState(false);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [locationText, setLocationText] = useState("Use my location");
  const lookup = useRef<symbol | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const initialStep = useRef(initial);
  const reveal = useRef(false);
  const busy = locationText === "Finding your state…";
  const {
    state,
    language,
    appointment_type,
    insurance_provider,
    urgency_level,
  } = answer;
  const choices =
    state && !featured.includes(state)
      ? [...featured.slice(0, 4), state]
      : featured;
  const remaining = steps.length - step - 1;
  const progress = remaining
    ? `${remaining} step${remaining === 1 ? "" : "s"} left`
    : "Final step";
  const locked =
    !ready ||
    !appointment_type ||
    !state ||
    !language ||
    (step >= 1 && !insurance_provider) ||
    (step === 2 && !urgency_level);

  useLayoutEffect(() => {
    const first = initialStep.current && step === 0;
    intro(first);
    if (!first) {
      window.scrollTo(0, 0);
      title.current?.focus({ preventScroll: true });
    }
    if (step > 0) initialStep.current = false;
    return () => {
      lookup.current = null;
    };
  }, [step]);
  useLayoutEffect(() => {
    if (!reveal.current) return;
    reveal.current = false;
    document
      .querySelectorAll(
        '[data-field="state"], [data-field="language"], #navigation',
      )
      .forEach((el, i) => enter(el, 25 + i * 55, 8));
  }, [appointment_type]);

  function closePicker() {
    lookup.current = null;
    setAnchor(null);
    setLocationText("Use my location");
  }
  function chooseState(value: State) {
    closePicker();
    edit({ state: value });
    announce("");
  }
  // Manual choices, reset and step changes invalidate outstanding browser callbacks.
  async function suggestState(explicit = false) {
    if (!navigator.geolocation) return;
    const ticket = Symbol();
    lookup.current = ticket;
    try {
      if (!explicit) {
        const permission = await navigator.permissions?.query({
          name: "geolocation",
        });
        if (permission?.state !== "granted" || ticket !== lookup.current)
          return;
      } else setLocationText("Finding your state…");
      const code = await currentState();
      if (ticket !== lookup.current) return;
      if (!code) throw Error("Uncertain state");
      chooseState(code);
      announce(
        `${stateName(code)} suggested from your location. Change it if you live elsewhere.`,
      );
      requestAnimationFrame(() => {
        const button = document.querySelector(
          '[data-field="state"] [aria-pressed="true"]',
        );
        if (button && document.querySelector("#next:enabled"))
          selectMotion(button, true);
      });
    } catch (error) {
      if (!explicit || ticket !== lookup.current) return;
      setLocationText(
        typeof error === "object" &&
          error &&
          "code" in error &&
          error.code === 1
          ? "Location off · Choose a state"
          : "Choose a U.S. state below",
      );
    }
  }
  function chooseCare(service: Intake["appointment_type"]) {
    const changes: Partial<Intake> = { appointment_type: service };
    if (!appointment_type) {
      changes.language = preferredLanguage();
      reveal.current = true;
      announce(
        changes.language
          ? `${label(changes.language)} selected. Choose the state where you live or change the language.`
          : "Choose the state where you live and your preferred language.",
      );
      void suggestState();
    }
    if (service === "medication") {
      changes.clinical_needs = undefined;
      setDeclinedNeeds(false);
    }
    edit(changes);
  }
  function move(target: number) {
    lookup.current = null;
    announce("");
    setStep(target);
  }
  function next() {
    if (locked) return;
    if (remaining) return move(step + 1);
    if (
      appointment_type &&
      state &&
      language &&
      insurance_provider &&
      urgency_level
    ) {
      submit({
        ...answer,
        appointment_type,
        state,
        language,
        insurance_provider,
        urgency_level,
        clinical_needs: answer.clinical_needs ?? [],
        preferred_time_slots: answer.preferred_time_slots ?? [],
      });
    }
  }
  function animateChoice(event: MouseEvent<HTMLDivElement>) {
    const button = (event.target as Element).closest(
      "button[data-value],button[data-decline]",
    );
    if (button)
      requestAnimationFrame(() => {
        if (button.isConnected) selectMotion(button, locked);
      });
  }

  return (
    <section id="intake" aria-labelledby="title">
      <span id="step-name" className="sr" aria-live="polite">
        Step {step + 1} of {steps.length}, {steps[step]}
      </span>
      <h1 id="title" tabIndex={-1} ref={title}>
        {headings[step]}
      </h1>
      {step === 0 && (
        <p id="hint">
          We’ll look for clinicians licensed in the state where you live.
        </p>
      )}
      <div id="choices" key={step} onClick={animateChoice}>
        {step === 0 && (
          <>
            <fieldset data-field="appointment_type">
              <legend className="sr">Type of care</legend>
              <div className="pair">
                {services.map((service) => (
                  <SceneButton
                    key={service}
                    name={service}
                    disabled={!ready}
                    selected={appointment_type === service}
                    title={descriptions[service][0]}
                    description={descriptions[service][1]}
                    onSelect={() => chooseCare(service)}
                  >
                    <Tick />
                  </SceneButton>
                ))}
              </div>
            </fieldset>
            <Group
              field="state"
              prompt="Which state do you live in?"
              options={choices}
              hidden={!appointment_type}
              selected={state}
              pick={chooseState}
              render={stateName}
              extra={
                <button
                  id="all"
                  aria-haspopup="dialog"
                  onClick={(e) => {
                    lookup.current = null;
                    e.currentTarget.focus({ preventScroll: true });
                    setAnchor(e.currentTarget);
                  }}
                >
                  All states
                </button>
              }
            />
            <Group
              field="language"
              prompt="Which language do you prefer?"
              options={languages}
              hidden={!appointment_type}
              selected={language}
              pick={(language) => edit({ language })}
            />
          </>
        )}
        {step === 1 && (
          <>
            {appointment_type === "therapy" && (
              <Group
                field="clinical_needs"
                prompt="What would you like support with?"
                options={needs}
                selected={answer.clinical_needs}
                pick={(value) => {
                  edit({
                    clinical_needs: toggle(answer.clinical_needs, value),
                  });
                  setDeclinedNeeds(false);
                }}
                decline={{
                  text: "Prefer not to say",
                  pressed: declinedNeeds,
                  toggle: () => {
                    edit({ clinical_needs: undefined });
                    setDeclinedNeeds(!declinedNeeds);
                  },
                }}
              />
            )}
            <Group
              field="gender_preference"
              prompt="Clinician gender"
              options={genders}
              selected={answer.gender_preference}
              pick={(value) => {
                edit({
                  gender_preference:
                    answer.gender_preference === value ? undefined : value,
                });
                setDeclinedGender(false);
              }}
              decline={{
                text: "No preference",
                pressed: declinedGender,
                toggle: () => {
                  edit({ gender_preference: undefined });
                  setDeclinedGender(!declinedGender);
                },
              }}
            />
            <Group
              field="insurance_provider"
              prompt="Who’s your insurer?"
              options={plans}
              selected={insurance_provider}
              pick={(insurance_provider) => edit({ insurance_provider })}
              render={(plan) => (
                <>
                  <InsurerLogo plan={plan} />
                  <Tick />
                </>
              )}
            />
          </>
        )}
        {step === 2 && (
          <>
            <fieldset data-field="urgency_level">
              <legend className="sr">Timing</legend>
              <div className="pair">
                {urgencies.map((value) => (
                  <SceneButton
                    key={value}
                    name={value}
                    disabled={!ready}
                    selected={urgency_level === value}
                    title={descriptions[value][0]}
                    description={descriptions[value][1]}
                    onSelect={() => edit({ urgency_level: value })}
                  >
                    <Tick />
                  </SceneButton>
                ))}
              </div>
            </fieldset>
            <Group
              field="preferred_time_slots"
              prompt="What time works best?"
              options={windows}
              selected={answer.preferred_time_slots}
              pick={(value) =>
                edit({
                  preferred_time_slots: toggle(
                    answer.preferred_time_slots,
                    value,
                  ),
                })
              }
            />
          </>
        )}
      </div>
      <div id="navigation" hidden={!appointment_type}>
        <button id="previous" hidden={!step} onClick={() => move(step - 1)}>
          <Icon name="back" />
          <span>Back</span>
        </button>
        <button
          id="next"
          aria-describedby="next-progress"
          title={progress}
          disabled={locked}
          onClick={next}
        >
          {remaining ? "Continue" : "Find my matches"}
          <Progress step={step} />
        </button>
        <span id="next-progress" hidden>
          {progress}
        </span>
      </div>
      {anchor && (
        <Sheet title="State of residence" anchor={anchor} close={closePicker}>
          {navigator.geolocation && (
            <>
              <button
                className="option"
                data-locate=""
                aria-busy={busy || undefined}
                onClick={() => {
                  if (!busy) void suggestState(true);
                }}
              >
                <span role="status">{locationText}</span>
                <Icon name="locate" />
              </button>
              <hr />
            </>
          )}
          {allStates.map((code, i) => (
            <Fragment key={code}>
              {i === featured.length && <hr />}
              <button
                className="option"
                data-option={code}
                aria-pressed={state === code}
                onClick={() => chooseState(code)}
              >
                {stateName(code)}
                {state === code && <Icon name="check" />}
              </button>
            </Fragment>
          ))}
        </Sheet>
      )}
    </section>
  );
}
