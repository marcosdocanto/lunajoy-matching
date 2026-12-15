import { useRef, useState, type ReactNode, type MouseEvent } from "react";
import type { Clinician } from "../matching/directory";
import { type Intake, label, needs, windows } from "./catalog";
import { list, stateName } from "./preferences";
import { Icon, InsurerLogo, Portrait } from "./Artwork";
import { enter, motionAllowed } from "./motion";
import type { Result, Preview, Calendar } from "./Visit";

export type Person = Omit<Clinician, "active">;
type Details = {
  row: Result;
  person: Person;
  input: Intake;
  calendar: Calendar;
};

function Explanation({
  row,
  person,
  input,
  calendar,
  open,
  first,
}: Details & { open: boolean; first: string }) {
  const service =
    input.appointment_type === "therapy" ? "Therapy" : "Medication management";
  const others = person.languages
    .filter((code) => code !== input.language)
    .map(label);
  const matches = new Set(row.overlapping_attributes);
  const matching = (codes: readonly string[]) =>
    codes
      .filter((code) => matches.has(code))
      .map((code) => label(code).toLowerCase());
  const topics = matching(needs);
  const periods = matching(windows);
  const facts: ReactNode[] = [];
  function add(
    symbol: "heart" | "person" | "calendar" | "info",
    text: ReactNode,
  ) {
    facts.push(
      <li key={symbol}>
        <Icon name={symbol} />
        <span>{text}</span>
      </li>,
    );
  }
  if (topics.length) add("heart", `Support for ${list.format(topics)}`);
  if (matches.has(person.gender))
    add("person", "Matches your clinician gender preference");
  if (periods.length && row.next_preferred_slot) {
    const timing = list.format(periods);
    const hours = timing[0].toUpperCase() + timing.slice(1);
    add(
      "calendar",
      row.next_slot === row.next_preferred_slot ? (
        `${hours} appointments available`
      ) : (
        <>
          {hours} availability{" "}
          <span className="preferred-opening">
            {calendar.friendlySlot(row.next_preferred_slot)}
          </span>
        </>
      ),
    );
  } else if (input.preferred_time_slots.length && row.next_slot) {
    add("calendar", "No openings during your preferred hours");
  }
  if (row.unmatched_needs.length) {
    const missing = list.format(
      row.unmatched_needs.map((code) => label(code).toLowerCase()),
    );
    add(
      "info",
      `${first} doesn’t list ${missing} as ${row.unmatched_needs.length === 1 ? "a specialty" : "specialties"}`,
    );
  }
  return (
    <section
      className="explanation"
      id={`detail-${row.clinician_id}`}
      aria-labelledby={`reason-${row.clinician_id}`}
      hidden={!open}
    >
      <div className="reason">
        <h4 id={`reason-${row.clinician_id}`}>
          {service} in {label(input.language)}
        </h4>
        <p>
          {first} is licensed in {stateName(input.state)}
          {others.length ? " and also speaks " + list.format(others) : ""}.
        </p>
        {!!facts.length && <ul className="facts">{facts}</ul>}
      </div>
      <div className="score">
        <div>
          Match score{" "}
          <strong>
            {row.score} <span>/ 100</span>
          </strong>
        </div>
        <small>
          Reflects your preferences and availability. It doesn’t rate care
          quality.
        </small>
      </div>
    </section>
  );
}

export function Profile({
  row,
  person,
  input,
  calendar,
  leader,
  selected,
  preview,
  busy,
}: Details & {
  leader: boolean;
  selected?: string;
  preview: (value: Preview) => void;
  busy: boolean;
}) {
  const article = useRef<HTMLElement>(null);
  const [manual, setManual] = useState<boolean>();
  const [wasLeader, setWasLeader] = useState(leader);
  // A newly ranked leader opens once. A manual close survives redraws.
  if (wasLeader !== leader) {
    setWasLeader(leader);
    if (leader && manual === false) setManual(undefined);
  }
  const open = manual ?? leader;
  const first = row.full_name.split(" ")[0];
  const id = row.clinician_id;
  const slot = selected ?? row.next_slot;
  const more = row.open_slots.length - 1;
  const date = slot && calendar.friendlySlot(slot, !selected, true);
  const focus = person.specialties.length
    ? person.specialties.map(label).join(" · ")
    : "Medication management";
  function schedule(
    event: MouseEvent<HTMLButtonElement>,
    origin: Preview["origin"],
  ) {
    if (busy || !slot) return;
    event.currentTarget.focus({ preventScroll: true });
    preview({ row, origin });
  }
  function toggle(event: MouseEvent<HTMLButtonElement>) {
    setManual(!open);
    if (open) return;
    const button = event.currentTarget;
    requestAnimationFrame(() => {
      const el = article.current;
      if (!el || button.getAttribute("aria-expanded") !== "true") return;
      enter(el.querySelector(".explanation"), 0, 6);
      const target = el.offsetHeight <= innerHeight ? el : button;
      target.scrollIntoView({
        block: "start",
        behavior: motionAllowed() ? "smooth" : "instant",
      });
    });
  }
  return (
    <article
      ref={article}
      id={`row-${id}`}
      data-clinician={id}
      data-expanded={manual}
    >
      <div className="profile">
        <Portrait id={id} />
        <div className="about">
          <h3>{row.full_name}</h3>
          <p>{focus}</p>
          {row.insurance_listed && (
            <InsurerLogo plan={input.insurance_provider} />
          )}
        </div>
        <div className="time">
          {slot ? (
            <>
              <span className="opening-label">
                {selected ? "Selected time · Demo" : "Next opening"}
              </span>
              {more > 0 ? (
                <button
                  className="more-times"
                  data-more-slots={id}
                  aria-haspopup="dialog"
                  onClick={(event) => schedule(event, "more-slots")}
                >
                  {date} <span className="extra-count">+{more}</span>
                  <span className="sr">
                    {" "}
                    {more === 1 ? "more time" : "more times"} with{" "}
                    {row.full_name}
                  </span>
                </button>
              ) : (
                date
              )}
            </>
          ) : (
            <span>No openings listed</span>
          )}
        </div>
        <div className="actions">
          <button
            className="why"
            aria-expanded={open}
            aria-controls={`detail-${id}`}
            onClick={toggle}
          >
            Why {first}?<Icon name="plus" />
          </button>
          <button
            className="schedule"
            data-schedule={id}
            aria-haspopup="dialog"
            aria-label={`${selected ? "Selected time for" : "Schedule with"} ${row.full_name}`}
            disabled={!slot}
            onClick={(event) => schedule(event, "schedule")}
          >
            <Icon name={selected ? "check" : "calendar"} />
            {selected ? "Selected" : "Schedule"}
          </button>
        </div>
      </div>
      <Explanation
        row={row}
        person={person}
        input={input}
        calendar={calendar}
        open={open}
        first={first}
      />
    </article>
  );
}
