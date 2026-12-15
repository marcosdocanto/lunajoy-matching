import type { Intake } from "../intake/catalog";
import type { Slot } from "../server/schedule";
import type { Policy } from "./policy";
type Window = Intake["preferred_time_slots"][number];
function windowFor(h: number): Window | null {
  if (h < 6 || h >= 22) return null;
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}
export function openStarts(
  slots: Slot[],
  service: Intake["appointment_type"],
  t: Date,
) {
  const starts = new Set<number>();
  const end = +t + 336 * 3600000;
  for (const slot of slots) {
    if (!slot.open || (slot.service && slot.service !== service)) continue;
    const start = Date.parse(slot.starts_at);
    if (start > +t && start <= end) starts.add(start);
  }
  return starts;
}

export function summarizeSlots(
  slots: Slot[],
  input: Intake,
  t: Date,
  policy: Policy,
) {
  const clock = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hourCycle: "h23",
    timeZone: input.time_zone,
  });
  const ordered = [...openStarts(slots, input.appointment_type, t)].sort(
    (a, b) => a - b,
  );
  const overlaps = new Set<Window>();
  const open_slots: string[] = [];
  let next_preferred_slot: string | null = null;
  for (const start of ordered) {
    const iso = new Date(start).toISOString();
    open_slots.push(iso);
    const w = windowFor(Number(clock.format(start)));
    if (w && input.preferred_time_slots.includes(w)) {
      overlaps.add(w);
      next_preferred_slot ??= iso;
    }
  }
  const next = ordered[0] ?? Infinity;
  return {
    available: isFinite(next),
    access:
      policy.access.find(([hours]) => next - +t <= hours * 3600000)?.[1] ?? 0,
    open_slots,
    next_slot: open_slots.at(0) ?? null,
    next_preferred_slot,
    matched: input.preferred_time_slots.filter((w) => overlaps.has(w)),
  };
}
export type SlotSummary = ReturnType<typeof summarizeSlots>;
