#!/bin/bash
#
# Setup script for Design Partner Bundle H5 Golden Demo.
#
# Self-contained: uses design_partner_bundle/demo_fixtures/h5-golden as the
# source of scenario scripts and transcript inputs (no dependency on repo root
# demo/ or fixtures/). If design_partner_bundle/demo/h5-golden is missing, it
# is recreated by copying from demo_fixtures. Then runs scenario run.sh scripts
# to generate auditor packs and copies generated zips into design_partner_bundle/packs/.
#
# Idempotent: safe to run multiple times (overwrites existing zips).
#

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DEMO_FIXTURES="$SCRIPT_DIR/demo_fixtures/h5-golden"
DEMO_DEST="$SCRIPT_DIR/demo/h5-golden"
PACKS_DEST="$SCRIPT_DIR/packs"

echo "Setting up H5 Golden Demo in design_partner_bundle..."
echo ""

# Use demo_fixtures as the canonical source (self-contained bundle)
if [ ! -d "$DEMO_FIXTURES" ]; then
  echo "❌ Error: demo_fixtures not found at $DEMO_FIXTURES"
  exit 1
fi

# If demo/h5-golden is missing or we want to ensure it's fresh from fixtures, copy from demo_fixtures
if [ ! -d "$DEMO_DEST" ]; then
  echo "Copying demo_fixtures/h5-golden to design_partner_bundle/demo/h5-golden..."
  mkdir -p "$SCRIPT_DIR/demo"
  cp -r "$DEMO_FIXTURES" "$DEMO_DEST"
  echo "  ✓ Copied demo structure from demo_fixtures"
else
  echo "  ✓ Using existing design_partner_bundle/demo/h5-golden"
fi

echo ""
echo "Generating demo auditor packs..."

run_scenario() {
  local dir="$1"
  local name="$2"
  if [ -f "$dir/run.sh" ]; then
    (cd "$dir" && bash run.sh > /dev/null 2>&1) || true
    if [ -f "$dir/$name" ]; then
      echo "  ✓ Generated $name"
      return 0
    fi
  fi
  return 1
}

run_scenario "$DEMO_DEST/success"       "auditor_pack_success.zip" || true
run_scenario "$DEMO_DEST/policy_abort"  "auditor_pack_101.zip"     || true
run_scenario "$DEMO_DEST/timeout"       "auditor_pack_timeout.zip" || true
run_scenario "$DEMO_DEST/tier3"         "auditor_pack_tier3.zip"   || true
run_scenario "$DEMO_DEST/tamper"        "auditor_pack_semantic_tampered.zip" || true
# tamper pack is expected to fail verification; do not copy to packs/

echo ""
echo "Copying packs to design_partner_bundle/packs/..."
mkdir -p "$PACKS_DEST"
COPIED=0
for src in "$DEMO_DEST/success/auditor_pack_success.zip" \
           "$DEMO_DEST/policy_abort/auditor_pack_101.zip" \
           "$DEMO_DEST/timeout/auditor_pack_timeout.zip" \
           "$DEMO_DEST/tier3/auditor_pack_tier3.zip"; do
  if [ -f "$src" ]; then
    cp "$src" "$PACKS_DEST/"
    COPIED=$((COPIED + 1))
  fi
done
echo "  ✓ Copied $COPIED pack(s) to $PACKS_DEST"
echo ""
echo "✓ Demo setup complete. Run 'bash design_partner_bundle/verify_all.sh' to verify."
