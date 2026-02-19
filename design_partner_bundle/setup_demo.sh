#!/bin/bash
#
# Setup script for Design Partner Bundle H5 Golden Demo.
#
# 1. Copies repo root demo/h5-golden -> design_partner_bundle/demo/h5-golden (if source exists).
# 2. Runs scenario scripts to generate auditor packs in demo/h5-golden/*/.
# 3. Copies generated packs into design_partner_bundle/packs/ with stable names.
#
# Idempotent: safe to run multiple times (overwrites existing zips).
#

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DEMO_SOURCE="$REPO_ROOT/demo/h5-golden"
DEMO_DEST="$SCRIPT_DIR/demo/h5-golden"
PACKS_DEST="$SCRIPT_DIR/packs"

echo "Setting up H5 Golden Demo in design_partner_bundle..."
echo ""

# Copy demo directory from repo root if present
if [ -d "$DEMO_SOURCE" ]; then
  echo "Copying demo/h5-golden to design_partner_bundle/demo/h5-golden..."
  mkdir -p "$SCRIPT_DIR/demo"
  cp -r "$DEMO_SOURCE" "$DEMO_DEST"
  echo "  ✓ Copied demo structure"
else
  if [ ! -d "$DEMO_DEST" ]; then
    echo "⚠️  Warning: $DEMO_SOURCE not found and $DEMO_DEST missing; cannot generate packs"
    exit 0
  fi
  echo "  ✓ Using existing design_partner_bundle/demo/h5-golden"
fi

# Generate demo packs
if [ ! -d "$DEMO_DEST" ]; then
  echo "⚠️  Demo directory not found at $DEMO_DEST"
  exit 0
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
# tamper scenario exists but is expected to fail verification; do not copy to packs/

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
