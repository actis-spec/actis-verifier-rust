#!/usr/bin/env bash
#
# Build verifier (and prophet) tarballs for the design partner bundle.
# Verifier depends on @pact/prophet; npm pack with "workspace:*" is not
# installable outside the monorepo, so we temporarily rewrite the
# dependency to a concrete version, pack, then restore package.json.
#
# Usage: from repo root, bash scripts/build-bundle-verifier.sh
#
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
VERIFIER_DIR="$REPO_ROOT/packages/verifier"
PROPHET_DIR="$REPO_ROOT/packages/prophet"
BUNDLE_VERIFIER_DIR="$REPO_ROOT/design_partner_bundle/verifier"

# Prophet version must match what verify_all.sh installs first (tarball name)
PROPHET_VERSION="0.1.0"

cd "$REPO_ROOT"

# Build so dist/ exists
echo "Building verifier..."
pnpm -C packages/verifier build >/dev/null

# --- Verifier tarball (rewrite dependency, pack, restore) ---
VERIFIER_PKG="$VERIFIER_DIR/package.json"
BACKUP="$VERIFIER_DIR/package.json.bundle-bak"
trap "mv -f '$BACKUP' '$VERIFIER_PKG' 2>/dev/null; exit" EXIT INT TERM

cp "$VERIFIER_PKG" "$BACKUP"
# Rewrite workspace:* to concrete version so install from tarball resolves
if sed -i.bak "s/\"@pact\/prophet\": \"workspace:\*\"/\"@pact\/prophet\": \"$PROPHET_VERSION\"/" "$VERIFIER_PKG" 2>/dev/null; then
  rm -f "$VERIFIER_DIR/package.json.bak"
elif sed -i '' "s/\"@pact\/prophet\": \"workspace:\*\"/\"@pact\/prophet\": \"$PROPHET_VERSION\"/" "$VERIFIER_PKG" 2>/dev/null; then
  rm -f "$VERIFIER_DIR/package.json.bak"
else
  echo "Failed to rewrite package.json"
  exit 1
fi

echo "Packing verifier..."
(cd "$VERIFIER_DIR" && npm pack)
VERIFIER_TGZ=$(ls "$VERIFIER_DIR"/pact-verifier-*.tgz 2>/dev/null | head -1)
mv -f "$BACKUP" "$VERIFIER_PKG"
trap - EXIT INT TERM

if [ -z "$VERIFIER_TGZ" ] || [ ! -f "$VERIFIER_TGZ" ]; then
  echo "Verifier tarball not found"
  exit 1
fi
mkdir -p "$BUNDLE_VERIFIER_DIR"
mv -f "$VERIFIER_TGZ" "$BUNDLE_VERIFIER_DIR/"
echo "  -> $BUNDLE_VERIFIER_DIR/$(basename "$VERIFIER_TGZ")"

# --- Prophet tarball (no rewrite needed) ---
echo "Packing prophet..."
(cd "$PROPHET_DIR" && pnpm pack)
PROPHET_TGZ="$PROPHET_DIR/pact-prophet-$PROPHET_VERSION.tgz"
if [ -f "$PROPHET_TGZ" ]; then
  mv -f "$PROPHET_TGZ" "$BUNDLE_VERIFIER_DIR/"
  echo "  -> $BUNDLE_VERIFIER_DIR/pact-prophet-$PROPHET_VERSION.tgz"
fi

echo "Done. Run: bash design_partner_bundle/verify_all.sh"
