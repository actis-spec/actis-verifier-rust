#!/usr/bin/env bash
# =============================================================================
# Ensure verifier and prophet are built (for demo run.sh scripts).
# Source from run.sh after REPO_ROOT is set: source "$REPO_ROOT/design_partner_bundle/scripts/ensure_builds.sh"
# Uses REPO_ROOT from caller; runs pnpm from repo root.
# =============================================================================

if [ -z "${REPO_ROOT:-}" ]; then
  echo "ensure_builds.sh: REPO_ROOT must be set" >&2
  return 2
fi

if [ ! -f "$REPO_ROOT/packages/verifier/dist/cli/auditor_pack.js" ]; then
  echo "Building verifier..." >&2
  (cd "$REPO_ROOT" && pnpm -C packages/verifier build) >&2
fi

if [ ! -f "$REPO_ROOT/packages/prophet/dist/index.js" ]; then
  echo "Building prophet..." >&2
  (cd "$REPO_ROOT" && pnpm -C packages/prophet build) >&2
fi
