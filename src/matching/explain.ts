import { label, type Intake } from "../intake/catalog";
import type { Clinician } from "./directory";
import type { SlotSummary } from "./time";
export type Facts = {
  input: Intake;
  profile: Clinician;
  slots: SlotSummary;
  listed: boolean;
  covered: string[];
  gender: boolean;
  score: number;
  t: Date;
};
export function toResult({
  input: i,
  profile: c,
  slots: s,
  listed,
  covered,
  gender,
  score,
  t,
}: Facts) {
  const { available, next_slot, next_preferred_slot } = s;
  const overlapping_attributes = [
    i.state,
    i.language,
    i.appointment_type,
    ...(listed ? [i.insurance_provider] : []),
    ...covered,
    ...s.matched,
    ...(gender ? [c.gender] : []),
  ];
  const unmatched_needs = i.clinical_needs.filter((n) => !covered.includes(n));
  const focus = covered.length
    ? " and works with " +
      new Intl.ListFormat("en").format(
        covered.map((n) => label(n).toLowerCase()),
      )
    : "";
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone: i.time_zone,
    dateStyle: "short",
  });
  const today =
    next_slot && date.format(t) === date.format(Date.parse(next_slot));
  const explanation =
    (today ? "Available today. " : "") +
    "Offers " +
    (i.appointment_type === "therapy" ? "therapy" : "medication management") +
    " in " +
    label(i.language) +
    focus +
    ". " +
    label(i.insurance_provider) +
    (listed ? " is listed." : " is not listed.");
  return {
    clinician_id: c.clinician_id,
    full_name: c.full_name,
    score,
    available,
    open_slots: s.open_slots,
    next_slot,
    next_preferred_slot,
    insurance_listed: listed,
    overlapping_attributes,
    unmatched_needs,
    explanation,
  };
}
export type MatchResult = ReturnType<typeof toResult>;
