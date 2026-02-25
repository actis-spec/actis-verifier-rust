CREATE TABLE IF NOT EXISTS usage_daily (
  org_id TEXT NOT NULL,
  date DATE NOT NULL,
  endpoint TEXT NOT NULL,
  total_count BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, date, endpoint)
);
