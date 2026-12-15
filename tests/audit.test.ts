import { expect, it, vi } from "vitest";
import {
  readOutcome,
  saveOutcome,
  type AuditRecord,
} from "../src/server/audit";
import { withDb } from "../src/server/database";
import { temp } from "./fixtures/temp";
const row: AuditRecord = {
  match_id: "a",
  evaluated_at: new Date().toISOString(),
  status: "success",
  directory_version: "1",
  policy_version: "1",
  schedule_version: "1",
  eligible_count: 1,
  decisions: [
    {
      clinician_id: "c01",
      score: 50,
      signals: { plan: 1 },
      weights: { plan: 30 },
      reasons: ["plan_full"],
    },
  ],
};
it("keeps complete decisions after reopen, rollback and pruning", () => {
  temp();
  for (const status of ["success", "empty", "invalid", "dependency"] as const) {
    const r = { ...row, match_id: status, status };
    saveOutcome(r);
    expect(readOutcome(status)).toEqual(r);
  }
  expect(() =>
    saveOutcome({ ...row, match_id: "success", decisions: [] }),
  ).toThrow();
  expect(readOutcome("success")?.decisions).toEqual(row.decisions);
  withDb((db) =>
    db.exec(
      "CREATE TRIGGER interrupt AFTER INSERT ON outcomes BEGIN SELECT RAISE(ABORT,'stop'); END;",
    ),
  );
  expect(() => saveOutcome(row)).toThrow();
  expect(readOutcome("a")).toBeNull();
  vi.stubEnv("LUNA_TEST_CLOCK", new Date(Date.now() + 86400001).toISOString());
  expect(readOutcome("success")).toBeNull();
});
it("surfaces unavailable storage", () => {
  vi.stubEnv("LUNA_DB", temp());
  expect(() => saveOutcome(row)).toThrow();
});

it("rolls back the whole outcome when explanation storage fails", () => {
  temp();
  withDb((db) =>
    db.exec(
      "CREATE TRIGGER interrupt BEFORE INSERT ON explanations BEGIN SELECT RAISE(ABORT,'stop'); END;",
    ),
  );
  expect(() => saveOutcome(row, "Original explanation")).toThrow();
  expect(readOutcome(row.match_id)).toBeNull();
});

it("stores only a token digest and prunes expired explanations on write", () => {
  temp();
  vi.stubEnv("LUNA_TEST_CLOCK", row.evaluated_at);
  const token = saveOutcome(row, "Top explanation");
  const stored = () =>
    withDb((db) => db.prepare("SELECT * FROM explanations").all());
  expect(stored()).toHaveLength(1);
  expect(JSON.stringify(stored())).not.toContain(token);
  vi.stubEnv(
    "LUNA_TEST_CLOCK",
    new Date(Date.parse(row.evaluated_at) + 900000).toISOString(),
  );
  saveOutcome({ ...row, match_id: "later" });
  expect(stored()).toHaveLength(0);
});
