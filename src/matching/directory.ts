import { z } from "zod";
import { readFile } from "node:fs/promises";
import {
  states,
  languages,
  genders,
  plans,
  services,
  needs,
  type Intake,
} from "../intake/catalog";
import type { Policy } from "./policy";
const state = z.enum(states),
  service = z.enum(services);
const clinician = z.strictObject({
  clinician_id: z.string().trim().min(1),
  full_name: z.string().trim().min(1),
  active: z.boolean(),
  gender: z.enum(genders),
  languages: z.array(z.enum(languages)).min(1),
  specialties: z.array(z.enum(needs)).max(20),
  services: z.array(service).min(1),
  licensed_states: z.array(state).min(1),
  plans: z.array(z.strictObject({ state, service, plan: z.enum(plans) })),
});
export type Clinician = z.infer<typeof clinician>;
export const parseDirectory = (value: unknown) =>
  z
    .array(clinician)
    .min(1)
    .refine((a) => new Set(a.map((c) => c.clinician_id)).size === a.length)
    .parse(value);
export async function loadDirectory() {
  return parseDirectory(
    JSON.parse(
      await readFile(
        process.env.LUNA_DIRECTORY || "data/clinicians.json",
        "utf8",
      ),
    ),
  );
}
export function visible(rows: Clinician[], policy: Policy) {
  const blocked = new Set(policy.suppressed);
  return rows.filter((c) => c.active && !blocked.has(c.clinician_id));
}
export function eligible(rows: Clinician[], input: Intake, policy: Policy) {
  return visible(rows, policy).filter(
    (c) =>
      c.licensed_states.includes(input.state) &&
      c.languages.includes(input.language) &&
      c.services.includes(input.appointment_type),
  );
}
