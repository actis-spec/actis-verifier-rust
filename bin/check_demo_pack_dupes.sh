#!/usr/bin/env bash
# =============================================================================
# Safety check: fail if demo pack zips exist outside canonical locations.
# Sanctioned: design_partner_bundle/demo/h5-golden/** and
#             apps/evidence-viewer/public/demo-packs/ (viewer bundled demos).
# =============================================================================
#
# Prints path and SHA-256 for each unsanctioned copy and exits non-zero.
# Use in CI or pre-commit to avoid stale/duplicate packs (e.g. in
# apps/evidence-viewer/public/packs or design_partner_bundle/packs).
#
# Usage (from repo root):
#   ./bin/check_demo_pack_dupes.sh
#   bash bin/check_demo_pack_dupes.sh
#
# Exit codes: 0 = no unsanctioned packs, 1 = one or more unsanctioned packs found

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SANCTIONED_GOLDEN="$REPO_ROOT/design_partner_bundle/demo/h5-golden"
SANCTIONED_VIEWER="$REPO_ROOT/apps/evidence-viewer/public/demo-packs"

FAILED=0

# Find all auditor_pack_*.zip under repo, excluding .git and node_modules
while IFS= read -r path; do
  [ -z "$path" ] && continue
  path_norm="${path#./}"
  abs="$REPO_ROOT/$path_norm"
  if [[ "$abs" != "$SANCTIONED_GOLDEN"/* && "$abs" != "$SANCTIONED_VIEWER"/* ]]; then
    hash=""
    if command -v shasum >/dev/null 2>&1; then
      hash=$(shasum -a 256 "$abs" 2>/dev/null | awk '{print $1}')
    elif command -v sha256sum >/dev/null 2>&1; then
      hash=$(sha256sum "$abs" 2>/dev/null | awk '{print $1}')
    else
      hash="(no shasum/sha256sum)"
    fi
    echo "UNSANCTIONED: $path  SHA256: ${hash:-unknown}"
    FAILED=1
  fi
done < <(cd "$REPO_ROOT" && find . \( -path ./.git -o -path ./node_modules -o -path './*/.git' -o -path './*/node_modules' -o -path './packages/boxer/.tmp-*' -o -path './*/.tmp-*' \) -prune -o -type f -name 'auditor_pack_*.zip' -print 2>/dev/null)

if [ "$FAILED" -eq 1 ]; then
  echo ""
  echo "Demo packs must live only under design_partner_bundle/demo/h5-golden/ or apps/evidence-viewer/public/demo-packs/. Remove or move the above."
  exit 1
fi

echo "OK: no unsanctioned demo pack zips found."
exit 0
