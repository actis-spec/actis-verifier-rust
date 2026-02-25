#!/usr/bin/env bash
# One-command Prophet demo: run setup_demo.sh, then print pack path and curl command.
# See docs/DEMO_PROPHET_FLOW.md for full narrative and steps.
set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

echo "Running design_partner_bundle/setup_demo.sh..."
bash "$REPO_ROOT/design_partner_bundle/setup_demo.sh"

PACK="$REPO_ROOT/design_partner_bundle/packs/auditor_pack_success.zip"
BASE="${PROPHET_BASE_URL:-http://localhost:4004}"

echo ""
echo "Pack path:"
echo "  $PACK"
echo ""
echo "POST to Prophet API (run prophet-api first: pnpm --filter @pact/prophet-api dev):"
echo "  curl -s -X POST \"$BASE/v1/prophet/from-auditor-pack\" \\"
echo "    -H \"x-api-key: YOUR_API_KEY\" \\"
echo "    -F \"pack=@$PACK\" \\"
echo "    -o response.json"
echo ""
echo "  (Omit -H \"x-api-key: ...\" if running locally without auth.)"
echo ""
echo "Then start Evidence Viewer: pnpm evidence-viewer:dev — load this pack and use Run Prophet (Verifier-backed) in the Evidence tab."
