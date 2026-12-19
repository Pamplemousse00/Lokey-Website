CREATE TABLE IF NOT EXISTS compatibility_checks (
  id INTEGER PRIMARY KEY,
  checked_at TEXT NOT NULL,
  year INTEGER NOT NULL, make TEXT NOT NULL, model TEXT NOT NULL,
  result TEXT NOT NULL, battery TEXT, country TEXT, tab_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_checks_time ON compatibility_checks(checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_checks_vehicle ON compatibility_checks(make,model,year);
CREATE TABLE IF NOT EXISTS marketing_signups (
  notification_id INTEGER PRIMARY KEY REFERENCES launch_notifications(id) ON DELETE CASCADE,
  opted_in_at TEXT NOT NULL, form_version TEXT NOT NULL
);
