import { expect, it } from "vitest";
import { intake } from "../docs/examples/reference.json";
import { parseIntake, InputError } from "../src/intake/parse";
it.each([
  "state",
  "appointment_type",
  "language",
  "insurance_provider",
  "urgency_level",
])("requires %s", (key) => {
  for (const value of [undefined, "invalid"])
    expect(() => parseIntake({ ...intake, [key]: value })).toThrow(InputError);
});
it("accepts optional omissions and defaults to UTC", () => {
  const bare = {
    state: "AK",
    appointment_type: "therapy",
    language: "pt",
    insurance_provider: "united",
    urgency_level: "immediate",
  };
  expect(parseIntake(bare)).toEqual({
    ...bare,
    time_zone: "UTC",
    clinical_needs: [],
    preferred_time_slots: [],
  });
});
it("validates before deduplication and normalization", () => {
  const data = {
    ...intake,
    clinical_needs: ["anxiety", "trauma", "anxiety"],
    preferred_time_slots: ["morning", "morning"],
  };
  expect(parseIntake(data)).toEqual(intake);
  expect(
    parseIntake({ ...data, appointment_type: "medication" }).clinical_needs,
  ).toEqual([]);
  for (const change of [
    { time_zone: "+04:00" },
    { time_zone: "invalid" },
    { time_zone: null },
    { time_zone: "" },
    { other: 1 },
    { clinical_needs: ["bad"] },
    { clinical_needs: Array(21).fill("trauma") },
    { gender_preference: null },
    { preferred_time_slots: ["night"] },
  ])
    expect(() =>
      parseIntake({ ...intake, appointment_type: "medication", ...change }),
    ).toThrow(InputError);
});
