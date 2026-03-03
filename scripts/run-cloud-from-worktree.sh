#!/usr/bin/env bash
# Run Pact Cloud from a worktree root (e.g. pact-cloud-worktree).
# Use this if "pnpm --filter @pact/pact-cloud dev" hangs or gives ECANCELED.
# Usage: from pact-cloud-worktree root, run: ./scripts/run-cloud-from-worktree.sh

set -e
export PNPM_NO_INTERACTIVE=1

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "Installing dependencies..."
pnpm install

echo "Building @pact/prophet..."
pnpm -C packages/prophet build

echo "Building @pact/verifier..."
pnpm -C packages/verifier build

echo "Starting Pact Cloud (services/pact-cloud)..."
pnpm -C services/pact-cloud dev
