import { z } from "zod";
import {
  states,
  languages,
  genders,
  plans,
  services,
  needs,
  windows,
  urgencies,
  validZone,
  type Intake,
} from "./catalog";
const schema = z.strictObject({
  state: z.enum(states),
  language: z.enum(languages),
  gender_preference: z.enum(genders).optional(),
  insurance_provider: z.enum(plans),
  appointment_type: z.enum(services),
  clinical_needs: z.array(z.enum(needs)).max(20).default([]),
  preferred_time_slots: z.array(z.enum(windows)).max(12).default([]),
  urgency_level: z.enum(urgencies),
  time_zone: z.string().refine(validZone).default("UTC"),
});
export class InputError extends Error {
  constructor(readonly fields: string[]) {
    super("invalid_intake");
  }
}
export function parseIntake(body: unknown): Intake {
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    throw new InputError(
      parsed.error.issues.flatMap((i) =>
        i.code === "unrecognized_keys" ? i.keys : [i.path.join(".") || "body"],
      ),
    );
  const input = parsed.data;
  return {
    ...input,
    clinical_needs:
      input.appointment_type === "therapy"
        ? needs.filter((n) => input.clinical_needs.includes(n))
        : [],
    preferred_time_slots: windows.filter((w) =>
      input.preferred_time_slots.includes(w),
    ),
  };
}
