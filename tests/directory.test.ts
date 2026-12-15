import { it, expect, vi } from "vitest";
import { rows, input, t } from "./fixtures/reference";
import {
  eligible,
  loadDirectory,
  parseDirectory,
} from "../src/matching/directory";
import { states, services, languages, plans } from "../src/intake/catalog";
import { batch, seed } from "../src/server/simulator";
import { validateSnapshot } from "../src/server/schedule";
import { rank } from "../src/matching/rank";
import { temp } from "./fixtures/temp";
import { policy, parsePolicy } from "../src/matching/policy";
it("enforces all gates independently", () => {
  const candidates: typeof rows = [
    ...rows,
    ...[
      { active: false },
      { licensed_states: [] },
      { services: ["medication"] },
      { languages: ["pt"] },
      {},
    ].map(
      (d, i): (typeof rows)[number] =>
        ({
          ...rows[0],
          ...d,
          clinician_id: String(i),
        }) as (typeof rows)[number],
    ),
  ];
  const ids = eligible(candidates, input, { ...policy, suppressed: ["4"] }).map(
    (c) => c.clinician_id,
  );
  expect(ids).toEqual(["c01", "c02"]);
  expect(eligible(rows, { ...input, state: "AK" }, policy)).toEqual([]);
});
it("rejects duplicate IDs, malformed releases and invalid weights", () => {
  for (const d of [[...rows, ...rows], [{}], []])
    expect(() => parseDirectory(d)).toThrow();
  for (const change of [
    { suppressed: ["x", "x"] },
    { flexible: { ...policy.flexible, plan: 31 } },
    { immediate: { ...policy.immediate, plan: 0, access: 60 } },
    {
      access: [
        [2, 1],
        [1, 0.8],
      ],
    },
    {
      access: [
        [1, 1],
        [2, 2],
      ],
    },
  ])
    expect(() => parsePolicy({ ...policy, ...change })).toThrow();
});
it("offers at least three clinicians and covers each plan for every supported search", async () => {
  temp();
  vi.stubEnv("LUNA_TEST_CLOCK", t.toISOString());
  await seed(t);
  const directory = await loadDirectory();
  for (const appointment_type of services) {
    const ids = directory
      .filter((row) => row.services.includes(appointment_type))
      .map((row) => row.clinician_id);
    const snapshot = validateSnapshot(
      batch(ids, appointment_type, t),
      ids,
      appointment_type,
      t,
    );
    for (const state of states) {
      for (const language of languages) {
        const search = { ...input, state, language, appointment_type };
        const candidates = eligible(directory, search, policy);
        const available = rank(search, candidates, snapshot, policy, t)
          .filter(({ result }) => result.available)
          .map(({ result }) => result.clinician_id);
        const context = [state, language, appointment_type].join("/");
        expect(available.length, context).toBeGreaterThanOrEqual(3);
        const listed = candidates
          .filter((c) => available.includes(c.clinician_id))
          .flatMap((c) => c.plans)
          .filter((p) => p.state === state && p.service === appointment_type)
          .map((p) => p.plan);
        expect(new Set(listed), context).toEqual(new Set(plans));
      }
    }
  }
});
