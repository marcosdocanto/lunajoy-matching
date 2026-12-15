CREATE TABLE IF NOT EXISTS scheduler (id INTEGER PRIMARY KEY CHECK (id=1), version INTEGER NOT NULL, token TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (clinician_id TEXT, service TEXT, booked INTEGER NOT NULL, capacity INTEGER NOT NULL, slots TEXT NOT NULL, PRIMARY KEY(clinician_id,service));
CREATE TABLE IF NOT EXISTS outcomes (
match_id TEXT PRIMARY KEY,
evaluated_at TEXT NOT NULL,
status TEXT NOT NULL,
policy_version TEXT,
directory_version TEXT,
schedule_version TEXT,
eligible_count INTEGER,
decisions TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS outcome_time ON outcomes(evaluated_at);

CREATE TABLE IF NOT EXISTS explanations (
  token_hash TEXT PRIMARY KEY,
  match_id TEXT NOT NULL UNIQUE REFERENCES outcomes(match_id) ON DELETE CASCADE,
  clinician_id TEXT NOT NULL,
  explanation TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS explanation_expiry ON explanations(expires_at);
