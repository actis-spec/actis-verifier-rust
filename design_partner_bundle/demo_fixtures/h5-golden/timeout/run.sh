#!/bin/bash
# =============================================================================
# H5 Golden Demo: Timeout Scenario (Settlement / SLA timeout - PACT-404)
# =============================================================================
#
# This script demonstrates the verification workflow for a negotiation that
# terminated due to settlement timeout (e.g. provider unreachable, SLA breach).
#
# Key Characteristics:
#   - Outcome: FAILED_TIMEOUT (or similar)
#   - Demonstrates Prophet snapshot inclusion for timeout cases
#
# Steps:
#   1. Generate an auditor pack from the transcript (with Prophet)
#   2. Verify the auditor pack integrity
#   3. Display GC summary
#
# Exit Codes:
#   0 - All verification steps passed
#   1 - One or more verification steps failed

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
FIXTURE="$SCRIPT_DIR/PACT-404-settlement-timeout.json"
[ -f "$FIXTURE" ] || FIXTURE="$REPO_ROOT/fixtures/failures/PACT-404-settlement-timeout.json"
AUDITOR_PACK="$SCRIPT_DIR/auditor_pack_timeout.zip"
# Always use repo verifier (node + path) so constitution hash and Prophet match current standard
VERIFIER_BIN="$REPO_ROOT/bin/pact-verifier.mjs"
run_verifier() { node "$VERIFIER_BIN" "$@"; }

# Ensure verifier and prophet are built (self-healing for clean clone)
# shellcheck source=../../scripts/ensure_builds.sh
source "$REPO_ROOT/design_partner_bundle/scripts/ensure_builds.sh"

echo "==============================================================================" >&2
echo "  H5 Golden Demo: Timeout Scenario (PACT-404)" >&2
echo "==============================================================================" >&2
echo "" >&2
echo "Fixture: $FIXTURE" >&2
echo "" >&2

# -----------------------------------------------------------------------------
# Step 1: Generate Auditor Pack (with Prophet)
# -----------------------------------------------------------------------------
echo "Step 1: Generating auditor pack..." >&2

run_verifier auditor-pack \
    --transcript "$FIXTURE" \
    --out "$AUDITOR_PACK" \
    --include-prophet

if [ ! -f "$AUDITOR_PACK" ]; then
    echo "ERROR: Failed to generate auditor pack" >&2
    exit 1
fi

echo "  Generated: $AUDITOR_PACK" >&2
echo "" >&2

# -----------------------------------------------------------------------------
# Step 2: Verify Auditor Pack
# -----------------------------------------------------------------------------
echo "Step 2: Verifying auditor pack integrity..." >&2

VERIFY_OUTPUT=$(run_verifier auditor-pack-verify --zip "$AUDITOR_PACK")
OK_VALUE=$(echo "$VERIFY_OUTPUT" | grep -o '"ok": *[a-z]*' | head -1 | grep -o 'true\|false')

if [ "$OK_VALUE" != "true" ]; then
    echo "" >&2
    echo "ERROR: Auditor pack verification failed (ok=$OK_VALUE)" >&2
    exit 1
fi

echo "" >&2
echo "  Verification: ok=true" >&2
echo "" >&2

# -----------------------------------------------------------------------------
# Step 3: Display GC Summary
# -----------------------------------------------------------------------------
echo "Step 3: GC Summary..." >&2
run_verifier gc-summary --transcript "$FIXTURE"
echo "" >&2

echo "==============================================================================" >&2
echo "  TIMEOUT: Pack generated and verified (includes Prophet snapshot)" >&2
echo "==============================================================================" >&2
exit 0
