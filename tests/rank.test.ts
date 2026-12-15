import { it, expect } from "vitest";
import { input, rows, snapshot, t, expected } from "./fixtures/reference";
import { policy } from "../src/matching/policy";
import { rank } from "../src/matching/rank";
const pair = rows.slice(0, 2);
const evaluate = (i = input, r = pair, s = snapshot) =>
  rank(i, r, s, policy, t);
it("reproduces both modes and removes inactive weights", () => {
  for (const [mode, values] of Object.entries(expected)) {
    const i =
      mode === "immediate"
        ? { ...input, urgency_level: "immediate" as const }
        : mode === "flexible"
          ? input
          : {
              ...input,
              gender_preference: undefined,
              clinical_needs: [],
              preferred_time_slots: [],
            };
    expect(
      evaluate(i).map(({ result: r }) => [r.clinician_id, r.score]),
    ).toEqual(values);
  }
  const nora = evaluate()[1].result;
  expect(nora.explanation).toContain("Aetna is not listed");
  expect(nora.explanation).toContain("today");
  expect(JSON.stringify(nora)).not.toMatch(/weights|capacity|booked/);
  expect(evaluate(input, pair.toReversed())).toEqual(evaluate());
});
it("checks partial coverage, state and service, medication and zero capacity", () => {
  const modified = {
    ...pair[0],
    specialties: ["anxiety"] as const,
    plans: [
      { state: "CA", service: "therapy", plan: "aetna" },
      { state: "NY", service: "medication", plan: "aetna" },
    ] as const,
  };
  const profile = {
    ...modified,
    specialties: [...modified.specialties],
    plans: [...modified.plans],
  };
  const d = evaluate(input, [profile])[0];
  expect(d.result).toMatchObject({
    insurance_listed: false,
    unmatched_needs: ["trauma"],
  });
  expect(d.audit.signals.focus).toBe(0.5);
  expect(
    evaluate({ ...input, appointment_type: "medication" }, [profile], {
      ...snapshot,
      service: "medication",
    })[0].audit.weights.focus,
  ).toBeUndefined();
  expect(
    evaluate(input, [profile], {
      ...snapshot,
      rows: [{ ...snapshot.rows[0], booked: 0, capacity: 0, slots: [] }],
    })[0].audit.signals.capacity,
  ).toBe(0);
});
it("orders by availability, score, start and id and rounds half up", () => {
  const [a, b] = snapshot.rows;
  const equal = [pair[0], { ...pair[0], clinician_id: "c02" }].reverse();
  const scores = (booked: number) =>
    evaluate(input, equal, {
      ...snapshot,
      rows: [a, { ...a, clinician_id: "c02", booked }],
    }).map((d) => d.result);
  expect(scores(2)[0].clinician_id).toBe("c01");
  expect(scores(8)[1].score).toBe(78);
  expect(scores(3)[1].score).toBe(81);
  const mixed = evaluate(input, [pair[0], { ...pair[1], specialties: [] }], {
    ...snapshot,
    rows: [
      { ...a, slots: [] },
      { ...b, slots: [{ starts_at: "2027-01-22T22:00:00Z", open: true }] },
    ],
  });
  expect(mixed[0].result.clinician_id).toBe("c02");
  expect(mixed[1].result).toMatchObject({
    available: false,
    open_slots: [],
    next_slot: null,
    next_preferred_slot: null,
  });
});
