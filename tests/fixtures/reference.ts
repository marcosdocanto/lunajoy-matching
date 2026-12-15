import ref from "../../docs/examples/reference.json";
import { parseIntake } from "../../src/intake/parse";
import type { Clinician } from "../../src/matching/directory";
import type { Snapshot } from "../../src/server/schedule";
export const input = parseIntake(ref.intake);
export const t = new Date(ref.evaluated_at);
export const rows = ref.directory.map((r) => ({
  ...r,
  active: true,
})) as Clinician[];
export const snapshot = {
  ...ref.scheduler_source,
  rows: ref.scheduler_source.rows.slice(0, 2),
} as Snapshot;
export const expected = ref.expected;
