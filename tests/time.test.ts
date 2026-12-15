import { it, expect } from "vitest";
import { input, t } from "./fixtures/reference";
import { summarizeSlots } from "../src/matching/time";
import { policy } from "../src/matching/policy";
const slot = (ms: number) => ({
  starts_at: new Date(ms).toISOString(),
  open: true,
});
it("checks elapsed time to millisecond precision", () => {
  for (const [offset, scores] of [
    [0, [1, 0.8, 0.4, 0.1]],
    [1, [0.8, 0.4, 0.1, 0]],
  ] as const)
    expect(
      [1, 24, 72, 336].map(
        (h) =>
          summarizeSlots([slot(+t + h * 3600000 + offset)], input, t, policy)
            .access,
      ),
    ).toEqual(scores);
});
it("ignores ineligible starts and preserves the first preferred time separately", () => {
  const first = slot(+t + 179 * 60000),
    preferred = slot(+t + 180 * 60000);
  expect(
    summarizeSlots(
      [
        preferred,
        slot(+t + 336 * 3600000 + 1),
        { ...preferred, starts_at: preferred.starts_at.replace(".000Z", "Z") },
        slot(+t),
        slot(+t - 1),
        { ...slot(+t + 1), open: false },
        { ...slot(+t + 1), service: "medication" },
        first,
      ],
      { ...input, preferred_time_slots: ["afternoon"] },
      t,
      policy,
    ),
  ).toMatchObject({
    open_slots: [first.starts_at, preferred.starts_at],
    next_slot: first.starts_at,
    next_preferred_slot: preferred.starts_at,
  });
});
it("respects DST, local windows and overnight availability", () => {
  const before = new Date("2027-03-14T06:00:00Z");
  for (const [hour, window] of [
    [6, "morning"],
    [12, "afternoon"],
    [17, "evening"],
    [22, null],
  ] as const) {
    const s = summarizeSlots(
      [slot(+before + (hour - 2) * 3600000)],
      { ...input, preferred_time_slots: ["morning", "afternoon", "evening"] },
      before,
      policy,
    );
    expect(s.available).toBe(true);
    expect(s.matched).toEqual(window ? [window] : []);
  }
});
