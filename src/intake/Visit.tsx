import { useState } from "react";
import { type Intake, label } from "./catalog";
import { shortWait } from "./comparison";
import { Portrait } from "./Artwork";
import { Sheet } from "./Sheet";
import type { MatchResult } from "../matching/explain";

export type Result = MatchResult;
export type Selection = { id: string; slot: string };
export type Preview = { row: Result; origin: "schedule" | "more-slots" };
export type Calendar = ReturnType<typeof createCalendar>;

// Demo openings roll by seconds. Keep a preview only if its UTC minute is still open.
export function reconcileSelection(
  previous: Selection | null,
  rows: Result[],
): Selection | null {
  if (!previous) return null;
  const row = rows.find((row) => row.clinician_id === previous.id);
  const minute = (start: string) => Math.floor(Date.parse(start) / 60000);
  const slot = row?.open_slots.find((s) => minute(s) === minute(previous.slot));
  return slot ? { id: previous.id, slot } : null;
}

export function createCalendar(timeZone: string, evaluatedAt: string) {
  const format = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { timeZone, ...opts });
  const dayParts = {
    weekday: "short",
    month: "short",
    day: "numeric",
  } as const;
  const timeParts = { hour: "numeric", minute: "2-digit" } as const;
  const day = format(dayParts);
  const clock = format(timeParts);
  const zoned = format({ ...timeParts, timeZoneName: "short" });
  const full = format({ ...dayParts, ...timeParts, timeZoneName: "short" });
  const parts = format({ year: "numeric", month: "numeric", day: "numeric" });

  // Differences between local calendar dates survive daylight-saving changes.
  function localDay(slot: string) {
    const values = parts.formatToParts(new Date(slot));
    const value = (key: string) =>
      Number(values.find((p) => p.type === key)?.value);
    return Date.UTC(value("year"), value("month") - 1, value("day")) / 86400000;
  }
  const today = localDay(evaluatedAt);
  function slotLabel(slot: string) {
    return full.format(new Date(slot));
  }
  function friendlySlot(slot: string, showWait = false, compact = false) {
    const instant = new Date(slot);
    const wait = showWait && shortWait(slot, evaluatedAt);
    const days = localDay(slot) - today;
    const date =
      days === 0 ? "Today" : days === 1 ? "Tomorrow" : day.format(instant);
    const prefix = wait
      ? wait[0].toUpperCase() + wait.slice(1) + " ·"
      : date + (compact ? " ·" : " at");
    return (
      <time dateTime={slot} title={slotLabel(slot)}>
        {prefix} <b>{clock.format(instant)}</b>
      </time>
    );
  }
  function groupedSlots(slots: string[]) {
    const groups = new Map<string, { slot: string; time: string }[]>();
    for (const slot of [...slots].sort()) {
      const instant = new Date(slot);
      const pieces = zoned.formatToParts(instant);
      const zone = pieces.find((p) => p.type === "timeZoneName")?.value;
      // Separate repeated wall times on the fall daylight-saving transition.
      const heading = day.format(instant) + " · " + zone;
      const group = groups.get(heading) ?? [];
      group.push({ slot, time: clock.format(instant) });
      groups.set(heading, group);
    }
    return groups;
  }
  return { slotLabel, friendlySlot, groupedSlots };
}

export function Booking({
  preview: { row, origin },
  chosen,
  input,
  calendar,
  close,
  confirm,
}: {
  preview: Preview;
  chosen: Selection | null;
  input: Intake;
  calendar: Calendar;
  close: () => void;
  confirm: (selection: Selection | null) => void;
}) {
  const id = row.clinician_id;
  const selected = chosen?.id === id ? chosen.slot : undefined;
  const slots = row.open_slots;
  const [active, setActive] = useState(selected ?? row.next_slot ?? slots[0]);
  const action = selected
    ? active === selected
      ? "Done"
      : "Update time"
    : chosen
      ? "Replace selected time"
      : "Confirm time";
  return (
    <Sheet
      title={selected ? "Your selected time" : "Schedule a visit"}
      close={close}
    >
      <div className="booking" data-origin={origin}>
        <div className="booking-person">
          <Portrait id={id} />
          <div>
            <h3>{row.full_name}</h3>
            <p>
              {label(input.appointment_type)} · {label(input.language)}
            </p>
          </div>
        </div>
        {Array.from(calendar.groupedSlots(slots), ([heading, group]) => (
          <fieldset key={heading}>
            <legend>{heading}</legend>
            <div className="slot-options">
              {group.map(({ slot, time }) => (
                <button
                  key={slot}
                  className="slot"
                  data-slot={slot}
                  aria-label={calendar.slotLabel(slot)}
                  aria-pressed={slot === active}
                  onClick={() => setActive(slot)}
                >
                  {time}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="booking-footer">
          <p className="demo-note">
            This is a demo. No appointment will be booked.
          </p>
          <button
            className="cta"
            data-confirm={id}
            onClick={() => confirm({ id, slot: active })}
          >
            {action}
          </button>
          {selected && (
            <button data-clear="" onClick={() => confirm(null)}>
              Clear selection
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
