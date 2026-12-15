import { openStarts } from "../matching/time";
import { loadDirectory } from "../matching/directory";
import { transaction, withDb, now } from "./database";
import type { Intake } from "../intake/catalog";
import type { Slot } from "./schedule";
function rolling(first: number, booked: number) {
  return {
    booked,
    minutes: [0, 375, 860, 1450, 1950, 2400].map((delay) => first + delay),
  };
}
const schedules: Record<string, { booked: number; minutes: number[] }> = {
  c01: { booked: 2, minutes: [2880] },
  c02: { booked: 2, minutes: [45] },
  c03: { booked: 2, minutes: [15] },
  c04: { booked: 2, minutes: [180, 540, 1650] },
  c06: { booked: 10, minutes: [] },
  c07: { booked: 10, minutes: [] },
  c10: rolling(510, 2),
  c11: rolling(1880, 3),
  c12: rolling(4500, 4),
  c13: rolling(4850, 2),
  c14: rolling(2100, 3),
  c15: rolling(220, 4),
  c16: rolling(940, 2),
  c17: rolling(1640, 3),
  c18: rolling(120, 4),
  c19: rolling(670, 2),
  c20: rolling(1740, 3),
  c21: rolling(2590, 4),
  c22: rolling(320, 2),
  c23: rolling(1110, 3),
  c24: rolling(1990, 4),
  c25: rolling(2730, 2),
};
export async function seed(t = now()) {
  const directory = await loadDirectory();
  transaction((db) => {
    db.prepare(
      "INSERT INTO scheduler VALUES(1,1,?) ON CONFLICT(id) DO UPDATE SET version=version+1",
    ).run(crypto.randomUUID());
    db.exec("DELETE FROM sessions");
    const insert = db.prepare("INSERT INTO sessions VALUES (?,?,?,?,?)");
    for (const c of directory)
      for (const service of c.services) {
        const { booked, minutes } = schedules[c.clinician_id] ?? {
          booked: 2,
          minutes: [45, 720, 1440],
        };
        const slots = minutes.map((m) => ({
          offset: m,
          seeded_at: t.toISOString(),
        }));
        insert.run(c.clinician_id, service, booked, 10, JSON.stringify(slots));
      }
  });
}
export function changeSlots(
  id: string,
  service: Intake["appointment_type"],
  slots: Slot[],
) {
  transaction((db) => {
    const result = db
      .prepare(
        "UPDATE sessions SET slots=?,capacity=max(capacity,booked+?) WHERE clinician_id=? AND service=?",
      )
      .run(
        JSON.stringify(slots),
        openStarts(slots, service, now()).size,
        id,
        service,
      );
    if (!result.changes) throw Error("Unknown clinician or service");
    db.exec("UPDATE scheduler SET version=version+1");
  });
}
export function token() {
  return withDb(
    (db) =>
      db.prepare("SELECT token FROM scheduler").get()?.token as
        string | undefined,
  );
}
export function batch(
  ids: string[],
  service: Intake["appointment_type"],
  t = now(),
) {
  return withDb((db) => {
    const rows = db
      .prepare(
        "SELECT version,clinician_id,capacity,booked,slots FROM sessions CROSS JOIN scheduler WHERE service=? AND clinician_id IN (SELECT value FROM json_each(?)) ORDER BY clinician_id",
      )
      .all(service, JSON.stringify(ids));
    return {
      version: String(rows[0]?.version),
      service,
      as_of: now().toISOString(),
      rows: rows.map(({ clinician_id, capacity, booked, slots }) => ({
        clinician_id,
        capacity,
        booked,
        slots: resolveSlots(String(clinician_id), String(slots), t),
      })),
    };
  });
}

function resolveSlots(id: string, raw: string, t: Date): Slot[] {
  const entries: (Slot | { offset: number })[] = JSON.parse(raw);
  const slots = entries.map((s) =>
    "offset" in s
      ? {
          starts_at: new Date(+t + s.offset * 60000)
            .toISOString()
            .replace(".000Z", "Z"),
          open: true,
        }
      : s,
  );
  // Keep the example's morning preference comparable year-round. 14 UTC
  // is 9 or 10 AM in New York, including across daylight saving changes.
  if ((id === "c01" || id === "c02") && entries[0] && "offset" in entries[0]) {
    const start = new Date(slots[0].starts_at);
    const h = Number(
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hourCycle: "h23",
        timeZone: "America/New_York",
      }).format(start),
    );
    if (h < 6 || h >= 12) {
      start.setUTCDate(start.getUTCDate() + 1);
      start.setUTCHours(14, 0, 0, 0);
      slots.push({ starts_at: start.toISOString(), open: true });
    }
  }
  return slots;
}
