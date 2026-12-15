import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { label, type Intake, urgencies } from "./catalog";
import { Icon } from "./Artwork";
import { Profile, type Person } from "./Profile";
import {
  Booking,
  createCalendar,
  type Selection,
  type Preview,
  type Result,
} from "./Visit";
import { Sheet } from "./Sheet";
import { localZone, stateName } from "./preferences";
import { play, showMatches } from "./motion";

export type Matches = {
  people: Map<string, Person>;
  rows: Result[];
  evaluatedAt: string;
  summary: string;
  count: string;
};
export type Search = {
  input: Intake;
  data?: Matches;
  busy: boolean;
  failed?: boolean;
  reveal: boolean;
};

function TimeZones({
  selected,
  choose,
  close,
}: {
  selected: string;
  choose: (zone: string) => void;
  close: () => void;
}) {
  const zones = new Set([
    localZone(),
    selected,
    "America/New_York",
    "America/Chicago",
    "America/Denver",
    "America/Los_Angeles",
    "UTC",
    ...Intl.supportedValuesOf("timeZone"),
  ]);
  return (
    <Sheet title="Time zone" close={close}>
      <div className="zones">
        {Array.from(zones, (zone) => (
          <button
            key={zone}
            className="option"
            data-zone={zone}
            aria-pressed={zone === selected}
            onClick={() => choose(zone)}
          >
            {zone.replaceAll("_", " ")}
            {zone === selected && <Icon name="check" />}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function Empty({
  people,
  input,
  edit,
}: {
  people: Map<string, Person>;
  input: Intake;
  edit: () => void;
}) {
  const local = [...people.values()].filter(
    (p) =>
      p.services.includes(input.appointment_type) &&
      p.licensed_states.includes(input.state),
  );
  const available = [...new Set(local.flatMap((p) => p.languages))];
  const key = local.length ? "language" : "state";
  return (
    <div className="empty">
      <h3>
        No {label(input.language)}-speaking{" "}
        {input.appointment_type === "therapy" ? "therapists" : "prescribers"} in{" "}
        {stateName(input.state)} in this demo.
      </h3>
      <p>
        {local.length
          ? "Languages offered here include " +
            available.map(label).join(", ") +
            "."
          : "Check your state of residence or try another type of care."}
      </p>
      <button className="cta" data-change={key} onClick={edit}>
        Change {key}
      </button>
    </div>
  );
}

export function Results({
  search: { input, data, busy, failed, reveal },
  chosen,
  setChosen,
  refresh,
  reset,
  edit,
  announce,
}: {
  search: Search;
  chosen: Selection | null;
  setChosen: (selection: Selection | null) => void;
  refresh: (input: Intake, reveal?: boolean) => void;
  reset: () => void;
  edit: () => void;
  announce: (message: string) => void;
}) {
  const [zonePicker, setZonePicker] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const count = useRef<HTMLHeadingElement>(null);
  const people = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const zone = input.time_zone;
  const city = zone
    .split("/")
    .at(-1)!
    .replaceAll("_", " ")
    .replace(/^Sao Paulo$/, "São Paulo");
  const calendar = useMemo(
    () => (data?.rows.length ? createCalendar(zone, data.evaluatedAt) : null),
    [zone, data],
  );
  const hasRows = !!data?.rows.length;
  useLayoutEffect(() => {
    if (busy) return;
    if (reveal || failed) {
      count.current?.focus({ preventScroll: true });
      if (data) showMatches();
    } else {
      for (const el of [summary.current, people.current])
        play(el, [{ opacity: 0.25 }, { opacity: 1 }], 160);
    }
  }, [busy, data, reveal, failed]);
  function changeZone(time_zone: string) {
    setZonePicker(false);
    if (time_zone !== zone) refresh({ ...input, time_zone }, true);
  }
  function confirm(selection: Selection | null) {
    if (!calendar) return;
    setChosen(selection);
    setPreview(null);
    announce(
      selection
        ? `Time selected for ${calendar.slotLabel(selection.slot)}. No appointment was booked.`
        : "Selection cleared.",
    );
  }

  return (
    <section id="results" aria-labelledby="count" aria-busy={busy || undefined}>
      <h1 className="sr">Your clinician matches</h1>
      <div className="overview">
        <h2 id="count" tabIndex={-1} ref={count}>
          {failed
            ? "Unable to update matches"
            : (data?.count ?? "Finding care…")}
        </h2>
        <div className="priority" role="group" aria-label="Timing preference">
          {urgencies.map((urgency_level) => (
            <button
              key={urgency_level}
              data-time={urgency_level}
              aria-pressed={urgency_level === input.urgency_level}
              onClick={() => {
                if (urgency_level !== input.urgency_level)
                  refresh({ ...input, urgency_level });
              }}
            >
              {urgency_level === "flexible"
                ? "I’m flexible"
                : "I’d like it soon"}
            </button>
          ))}
        </div>
        <p
          id="summary"
          ref={summary}
          className={
            data?.rows.some((row) => row.available) ? "comparison" : undefined
          }
        >
          {failed ? "Check the local server and try again." : data?.summary}
        </p>
      </div>
      <div id="people" ref={people}>
        {failed && (
          <button
            className="cta"
            id="retry"
            onClick={() => refresh(input, true)}
          >
            Try again
          </button>
        )}
        {data &&
          (calendar ? (
            data.rows.map((row, index) => (
              <Profile
                key={row.clinician_id}
                row={row}
                person={data.people.get(row.clinician_id)!}
                input={input}
                calendar={calendar}
                leader={index === 0}
                busy={busy}
                selected={
                  chosen?.id === row.clinician_id ? chosen.slot : undefined
                }
                preview={setPreview}
              />
            ))
          ) : (
            <Empty people={data.people} input={input} edit={edit} />
          ))}
      </div>
      <footer className="results-footer">
        <div className="result-options">
          <button
            id="zone"
            aria-haspopup="dialog"
            hidden={!hasRows}
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              setZonePicker(true);
            }}
          >
            <span>Times shown in {city}</span> <Icon name="pencil" />
            <span className="sr">Change time zone</span>
          </button>
          <button id="reset" onClick={reset}>
            <Icon name="restart" />
            Start over
          </button>
        </div>
      </footer>
      {zonePicker && (
        <TimeZones
          selected={zone}
          choose={changeZone}
          close={() => setZonePicker(false)}
        />
      )}
      {preview && calendar && (
        <Booking
          preview={preview}
          chosen={chosen}
          input={input}
          calendar={calendar}
          close={() => setPreview(null)}
          confirm={confirm}
        />
      )}
    </section>
  );
}
