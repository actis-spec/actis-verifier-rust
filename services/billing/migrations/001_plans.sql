CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  stripe_price_id TEXT,
  included_queries_per_month INTEGER NOT NULL DEFAULT 0,
  history_days INTEGER NOT NULL DEFAULT 30,
  overage_per_1k NUMERIC(10,4) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'usd',
  billing_period TEXT NOT NULL DEFAULT 'month',
  features_json JSONB
);
