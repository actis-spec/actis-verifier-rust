#!/usr/bin/env bash
# =============================================================================
# Copy canonical Golden Demo packs into the Evidence Viewer (public/demo-packs).
# Source of truth: design_partner_bundle/demo/h5-golden/
# Destination: apps/evidence-viewer/public/demo-packs/
# Never writes to apps/evidence-viewer/dist/ or design_partner_bundle/packs/.
# =============================================================================
#
# Usage (from repo root): bash ./bin/copy_demo_packs_to_viewer.sh
# Or: pnpm evidence-viewer:demo-packs
#
# Exit: 0 on success, non-zero if any required source pack is missing.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# 1) Ensure run from repo root (must have design_partner_bundle and apps/evidence-viewer)
if [ ! -d "$REPO_ROOT/design_partner_bundle/demo/h5-golden" ] || [ ! -d "$REPO_ROOT/apps/evidence-viewer" ]; then
  echo "Error: Run this script from the repository root." >&2
  echo "  Example: bash ./bin/copy_demo_packs_to_viewer.sh" >&2
  echo "  Current dir: $(pwd)" >&2
  exit 1
fi

GOLDEN="$REPO_ROOT/design_partner_bundle/demo/h5-golden"
DEST="$REPO_ROOT/apps/evidence-viewer/public/demo-packs"
# Same entrypoint as bin/pact-verifier.mjs auditor-pack-verify (we run node directly to capture JSON)
VERIFIER_SCRIPT="$REPO_ROOT/packages/verifier/dist/cli/auditor_pack_verify.js"

# 2) Auto-build verifier and prophet if missing (clean-clone reproducibility)
if [ ! -f "$VERIFIER_SCRIPT" ]; then
  echo "Verifier not built; building verifier (and prophet if needed)..." >&2
  if [ ! -f "$REPO_ROOT/packages/prophet/dist/index.js" ]; then
    (cd "$REPO_ROOT" && pnpm -C packages/prophet build) >&2
  fi
  (cd "$REPO_ROOT" && pnpm -C packages/verifier build) >&2
fi

# 3) Create destination directory if missing
mkdir -p "$DEST"

# Run verifier on a copied pack; print verify: ok= recompute_ok= checksums_ok=. No change to pack bytes.
verify_one() {
  local dst_path="$1"
  if [ ! -f "$VERIFIER_SCRIPT" ]; then
    return
  fi
  local out
  out=$(node "$VERIFIER_SCRIPT" --zip "$dst_path" --allow-nonstandard 2>/dev/null) || true
  local ok recompute_ok checksums_ok
  ok=$(echo "$out" | jq -r '.ok // "false"' 2>/dev/null || echo "false")
  recompute_ok=$(echo "$out" | jq -r '.recompute_ok // "false"' 2>/dev/null || echo "false")
  checksums_ok=$(echo "$out" | jq -r '.checksums_ok // "false"' 2>/dev/null || echo "false")
  echo "  verify: ok=$ok recompute_ok=$recompute_ok checksums_ok=$checksums_ok"
}

FAILED=0

# Copy one pack; print "src -> dst", sha256, then verify. Exit 1 if src missing.
copy_one() {
  local src="$1"
  local dst_name="$2"
  if [ ! -f "$src" ]; then
    echo "Missing: $src" >&2
    FAILED=1
    return
  fi
  cp "$src" "$DEST/$dst_name"
  echo "  $src -> $DEST/$dst_name"
  shasum -a 256 "$DEST/$dst_name" | awk '{print "  sha256: " $1}'
  verify_one "$DEST/$dst_name"
}

# 4) Copy the 3 known packs
copy_one "$GOLDEN/success/auditor_pack_success.zip" "auditor_pack_success.zip"
copy_one "$GOLDEN/policy_abort/auditor_pack_101.zip" "auditor_pack_101.zip"
copy_one "$GOLDEN/timeout/auditor_pack_timeout.zip" "auditor_pack_timeout.zip"

# 5) Tamper: auto-detect zip under tamper/ (only *.zip, or prefer name containing "tamper")
TAMPER_DIR="$GOLDEN/tamper"
TAMPER_SRC=""
if [ -d "$TAMPER_DIR" ]; then
  # Prefer one containing "tamper" in filename, then first *.zip
  for f in "$TAMPER_DIR"/*.zip; do
    [ -f "$f" ] || continue
    if [ -z "$TAMPER_SRC" ]; then
      TAMPER_SRC="$f"
    fi
    case "$(basename "$f")" in
    *tamper*) TAMPER_SRC="$f"; break ;;
    esac
  done
fi

if [ -z "$TAMPER_SRC" ] || [ ! -f "$TAMPER_SRC" ]; then
  echo "Missing: tamper pack (expected one *.zip in $TAMPER_DIR)" >&2
  FAILED=1
else
  copy_one "$TAMPER_SRC" "auditor_pack_semantic_tampered.zip"
fi

if [ "$FAILED" -eq 1 ]; then
  exit 1
fi

# 6) Final line
echo ""
echo "Demo packs copied. You can now load them from /demo-packs/ in the Viewer."
