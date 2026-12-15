import { createHash } from "node:crypto";
import { parseIntake, InputError } from "../intake/parse";
import { loadDirectory, eligible } from "../matching/directory";
import { policy } from "../matching/policy";
import { rank } from "../matching/rank";
import { saveOutcome, type AuditRecord } from "./audit";
import { readSchedule } from "./schedule";
import { now } from "./database";
export const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export const unavailable = (request_id: string) =>
  reply({ request_id, code: "temporarily_unavailable", fields: [] }, 503);
export async function handleMatch(request: Request) {
  const match_id = crypto.randomUUID(),
    t = now(),
    evaluated_at = t.toISOString();
  const record: AuditRecord = {
    match_id,
    evaluated_at,
    status: "dependency",
    policy_version: policy.version,
    directory_version: null,
    schedule_version: null,
    eligible_count: null,
    decisions: [],
  };
  let response: Response;
  let explanation: string | undefined;
  try {
    const input = parseIntake(await request.json().catch(() => null));
    const directory = await loadDirectory();
    record.directory_version = createHash("sha256")
      .update(JSON.stringify(directory))
      .digest("hex");
    const rows = eligible(directory, input, policy);
    record.eligible_count = rows.length;
    if (rows.length) {
      const snapshot = await readSchedule(
        rows.map((c) => c.clinician_id),
        input.appointment_type,
        t,
      );
      record.schedule_version = snapshot.version;
      const decisions = rank(input, rows, snapshot, policy, t);
      record.decisions = decisions.map((d) => d.audit);
      explanation = decisions[0].result.explanation;
      record.status = "success";
      response = reply({
        match_id,
        evaluated_at,
        time_zone: input.time_zone,
        results: decisions.map((d) => d.result),
      });
    } else {
      record.status = "empty";
      response = reply({
        match_id,
        evaluated_at,
        time_zone: input.time_zone,
        results: [],
      });
    }
  } catch (error) {
    if (error instanceof InputError) {
      record.status = "invalid";
      response = reply(
        { request_id: match_id, code: "invalid_intake", fields: error.fields },
        422,
      );
    } else response = unavailable(match_id);
  }
  try {
    const token = saveOutcome(record, explanation);
    if (token) response.headers.set("X-Explain-Token", token);
  } catch {
    console.error({ request_id: match_id, code: "audit_failure" });
    return unavailable(match_id);
  }
  return response;
}
