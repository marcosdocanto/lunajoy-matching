import { createHash, randomBytes } from "node:crypto";
import type { Decision } from "../matching/rank";
import { now, transaction } from "./database";
import type { DatabaseSync } from "node:sqlite";
export type AuditRecord = {
  match_id: string;
  evaluated_at: string;
  status: "success" | "empty" | "invalid" | "dependency";
  policy_version: string | null;
  directory_version: string | null;
  schedule_version: string | null;
  eligible_count: number | null;
  decisions: Decision["audit"][];
};
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
function prune(db: DatabaseSync) {
  const t = now();
  db.prepare("DELETE FROM explanations WHERE expires_at <= ?").run(
    t.toISOString(),
  );
  db.prepare("DELETE FROM outcomes WHERE evaluated_at <= ?").run(
    new Date(+t - 86400000).toISOString(),
  );
}
export function saveOutcome(r: AuditRecord, explanation?: string) {
  return transaction((db) => {
    prune(db);
    db.prepare("INSERT INTO outcomes VALUES(?,?,?,?,?,?,?,?)").run(
      r.match_id,
      r.evaluated_at,
      r.status,
      r.policy_version,
      r.directory_version,
      r.schedule_version,
      r.eligible_count,
      JSON.stringify(r.decisions),
    );
    if (!explanation || r.status !== "success") return;
    const token = randomBytes(32).toString("base64url");
    db.prepare("INSERT INTO explanations VALUES(?,?,?,?,?)").run(
      digest(token),
      r.match_id,
      r.decisions[0].clinician_id,
      explanation,
      new Date(+now() + 15 * 60000).toISOString(),
    );
    return token;
  });
}
export function readOutcome(matchId: string): AuditRecord | null {
  return transaction((db) => {
    prune(db);
    const row = db
      .prepare("SELECT * FROM outcomes WHERE match_id=?")
      .get(matchId);
    return row
      ? ({
          ...row,
          decisions: JSON.parse(String(row.decisions)),
        } as AuditRecord)
      : null;
  });
}
export function readExplanation(token: string) {
  return transaction((db) => {
    prune(db);
    return db
      .prepare(
        "SELECT match_id, clinician_id, explanation FROM explanations WHERE token_hash=?",
      )
      .get(digest(token));
  });
}
