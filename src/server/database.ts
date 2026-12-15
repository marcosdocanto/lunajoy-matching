import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
export function withDb<T>(fn: (db: DatabaseSync) => T): T {
  const file = process.env.LUNA_DB || ".local/luna.sqlite";
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file, { timeout: 2000 });
  try {
    db.exec(readFileSync("src/server/schema.sql", "utf8"));
    return fn(db);
  } finally {
    db.close();
  }
}
export function transaction<T>(fn: (db: DatabaseSync) => T) {
  return withDb((db) => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const value = fn(db);
      db.exec("COMMIT");
      return value;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  });
}
export const now = () =>
  process.env.LUNA_TEST_CLOCK
    ? new Date(process.env.LUNA_TEST_CLOCK)
    : new Date();
