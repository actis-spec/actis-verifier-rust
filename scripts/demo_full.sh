#!/usr/bin/env bash
#
# One-command demo: regenerate packs, sync viewer demo-packs, POST success + partial + tamper
# to Pact Cloud, then print verify links and badge embed snippets.
#
# Requires: jq, curl. Pact Cloud must be running (default http://localhost:4005).
# Optional: PACT_CLOUD_BASE_URL, PACT_CONSOLE_BASE_URL for links.
#
# Usage (from repo root): bash scripts/demo_full.sh
# Or: pnpm demo:full
#
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

BUNDLE="$REPO_ROOT/design_partner_bundle"
PACKS="$BUNDLE/packs"
GOLDEN="$BUNDLE/demo/h5-golden"

CLOUD_BASE="${PACT_CLOUD_BASE_URL:-http://localhost:4005}"
CONSOLE_BASE="${PACT_CONSOLE_BASE_URL:-http://localhost:3000}"
CLOUD_BASE="${CLOUD_BASE%/}"
CONSOLE_BASE="${CONSOLE_BASE%/}"

if ! command -v jq &>/dev/null; then
  echo "Error: jq is required. Install with: brew install jq" >&2
  exit 1
fi

echo "═══════════════════════════════════════════════════════════"
echo "  Demo full: regen → sync → POST to cloud → links"
echo "═══════════════════════════════════════════════════════════"
echo ""

# 1) Regenerate packs
echo "Step 1: Regenerating packs (setup_demo + verify_all)..."
bash "$BUNDLE/setup_demo.sh" >/dev/null 2>&1 || true
bash "$BUNDLE/verify_all.sh" 2>&1 | tail -15
echo ""

# 2) Sync viewer demo-packs (from h5-golden so viewer has success, 101, timeout, tamper)
echo "Step 2: Syncing viewer demo-packs..."
if [ -f "$BUNDLE/scripts/sync_demo_packs_to_viewer.sh" ]; then
  bash "$BUNDLE/scripts/sync_demo_packs_to_viewer.sh"
else
  mkdir -p "$REPO_ROOT/apps/evidence-viewer/public/demo-packs"
  for src in "$GOLDEN/success/auditor_pack_success.zip" "$GOLDEN/policy_abort/auditor_pack_101.zip" "$GOLDEN/timeout/auditor_pack_timeout.zip" "$GOLDEN/tamper/auditor_pack_semantic_tampered.zip"; do
    [ -f "$src" ] && cp "$src" "$REPO_ROOT/apps/evidence-viewer/public/demo-packs/" && echo "  ✓ $(basename "$src")"
  done
fi
echo ""

# 3) POST to cloud (success, partial, tamper) and assert GET /v1/verify status
# Optional: PACT_CLOUD_TOKEN for Bearer auth (e.g. ORG_TOKEN_test=test-token).
CURL_AUTH=()
if [ -n "${PACT_CLOUD_TOKEN:-}" ]; then
  CURL_AUTH=(-H "Authorization: Bearer $PACT_CLOUD_TOKEN")
fi

echo "Step 3: POSTing success + partial + tamper to Pact Cloud ($CLOUD_BASE)..."
post_one() {
  local path="$1"
  local label="$2"
  if [ ! -f "$path" ]; then
    echo "  ⚠ Skip $label: not found ($path)"
    return 1
  fi
  local out
  out=$(curl -s -X POST -F "bundle=@$path" "${CURL_AUTH[@]}" "$CLOUD_BASE/v1/adjudicate" 2>/dev/null) || true
  local bundle_id
  bundle_id=$(echo "$out" | jq -r '.bundle_id // empty')
  if [ -z "$bundle_id" ]; then
    echo "  ⚠ $label: adjudicate failed or cloud unreachable"
    return 1
  fi
  echo "$bundle_id"
  return 0
}

# After POST, GET /v1/verify/:bundle_id and assert actis_status. Exit nonzero on mismatch.
assert_verify_status() {
  local bundle_id="$1"
  local expected_status="$2"
  local label="$3"
  [ -z "$bundle_id" ] && return 0
  local verify_json
  verify_json=$(curl -s "${CURL_AUTH[@]}" "$CLOUD_BASE/v1/verify/$bundle_id" 2>/dev/null) || true
  local actual
  actual=$(echo "$verify_json" | jq -r '.actis_status // .pas_status // empty')
  if [ -z "$actual" ]; then
    echo "  ERROR: GET /v1/verify/$bundle_id returned no actis_status (404 or invalid response)" >&2
    exit 1
  fi
  if [ "$actual" != "$expected_status" ]; then
    echo "  ERROR: $label verify status mismatch: expected $expected_status, got $actual" >&2
    exit 1
  fi
  echo "  ✓ $label: actis_status=$actual"
}

SUCCESS_PACK="$PACKS/auditor_pack_success.zip"
PARTIAL_PACK="$PACKS/auditor_pack_101.zip"
TAMPER_PACK="$GOLDEN/tamper/auditor_pack_semantic_tampered.zip"

BUNDLE_SUCCESS=$(post_one "$SUCCESS_PACK" "success" || true)
BUNDLE_PARTIAL=$(post_one "$PARTIAL_PACK" "partial" || true)
BUNDLE_TAMPER=$(post_one "$TAMPER_PACK" "tamper" || true)

if [ -z "$BUNDLE_SUCCESS" ] && [ -z "$BUNDLE_PARTIAL" ] && [ -z "$BUNDLE_TAMPER" ]; then
  echo "  No bundles posted. Is Pact Cloud running at $CLOUD_BASE?"
  echo "  If cloud requires auth, set PACT_CLOUD_TOKEN (e.g. export PACT_CLOUD_TOKEN=test-token)"
  echo ""
else
  echo "  Verifying status via GET /v1/verify..."
  assert_verify_status "$BUNDLE_SUCCESS" "ACTIS_VERIFIED" "success"
  assert_verify_status "$BUNDLE_PARTIAL" "ACTIS_PARTIAL" "partial"
  assert_verify_status "$BUNDLE_TAMPER" "ACTIS_NONCOMPLIANT" "tamper"
fi

# 4) Print verify links + badge embed snippets
echo "═══════════════════════════════════════════════════════════"
echo "  Verify links & badge embed snippets"
echo "═══════════════════════════════════════════════════════════"
echo ""

print_links() {
  local bundle_id="$1"
  local label="$2"
  [ -z "$bundle_id" ] && return
  echo "--- $label ($bundle_id) ---"
  echo "  Verify (API):  $CLOUD_BASE/v1/verify/$bundle_id"
  echo "  Verify (UI):   $CONSOLE_BASE/verify/$bundle_id"
  echo "  Badge embed:   <script src=\"$CONSOLE_BASE/badge.js\" data-bundle=\"$bundle_id\" data-theme=\"dark\" data-size=\"md\"></script>"
  echo "  Markdown:      [Verify $label]($CONSOLE_BASE/verify/$bundle_id)"
  echo ""
}

print_links "$BUNDLE_SUCCESS" "Success"
print_links "$BUNDLE_PARTIAL" "Partial (101)"
print_links "$BUNDLE_TAMPER" "Tamper"

echo "Done. Viewer demos: pnpm evidence-viewer:dev → Demos tab."
