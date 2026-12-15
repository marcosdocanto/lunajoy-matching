import { openStarts } from "../matching/time";
import { z } from "zod";
import { services, type Intake } from "../intake/catalog";
import { token } from "./simulator";
import { now } from "./database";
const slot = z.strictObject({
  starts_at: z.iso.datetime(),
  open: z.boolean(),
  service: z.enum(services).optional(),
});
const count = z.int().nonnegative();
const schema = z.strictObject({
  version: z.string().min(1),
  as_of: z.iso.datetime(),
  service: z.enum(services),
  rows: z.array(
    z.strictObject({
      clinician_id: z.string(),
      booked: count,
      capacity: count,
      slots: z.array(slot),
    }),
  ),
});
export type Slot = z.infer<typeof slot>;
export type Snapshot = z.infer<typeof schema>;
type Service = Intake["appointment_type"];
export function validateSnapshot(
  value: unknown,
  ids: string[],
  service: Service,
  received: Date,
  evaluatedAt = received,
) {
  const data = schema.parse(value);
  const age = +received - Date.parse(data.as_of);
  const missing = new Set(ids);
  if (data.service !== service || age > 60000 || age < -5000)
    throw Error("Invalid snapshot");
  for (const row of data.rows) {
    if (
      !missing.delete(row.clinician_id) ||
      row.slots.some((s) => s.service && s.service !== service) ||
      row.booked + openStarts(row.slots, service, evaluatedAt).size >
        row.capacity
    )
      throw Error("Invalid schedule");
  }
  if (missing.size) throw Error("Incomplete schedule");
  return data;
}
export async function readSchedule(
  ids: string[],
  service: Service,
  t: Date,
): Promise<Snapshot> {
  if (!ids.length)
    return { version: "empty", as_of: t.toISOString(), service, rows: [] };
  const origin = new URL(process.env.LUNA_ORIGIN || "http://127.0.0.1:3481");
  if (origin.hostname !== "127.0.0.1" || origin.protocol !== "http:")
    throw Error("Expected loopback");
  const key = token();
  if (!key) throw Error("Schedule not initialized");
  const res = await fetch(new URL("/internal/schedule", origin), {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    redirect: "error",
    body: JSON.stringify({ ids, service, evaluated_at: t.toISOString() }),
    cache: "no-store",
    signal: AbortSignal.timeout(1500),
  });
  if (!res.ok) throw Error("Schedule unavailable");
  return validateSnapshot(await res.json(), ids, service, now(), t);
}
