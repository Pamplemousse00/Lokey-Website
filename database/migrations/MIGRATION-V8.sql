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
