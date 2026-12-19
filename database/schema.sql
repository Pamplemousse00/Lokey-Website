-- Fresh-install schema for the Lo-Key Cloudflare Pages backend.
-- Run this in Cloudflare: Storage & databases > D1 > lokey-production > Console.
-- Existing databases should run the migrations in order through MIGRATION-V9.sql.

CREATE TABLE IF NOT EXISTS vehicle_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  year INTEGER NOT NULL,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  battery_sizes TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  submitted_at TEXT NOT NULL,
  page_url TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_vehicle_requests_submitted
ON vehicle_requests(submitted_at);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  vehicle TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  order_number TEXT,
  purchase_email TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  verification_status TEXT NOT NULL DEFAULT 'unverified',
  approved INTEGER NOT NULL DEFAULT 0,
  moderation_status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  approved_at TEXT,
  rejected_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_reviews_public
ON reviews(approved, moderation_status, approved_at, created_at);

CREATE INDEX IF NOT EXISTS idx_reviews_moderation
ON reviews(moderation_status, created_at);

CREATE TABLE IF NOT EXISTS submission_rate_limits (
  action TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (action, ip_hash, window_start)
);

CREATE INDEX IF NOT EXISTS idx_submission_rate_limits_window
ON submission_rate_limits(window_start);

CREATE TABLE IF NOT EXISTS vehicles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  year INTEGER NOT NULL CHECK (year BETWEEN 1980 AND 2100),
  make TEXT NOT NULL,
  make_normalized TEXT NOT NULL,
  model TEXT NOT NULL,
  model_normalized TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('verified', 'compatible', 'conditional', 'incompatible')),
  battery_sizes TEXT NOT NULL,
  confidence TEXT,
  source TEXT NOT NULL DEFAULT 'catalogue',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (year, make_normalized, model_normalized)
);

CREATE INDEX IF NOT EXISTS idx_vehicles_lookup
ON vehicles(year, make_normalized, model_normalized);

CREATE INDEX IF NOT EXISTS idx_vehicles_catalogue
ON vehicles(year, make, model);

CREATE INDEX IF NOT EXISTS idx_vehicles_updated
ON vehicles(updated_at);

CREATE TABLE IF NOT EXISTS cart_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  source TEXT NOT NULL,
  page_url TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cart_events_created
ON cart_events(created_at);

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  details_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created
ON admin_audit_log(created_at);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_entity
ON admin_audit_log(entity_type, entity_id, created_at);


CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  topic TEXT NOT NULL,
  order_number TEXT,
  vehicle TEXT,
  message TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'pending',
  email_provider_id TEXT,
  delivery_error TEXT,
  submitted_at TEXT NOT NULL,
  delivered_at TEXT,
  page_url TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_submitted
ON contact_messages(submitted_at);

CREATE INDEX IF NOT EXISTS idx_contact_messages_delivery
ON contact_messages(delivery_status, submitted_at);


CREATE TABLE IF NOT EXISTS launch_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  status TEXT NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed', 'unsubscribed')),
  subscribed_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  unsubscribed_at TEXT,
  page_url TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_launch_notifications_status
ON launch_notifications(status, subscribed_at);

-- Optional but recommended for V14 email diagnostics. Safe to run again.
CREATE TABLE IF NOT EXISTS launch_alert_results (
  notification_id INTEGER PRIMARY KEY REFERENCES launch_notifications(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  provider_id TEXT,
  error TEXT,
  attempted_at TEXT NOT NULL
);
-- Tester evidence, separate from the manually managed public compatibility status.
-- Safe to run more than once. One latest report per email and exact vehicle.
CREATE TABLE IF NOT EXISTS vehicle_tester_results (
  year INTEGER NOT NULL CHECK (year BETWEEN 1886 AND 2100),
  make TEXT NOT NULL,
  make_normalized TEXT NOT NULL,
  model TEXT NOT NULL,
  model_normalized TEXT NOT NULL,
  tester_email TEXT NOT NULL COLLATE NOCASE,
  outcome TEXT NOT NULL CHECK (outcome IN ('working','not_working','inconclusive')),
  reported_at TEXT NOT NULL,
  PRIMARY KEY (year, make_normalized, model_normalized, tester_email)
);
CREATE VIEW IF NOT EXISTS vehicle_tester_counts AS
SELECT year, make_normalized, model_normalized, MIN(make) AS make, MIN(model) AS model,
  SUM(CASE WHEN outcome = 'working' THEN 1 ELSE 0 END) AS working_count,
  SUM(CASE WHEN outcome = 'not_working' THEN 1 ELSE 0 END) AS not_working_count,
  SUM(CASE WHEN outcome = 'inconclusive' THEN 1 ELSE 0 END) AS inconclusive_count,
  MAX(reported_at) AS last_reported_at
FROM vehicle_tester_results
GROUP BY year, make_normalized, model_normalized;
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
