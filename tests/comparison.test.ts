import { it, expect } from "vitest";
import { comparison, shortWait } from "../src/intake/comparison";
const evaluated = "2027-01-12T14:00:00Z";
const first = {
  full_name: "Bea Allen",
  insurance_listed: true,
  next_slot: "2027-01-14T14:00:00Z",
};
const second = {
  full_name: "Rachel May",
  insurance_listed: false,
  next_slot: "2027-01-12T14:45:00Z",
};
it("compares the actual trade-off for either ordering", () => {
  expect(comparison([first, second], "Cigna")).toBe(
    "Bea lists Cigna. Rachel has an opening nearly 2 days sooner.",
  );
  expect(comparison([second, first], "Cigna")).toBe(
    "Rachel has the earliest opening, but Cigna isn’t listed.",
  );
  expect(
    comparison([second, first, { ...first, next_slot: evaluated }], "Cigna"),
  ).not.toContain("earliest");
});
it("avoids false comparisons with matching plans, ties, missing openings or one result", () => {
  for (const other of [
    undefined,
    { ...second, next_slot: null },
    { ...second, next_slot: first.next_slot },
    { ...second, insurance_listed: true },
    { ...second, next_slot: "2027-01-15T12:00:00Z" },
  ]) {
    expect(comparison(other ? [first, other] : [first], "Cigna")).toBeNull();
  }
});
it("derives a short wait exclusively from the response clock", () => {
  expect(shortWait(second.next_slot, evaluated)).toBe("in 45 min");
  expect(shortWait(first.next_slot, evaluated)).toBeNull();
  expect(shortWait(evaluated, evaluated)).toBeNull();
  expect(shortWait("2027-01-12T14:00:30Z", evaluated)).toBe("in <1 min");
});
