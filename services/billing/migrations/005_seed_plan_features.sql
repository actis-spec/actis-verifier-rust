-- Hybrid monetization: features_json for Prophet runs, export_pdf, aggregation.
-- prophet_runs_per_period is the metering limit for prophet.from_pack / prophet.verify_extract.
UPDATE plans SET features_json = jsonb_build_object(
  'prophet_runs_per_period', 10,
  'export_pdf', false,
  'aggregation', false
) WHERE id = 'free';

UPDATE plans SET features_json = jsonb_build_object(
  'prophet_runs_per_period', 500,
  'export_pdf', true,
  'aggregation', false
) WHERE id = 'builder';

UPDATE plans SET features_json = jsonb_build_object(
  'prophet_runs_per_period', 5000,
  'export_pdf', true,
  'aggregation', true
) WHERE id = 'scale';
