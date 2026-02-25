CREATE TABLE IF NOT EXISTS usage_events (
  id SERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  api_key_id TEXT,
  endpoint TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  ts TIMESTAMPTZ NOT NULL DEFAULT now(),
  idempotency_key TEXT NOT NULL UNIQUE,
  request_id TEXT
);
