INSERT INTO plans (id, name, included_queries_per_month, history_days, overage_per_1k, currency, billing_period)
VALUES
  ('free', 'Free', 1000, 7, 0, 'usd', 'month'),
  ('builder', 'Builder', 10000, 30, 0.5, 'usd', 'month'),
  ('scale', 'Scale', 100000, 90, 0.2, 'usd', 'month')
ON CONFLICT (id) DO NOTHING;
