#!/usr/bin/env bash
# Generate the three real internal fixtures from Pact Cloud.
# Run once while Pact Cloud is up: pnpm --filter @pact/pact-cloud start (or dev)
# From repo root: ./apps/pact-console/scripts/generate-real-fixtures.sh

set -euo pipefail
BASE="${1:-http://localhost:4005}"
FIXTURES="apps/pact-console/lib/__fixtures__"
BUNDLES="tests/pact-cloud/demo_bundles"

validate_report_model() {
  local path="$1"
  if ! jq -e '.section_0_cover and .section_1_proves_limits' "$path" >/dev/null 2>&1; then
    echo "ERROR: $path is not valid JSON or is missing section_0_cover/section_1_proves_limits (e.g. HTML error page)." >&2
    exit 1
  fi
}

resp=$(curl -sS -X POST "$BASE/v1/adjudicate" \
  -F bundle=@"$BUNDLES/success.zip" \
  -F disclosure_level=internal)
if ! echo "$resp" | jq -e '.report_model | .section_0_cover and .section_1_proves_limits' >/dev/null 2>&1; then
  echo "ERROR: /v1/adjudicate (success.zip) did not return a valid report_model. Response: $resp" >&2
  exit 1
fi
echo "$resp" | jq '.report_model' > "$FIXTURES/report-internal-success.real.json"
validate_report_model "$FIXTURES/report-internal-success.real.json"

resp=$(curl -sS -X POST "$BASE/v1/adjudicate" \
  -F bundle=@"$BUNDLES/partial_invalid_signature.zip" \
  -F disclosure_level=internal)
if ! echo "$resp" | jq -e '.report_model | .section_0_cover and .section_1_proves_limits' >/dev/null 2>&1; then
  echo "ERROR: /v1/adjudicate (partial_invalid_signature.zip) did not return a valid report_model. Response: $resp" >&2
  exit 1
fi
echo "$resp" | jq '.report_model' > "$FIXTURES/report-internal-partial.real.json"
validate_report_model "$FIXTURES/report-internal-partial.real.json"

resp=$(curl -sS -X POST "$BASE/v1/adjudicate" \
  -F bundle=@"$BUNDLES/noncompliant_checksum_mismatch.zip" \
  -F disclosure_level=internal)
if ! echo "$resp" | jq -e '.report_model | .section_0_cover and .section_1_proves_limits' >/dev/null 2>&1; then
  echo "ERROR: /v1/adjudicate (noncompliant_checksum_mismatch.zip) did not return a valid report_model. Response: $resp" >&2
  exit 1
fi
echo "$resp" | jq '.report_model' > "$FIXTURES/report-internal-noncompliant.real.json"
validate_report_model "$FIXTURES/report-internal-noncompliant.real.json"

echo "Generated report-internal-success.real.json, report-internal-partial.real.json, report-internal-noncompliant.real.json"
echo "Next: pnpm -C apps/pact-console exec tsx lib/__fixtures__/generate_expected_shareable.ts"
