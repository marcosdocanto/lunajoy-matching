import { createServer } from "node:http";
import { afterEach, it, expect, vi } from "vitest";
import { snapshot, t } from "./fixtures/reference";
import { readSchedule, validateSnapshot } from "../src/server/schedule";
import { batch, seed, changeSlots } from "../src/server/simulator";
import { POST } from "../src/app/internal/schedule/route";
import { temp } from "./fixtures/temp";
const ids = ["c01", "c02"];
afterEach(() => vi.unstubAllEnvs());
it("checks freshness at receipt and rejects incomplete and inconsistent sources", () => {
  const check = (diff = 0, rows = snapshot.rows) =>
    validateSnapshot(
      { ...snapshot, rows },
      ids,
      "therapy",
      new Date(+t + diff),
    );
  expect(check(60000)).toEqual(snapshot);
  expect(check(-5000)).toEqual(snapshot);
  for (const diff of [-5001, 60001]) expect(() => check(diff)).toThrow();
  const [a, b] = snapshot.rows;
  expect(check(0, [a, { ...b, slots: [] }])).toBeTruthy();
  for (const rows of [
    [a],
    [a, a],
    ...[
      { capacity: 0, booked: 0 },
      { booked: 10 },
      { booked: 9, slots: [...a.slots, ...b.slots] },
      { booked: 11 },
      { booked: -1 },
      { slots: [{ starts_at: "bad", open: true }] },
    ].map((c) => [a, { ...b, ...c }]),
  ])
    expect(() => check(0, rows)).toThrow();
});
it("uses evaluation time for capacity and receipt time for freshness", () => {
  const received = new Date(+t + 1000);
  const [a, b] = snapshot.rows;
  const slots = [
    "2027-01-12T13:59:59Z",
    "2027-01-12T14:00:00Z",
    "2027-01-12T14:00:00.001Z",
    "2027-01-26T14:00:00Z",
    "2027-01-26T14:00:00.001Z",
    "2027-01-26T14:00:00.002Z",
  ].map((starts_at) => ({ starts_at, open: true }));
  const check = (booked: number, arrival = received) =>
    validateSnapshot(
      { ...snapshot, rows: [a, { ...b, booked, slots }] },
      ids,
      "therapy",
      arrival,
      t,
    );
  expect(() => check(8)).not.toThrow();
  expect(() => check(9)).toThrow();
  expect(() => check(8, new Date(+t + 60001))).toThrow();
});
it("protects reads, batches only eligible IDs and sees edits without consuming slots", async () => {
  temp();
  await seed(t);
  expect((await POST(new Request("http://localhost"))).status).toBe(401);
  let calls = 0,
    slow = false;
  const server = createServer(async (req, res) => {
    calls++;
    if (slow) return;
    let body = "";
    for await (const chunk of req) body += chunk;
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        headers: { authorization: req.headers.authorization || "" },
        body,
      }),
    );
    res.writeHead(response.status).end(await response.text());
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw Error();
    vi.stubEnv("LUNA_ORIGIN", "http://127.0.0.1:" + address.port);
    const read = () => readSchedule(ids, "therapy", t);
    await readSchedule([], "therapy", t);
    expect(calls).toBe(0);
    const first = await read();
    expect(calls).toBe(1);
    expect(first.rows).toEqual(snapshot.rows);
    expect((await read()).rows).toEqual(first.rows);
    changeSlots("c02", "therapy", []);
    const second = await read();
    expect(second.version).not.toBe(first.version);
    expect(second.rows[1].slots).toEqual([]);
    slow = true;
    await expect(read()).rejects.toThrow();
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
it("rolls untouched demo starts and preserves manual changes", async () => {
  temp();
  await seed(t);
  const later = new Date("2027-01-20T23:00:00Z");
  const first = batch(["c10"], "therapy", later).rows[0];
  expect(first).toMatchObject({ booked: 2, capacity: 10 });
  expect(
    first.slots.map((s) => (Date.parse(s.starts_at) - +later) / 60000),
  ).toEqual([510, 885, 1370, 1960, 2460, 2910]);
  const next = () => batch(ids, "therapy", later).rows[1].slots;
  expect(Date.parse(next()[0].starts_at)).toBe(+later + 45 * 60000);
  expect(next().length).toBe(2);
  changeSlots("c02", "therapy", []);
  expect(next()).toEqual([]);
});
it("counts distinct open starts when adjusting capacity after manual edits", async () => {
  temp();
  await seed(t);
  vi.stubEnv("LUNA_TEST_CLOCK", t.toISOString());
  const [open] = snapshot.rows[0].slots;
  const closed = { ...snapshot.rows[1].slots[0], open: false };
  changeSlots("c06", "therapy", [
    open,
    closed,
    { ...open, starts_at: "2027-01-12T13:59:59Z" },
    { ...open, starts_at: t.toISOString() },
    { ...open, starts_at: "2027-01-26T14:00:00.001Z" },
    { ...open, starts_at: "2027-01-14T14:00:00.000Z" },
  ]);
  expect(batch(["c06"], "therapy", t).rows[0]).toMatchObject({
    booked: 10,
    capacity: 11,
  });
});
