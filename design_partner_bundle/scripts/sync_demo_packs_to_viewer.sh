#!/usr/bin/env bash
# Copy canonical golden demo zips into the Evidence Viewer's single demo-packs directory.
# Run from repo root. Packs are loaded from apps/evidence-viewer/public/demo-packs/*.zip.
#
# Usage: bash design_partner_bundle/scripts/sync_demo_packs_to_viewer.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUNDLE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$BUNDLE_DIR/.." && pwd)"
GOLDEN="$BUNDLE_DIR/demo/h5-golden"
DEST="$REPO_ROOT/apps/evidence-viewer/public/demo-packs"

mkdir -p "$DEST"

copy_if() {
  local src="$1"
  local dest_name="$2"
  if [ -f "$src" ]; then
    cp "$src" "$DEST/$dest_name"
    echo "  ✓ $dest_name"
  else
    echo "  ⚠ Missing: $src"
  fi
}

echo "Syncing demo packs to $DEST ..."
copy_if "$GOLDEN/success/auditor_pack_success.zip" "auditor_pack_success.zip"
copy_if "$GOLDEN/policy_abort/auditor_pack_101.zip" "auditor_pack_101.zip"
copy_if "$GOLDEN/timeout/auditor_pack_timeout.zip" "auditor_pack_timeout.zip"
copy_if "$GOLDEN/tamper/auditor_pack_semantic_tampered.zip" "auditor_pack_semantic_tampered.zip"
echo "Done. Viewer loads demos from /demo-packs/."
