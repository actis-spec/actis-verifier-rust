# Report model fixtures for makeShareableReportModel

## A) Real-shape fixtures (match actual report_model_v1 schema)

- **report-internal-success.real.json**
- **report-internal-partial.real.json**
- **report-internal-noncompliant.real.json**

These match what Pact Cloud returns: `section_4_rounds[]` has only `round_number`, `round_type`, `timestamp`, `signer`. Signer is the truncated internal display (e.g. `"5Kd3NBUAdBjnNrP2FQz…"`).

**Generate (run once while Pact Cloud is up):**

```bash
# From repo root
./apps/pact-console/scripts/generate-real-fixtures.sh
# Optional: pass base URL
./apps/pact-console/scripts/generate-real-fixtures.sh http://localhost:4005
```

Then regenerate the expected shareable fixture (Step B below) and commit.

## B) Adversarial fixture (simulate leakage)

- **report-internal-success.adversarial.json**

Includes key-like fields and `section_8_attachments` with download URLs. Ensures the transform strips them.

## C) Canonical expected output (security regression tripwire)

- **report-shareable-success.expected.json**

Expected output of `makeShareableReportModel(report-internal-success.real.json)`. Tests assert exact equality.

**Generate deterministically:**

```bash
pnpm -C apps/pact-console exec tsx lib/__fixtures__/generate_expected_shareable.ts
```

Commit the updated file after changing the transform or after regenerating real fixtures.
