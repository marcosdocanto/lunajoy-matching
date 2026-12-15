import Fraction from "fraction.js";
import type { Intake } from "../intake/catalog";
import type { Snapshot } from "../server/schedule";
import type { Clinician } from "./directory";
import type { Policy } from "./policy";
import { summarizeSlots } from "./time";
import { toResult } from "./explain";
type Signal = keyof Policy["flexible"];
type Values = Partial<Record<Signal, number>>;
export function rank(
  i: Intake,
  rows: Clinician[],
  snapshot: Snapshot,
  policy: Policy,
  t: Date,
) {
  if (i.appointment_type === "medication") i = { ...i, clinical_needs: [] };
  const schedules = new Map(
    snapshot.rows.map((row) => [row.clinician_id, row]),
  );
  return rows
    .map((profile) => {
      const { clinician_id, gender: specialist, plans, specialties } = profile;
      const schedule = schedules.get(clinician_id);
      if (!schedule || snapshot.service !== i.appointment_type)
        throw Error("Missing schedule");
      const slots = summarizeSlots(schedule.slots, i, t, policy);
      const covered = i.clinical_needs.filter((n) => specialties.includes(n));
      const listed = plans.some(
        (p) =>
          p.plan === i.insurance_provider &&
          p.state === i.state &&
          p.service === i.appointment_type,
      );
      const gender = specialist === i.gender_preference;
      const signals: Values = {},
        weights: Values = {};
      let sum = new Fraction(0),
        total = new Fraction(0);
      function add(key: Signal, value: Fraction | number) {
        const weight = policy[i.urgency_level][key];
        weights[key] = weight;
        signals[key] = value.valueOf();
        sum = sum.add(new Fraction(value).mul(weight));
        total = total.add(weight);
      }
      add("plan", +listed);
      add("access", slots.access);
      add(
        "capacity",
        schedule.capacity
          ? new Fraction(schedule.capacity - schedule.booked, schedule.capacity)
          : 0,
      );
      if (i.gender_preference) add("gender", +gender);
      if (i.clinical_needs.length)
        add("focus", new Fraction(covered.length, i.clinical_needs.length));
      if (i.preferred_time_slots.length)
        add("window", Number(!!slots.next_preferred_slot));
      const score = sum.mul(100).div(total).add(1, 2).floor().valueOf();
      const reasons = Object.entries(signals).map(
        ([key, value]) =>
          key + (value === 0 ? "_none" : value === 1 ? "_full" : "_partial"),
      );
      return {
        result: toResult({
          input: i,
          profile,
          slots,
          listed,
          covered,
          gender,
          score,
          t,
        }),
        audit: { clinician_id, score, signals, weights, reasons },
      };
    })
    .sort(
      ({ result: a }, { result: b }) =>
        Number(b.available) - Number(a.available) ||
        b.score - a.score ||
        Date.parse(a.next_slot || "") - Date.parse(b.next_slot || "") ||
        (a.clinician_id < b.clinician_id
          ? -1
          : a.clinician_id > b.clinician_id
            ? 1
            : 0),
    );
}
export type Decision = ReturnType<typeof rank>[number];
