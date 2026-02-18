#!/usr/bin/env bash
# =============================================================================
# Prophet showcase demo: aggregated pack from multiple fixtures
# =============================================================================
#
# Uses 3–6 fixtures (success, policy_abort, timeout, tier3), builds one
# auditor pack per fixture with --include-prophet, then builds a single
# "Prophet showcase pack" with merged prophet_snapshot_v1 for one subject.
# Deterministic and offline; for demo only.
#
# Outputs:
#   - Per-fixture packs: .demo-output/showcase/packs/<basename>.zip
#   - Showcase pack: .demo-output/showcase/prophet_showcase_pack.zip
#
# Prints: contexts count, max level, how many contexts used backoff,
#         then zip path for Evidence Viewer drag-drop.
#
# Usage (from repo root):
#   ./bin/prophet_showcase_demo.sh
#
# Exit codes: 0 = success, 1 = build or pack failed

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

DEMO_OUTPUT_DIR="$REPO_ROOT/.demo-output"
SHOWCASE_DIR="$DEMO_OUTPUT_DIR/showcase"
PACKS_DIR="$SHOWCASE_DIR/packs"
SHOWCASE_ZIP="$SHOWCASE_DIR/prophet_showcase_pack.zip"
VERIFIER="$REPO_ROOT/bin/pact-verifier.mjs"

# 3–6 fixtures: success, negotiated, tier3, policy violation, timeout, provider unreachable
FIXTURES=(
  "$REPO_ROOT/fixtures/success/SUCCESS-001-simple.json"
  "$REPO_ROOT/fixtures/success/SUCCESS-002-negotiated.json"
  "$REPO_ROOT/fixtures/success/SUCCESS-001-tier3.json"
  "$REPO_ROOT/fixtures/failures/PACT-101-policy-violation.json"
  "$REPO_ROOT/fixtures/failures/PACT-404-settlement-timeout.json"
  "$REPO_ROOT/fixtures/failures/PACT-420-provider-unreachable.json"
)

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

mkdir -p "$PACKS_DIR"

# -----------------------------------------------------------------------------
# Per-fixture auditor packs with Prophet
# -----------------------------------------------------------------------------
echo "==============================================================================" >&2
echo "  Prophet showcase: generating packs per fixture" >&2
echo "==============================================================================" >&2

PACK_PATHS=()
for f in "${FIXTURES[@]}"; do
  base="$(basename "$f" .json)"
  out_zip="$PACKS_DIR/${base}.zip"
  echo "  $base -> $out_zip" >&2
  "$VERIFIER" auditor-pack \
    --transcript "$f" \
    --out "$out_zip" \
    --include-prophet
  PACK_PATHS+=( "$out_zip" )
done
echo "" >&2

# -----------------------------------------------------------------------------
# Build Prophet showcase pack (merged snapshot)
# -----------------------------------------------------------------------------
echo "==============================================================================" >&2
echo "  Prophet showcase: building merged pack" >&2
echo "==============================================================================" >&2

BUILD_OUTPUT="$SHOWCASE_DIR/build_output.txt"
set -o pipefail
npx tsx "$REPO_ROOT/packages/verifier/scripts/build_prophet_showcase.ts" \
  "${PACK_PATHS[@]}" \
  --out "$SHOWCASE_ZIP" \
  | tee "$BUILD_OUTPUT"
set +o pipefail

# Parse script output
CONTEXTS_COUNT=""
MAX_LEVEL=""
BACKOFF_COUNT=""
ZIP_PATH=""
while IFS= read -r line; do
  case "$line" in
    CONTEXTS_COUNT=*) CONTEXTS_COUNT="${line#CONTEXTS_COUNT=}" ;;
    MAX_LEVEL=*)      MAX_LEVEL="${line#MAX_LEVEL=}" ;;
    BACKOFF_COUNT=*)  BACKOFF_COUNT="${line#BACKOFF_COUNT=}" ;;
    ZIP_PATH=*)       ZIP_PATH="${line#ZIP_PATH=}" ;;
  esac
done < "$BUILD_OUTPUT"

echo "" >&2
echo "==============================================================================" >&2
echo "  Prophet showcase: summary" >&2
echo "==============================================================================" >&2
echo "  contexts count:     $CONTEXTS_COUNT" >&2
echo "  max level:          $MAX_LEVEL" >&2
echo "  contexts w/ backoff: $BACKOFF_COUNT" >&2
echo "" >&2
echo "  Zip path (for drag-drop into Evidence Viewer):" >&2
echo "    $ZIP_PATH" >&2
echo "" >&2
echo "  To start Evidence Viewer: pnpm evidence-viewer:dev" >&2
echo "" >&2

echo "ZIP_PATH=$ZIP_PATH"

exit 0
