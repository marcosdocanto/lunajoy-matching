import { expect, it, onTestFinished, vi } from "vitest";
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "yaml";
import Ajv from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { GET } from "../src/app/clinicians/route";
import { POST } from "../src/app/match/route";
import { GET as explain } from "../src/app/match/explain/route";
import { POST as scheduler } from "../src/app/internal/schedule/route";
import { readOutcome } from "../src/server/audit";
import { seed, changeSlots } from "../src/server/simulator";
import { temp } from "./fixtures/temp";
import { rows, t, input, expected } from "./fixtures/reference";
const { components } = parse(readFileSync("docs/openapi.yaml", "utf8"));
const ajv = addFormats(new Ajv({ strict: false }));
function validate(name: string, data: unknown) {
  const check = ajv.compile({
    components,
    $ref: "#/components/schemas/" + name,
  });
  expect(check(data), JSON.stringify(check.errors)).toBe(true);
}
async function match(data: unknown) {
  const res = await POST(
    new Request("http://localhost/match", {
      method: "POST",
      body: typeof data === "string" ? data : JSON.stringify(data),
    }),
  );
  const body = await res.json();
  validate(res.ok ? "Match" : "Error", body);
  expect(res.headers.get("Cache-Control")).toBe("no-store");
  const token = res.headers.get("X-Explain-Token");
  if (body.results?.length) expect(token).toBeTruthy();
  else expect(token).toBeNull();
  return { status: res.status, token, ...body };
}
it("projects public profiles and audits errors without leaking intake", async () => {
  const dir = temp();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const list = await (await GET()).json();
    expect(list).toHaveLength(23);
    for (const c of list) {
      validate("Clinician", c);
      expect(["c08", "c09"]).not.toContain(c.clinician_id);
    }
    for (const bad of [
      "{",
      { ...input, state: "invalid", time_zone: "bad", unexpected: true },
    ]) {
      const r = await match(bad);
      expect(r.status).toBe(422);
      expect(readOutcome(r.request_id)?.status).toBe("invalid");
      if (typeof bad !== "string")
        expect(r.fields).toEqual(
          expect.arrayContaining(["state", "time_zone", "unexpected"]),
        );
    }
    // Exercise an uncovered state using a deliberately small directory.
    const path = dir + "/reference.json";
    writeFileSync(path, JSON.stringify(rows));
    vi.stubEnv("LUNA_DIRECTORY", path);
    const empty = await match({ ...input, state: "AK" });
    expect(empty.results).toEqual([]);
    expect(readOutcome(empty.match_id)?.status).toBe("empty");
    const failure = await match(input);
    expect(failure.status).toBe(503);
    expect(readOutcome(failure.request_id)?.status).toBe("dependency");
    vi.stubEnv("LUNA_DIRECTORY", dir + "/missing");
    expect((await GET()).status).toBe(503);
    expect((await match(input)).status).toBe(503);
    vi.stubEnv("LUNA_DIRECTORY", path);
    vi.stubEnv("LUNA_DB", dir);
    const withheld = await match({ ...input, state: "AK" });
    expect(withheld.status).toBe(503);
    expect(log.mock.calls).toEqual([
      [{ request_id: withheld.request_id, code: "audit_failure" }],
    ]);
  } finally {
    log.mockRestore();
  }
});
async function startScheduler() {
  temp();
  vi.stubEnv("LUNA_TEST_CLOCK", t.toISOString());
  await seed(t);
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const c of req) body += c;
    const r = await scheduler(
      new Request("http://localhost", {
        method: "POST",
        headers: { authorization: req.headers.authorization || "" },
        body,
      }),
    );
    res.writeHead(r.status).end(await r.text());
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  onTestFinished(() => {
    server.closeAllConnections();
    server.close();
  });
  const a = server.address();
  if (!a || typeof a === "string") throw Error();
  vi.stubEnv("LUNA_ORIGIN", "http://127.0.0.1:" + a.port);
}
it("persists each result before response, preserves historical decisions after edits", async () => {
  await startScheduler();
  const eightFields: Partial<typeof input> = { ...input };
  delete eightFields.time_zone;
  const utc = await match(eightFields);
  expect(utc.status).toBe(200);
  expect(utc.time_zone).toBe("UTC");
  validate("Intake", eightFields);
  for (const urgency_level of ["flexible", "immediate"] as const) {
    const r = await match({ ...input, urgency_level });
    expect(r.status).toBe(200);
    const saved = readOutcome(r.match_id);
    const ordered = r.results.map(
      (d: { clinician_id: string; score: number }) => [d.clinician_id, d.score],
    );
    expect(ordered.slice(0, 2)).toEqual(expected[urgency_level]);
    expect(ordered).toHaveLength(6);
    expect(saved?.eligible_count).toBe(ordered.length);
    expect(saved?.decisions.map((d) => [d.clinician_id, d.score])).toEqual(
      ordered,
    );
    for (const result of r.results) {
      expect(result.open_slots[0]).toBe(result.next_slot);
      if (result.next_preferred_slot)
        expect(result.open_slots).toContain(result.next_preferred_slot);
    }
    if (urgency_level === "immediate") {
      changeSlots("c02", "therapy", []);
      const updated = await match({ ...input, urgency_level });
      expect(updated.results.at(-1)).toMatchObject({
        clinician_id: "c02",
        available: false,
        open_slots: [],
      });
      expect(readOutcome(updated.match_id)?.schedule_version).not.toBe(
        saved?.schedule_version,
      );
      expect(readOutcome(r.match_id)).toEqual(saved);
    }
  }
});
it("retrieves the original top explanation only with its bearer token for 15 minutes", async () => {
  await startScheduler();
  async function lookup(authorization?: string) {
    const response = await explain(
      new Request("http://localhost/match/explain", {
        headers: authorization ? { authorization } : {},
      }),
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = await response.json();
    validate(response.ok ? "Explanation" : "Error", body);
    return { status: response.status, body };
  }
  const original = await match({ ...input, urgency_level: "immediate" });
  changeSlots("c02", "therapy", []);
  const updated = await match(input);
  expect(updated.token).not.toBe(original.token);
  for (const auth of [
    undefined,
    "Bearer invalid",
    "Bearer " + original.match_id,
    "Basic " + original.token,
  ])
    expect((await lookup(auth)).status).toBe(404);
  vi.stubEnv("LUNA_TEST_CLOCK", new Date(+t + 899999).toISOString());
  expect(await lookup("Bearer " + original.token)).toEqual({
    status: 200,
    body: {
      match_id: original.match_id,
      clinician_id: "c02",
      explanation: original.results[0].explanation,
    },
  });
  vi.stubEnv("LUNA_TEST_CLOCK", new Date(+t + 900000).toISOString());
  expect((await lookup("Bearer " + original.token)).status).toBe(404);
  expect(readOutcome(original.match_id)?.status).toBe("success");
});
