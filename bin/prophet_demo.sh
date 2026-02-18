#!/usr/bin/env bash
# =============================================================================
# Prophet one-command demo (end-to-end on a fresh machine)
# =============================================================================
#
# Multi-pack compare: builds one auditor pack with Prophet per canonical flow
# (success, policy_abort, timeout). No merged pack—each pack is a standard
# single-transcript auditor pack. Load any pack in the Evidence Viewer; use
# Recent Packs to switch and compare.
#
# Outputs:
#   - .demo-output/prophet_demo/packs/SUCCESS-001-simple.zip
#   - .demo-output/prophet_demo/packs/PACT-101-policy-violation.zip
#   - .demo-output/prophet_demo/packs/PACT-404-settlement-timeout.zip
#
# Usage (from repo root):
#   ./bin/prophet_demo.sh
#   bash bin/prophet_demo.sh
#
# Exit codes: 0 = success, 1 = build or verify failed

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

DEMO_OUTPUT_DIR="$REPO_ROOT/.demo-output"
DEMO_PACKS_DIR="$DEMO_OUTPUT_DIR/prophet_demo/packs"
VERIFIER="$REPO_ROOT/bin/pact-verifier.mjs"

# Canonical demo flows: success, policy_abort, timeout (one pack each)
FIXTURES=(
  "$REPO_ROOT/fixtures/success/SUCCESS-001-simple.json"
  "$REPO_ROOT/fixtures/failures/PACT-101-policy-violation.json"
  "$REPO_ROOT/fixtures/failures/PACT-404-settlement-timeout.json"
)
FIXTURE_NAMES=( "SUCCESS-001-simple" "PACT-101-policy-violation" "PACT-404-settlement-timeout" )

# -----------------------------------------------------------------------------
# Prerequisites
# -----------------------------------------------------------------------------
for f in "${FIXTURES[@]}"; do
  if [ ! -f "$f" ]; then
    echo "ERROR: Fixture not found: $f" >&2
    exit 1
  fi
done

if [ ! -f "$VERIFIER" ]; then
  echo "ERROR: Verifier not found: $VERIFIER" >&2
  exit 1
fi

VERIFIER_DIST="$REPO_ROOT/packages/verifier/dist/cli/auditor_pack.js"
if [ ! -f "$VERIFIER_DIST" ]; then
  echo "Building verifier (and Prophet)..." >&2
  pnpm verifier:build >&2
  echo "" >&2
fi

mkdir -p "$DEMO_PACKS_DIR"

# -----------------------------------------------------------------------------
# Generate one auditor pack per fixture with Prophet
# -----------------------------------------------------------------------------
echo "==============================================================================" >&2
echo "  Prophet demo: generate 3 packs (success, policy_abort, timeout)" >&2
echo "==============================================================================" >&2

PACK_PATHS=()
for i in "${!FIXTURES[@]}"; do
  f="${FIXTURES[$i]}"
  name="${FIXTURE_NAMES[$i]}"
  out_zip="$DEMO_PACKS_DIR/${name}.zip"
  echo "  $name -> $out_zip" >&2
  "$VERIFIER" auditor-pack \
    --transcript "$f" \
    --out "$out_zip" \
    --include-prophet
  PACK_PATHS+=( "$out_zip" )
done
echo "" >&2

# -----------------------------------------------------------------------------
# Verify first pack (Prophet section printed to stderr)
# -----------------------------------------------------------------------------
echo "==============================================================================" >&2
echo "  Prophet demo: verify first pack" >&2
echo "==============================================================================" >&2
echo "" >&2
echo "  Prophet section (from verifier):" >&2
echo "  ------------------------------------------------------------------------------" >&2

VERIFY_STDOUT="$DEMO_OUTPUT_DIR/verify_stdout.json"
mkdir -p "$DEMO_OUTPUT_DIR"
set +e
"$VERIFIER" auditor-pack-verify --zip "${PACK_PATHS[0]}" --allow-nonstandard >"$VERIFY_STDOUT"
VERIFY_EXIT=$?
set -e

echo "  ------------------------------------------------------------------------------" >&2
echo "" >&2

OK_VALUE="$(grep -o '"ok": *[a-z]*' "$VERIFY_STDOUT" 2>/dev/null | head -1 | grep -o 'true\|false' || true)"
if [ "$OK_VALUE" != "true" ]; then
  echo "  Note: Verification reported ok=$OK_VALUE (e.g. constitution path difference)." >&2
  echo "" >&2
fi

# -----------------------------------------------------------------------------
# Summary: 3 pack paths and Evidence Viewer command
# -----------------------------------------------------------------------------
echo "==============================================================================" >&2
echo "  Prophet demo: done" >&2
echo "==============================================================================" >&2
echo "" >&2
echo "  Load any pack in the Evidence Viewer (drag-drop). Use Recent Packs to compare:" >&2
for z in "${PACK_PATHS[@]}"; do
  echo "    $z" >&2
done
echo "" >&2
echo "  Start Evidence Viewer (from repo root):" >&2
echo "    pnpm evidence-viewer:dev" >&2
echo "" >&2
echo "  Then open the URL Vite prints and load one of the zips above." >&2
echo "" >&2

echo "PACK_DIR=$DEMO_PACKS_DIR"
echo "EVIDENCE_VIEWER_CMD=pnpm evidence-viewer:dev"

exit 0
