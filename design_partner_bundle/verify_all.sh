#!/usr/bin/env bash
pnpm -C packages/verifier build >/dev/null
pnpm -C packages/boxer build >/dev/null 2>&1 || true
#
# Design Partner Bundle - Verification Script
#
# Verifies all auditor packs in this bundle using the pact-verifier CLI.
# Self-contained: installs the verifier from included tarball if not available.
#
# Usage:
#   bash verify_all.sh
#
# Exit codes:
#   0 - All packs verified successfully
#   1 - One or more packs failed verification
#

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
PACKS_DIR="$SCRIPT_DIR/packs"
PROPHET_TGZ="$SCRIPT_DIR/verifier/pact-prophet-0.1.0.tgz"
VERIFIER_TGZ="$SCRIPT_DIR/verifier/pact-verifier-0.2.1.tgz"

echo "═══════════════════════════════════════════════════════════"
echo "  Pact Design Partner Bundle - Verification"
echo "═══════════════════════════════════════════════════════════"
echo ""

# Check for jq
if ! command -v jq &> /dev/null; then
  echo "❌ Error: jq is required but not installed."
  echo "   Install with: brew install jq (macOS) or apt-get install jq (Linux)"
  exit 1
fi

# Selection order: repo verifier (best) -> tarball (self-contained) -> global (last)
REPO_VERIFIER="$SCRIPT_DIR/../bin/pact-verifier.mjs"
if [ -f "$REPO_VERIFIER" ]; then
  PACT_VERIFIER="node $REPO_VERIFIER"
  echo "Using repo verifier: $REPO_VERIFIER"
elif [ -f "$VERIFIER_TGZ" ]; then
  echo "Installing pact-verifier from included tarball..."
  
  # Create temp directory for installation (prophet first so verifier's dependency resolves)
  TEMP_INSTALL_DIR=$(mktemp -d)
  trap "rm -rf '$TEMP_INSTALL_DIR'" EXIT
  
  cd "$TEMP_INSTALL_DIR"
  npm init -y > /dev/null 2>&1
  if [ -f "$PROPHET_TGZ" ]; then
    npm install "$PROPHET_TGZ" > /dev/null 2>&1
  fi
  npm install "$VERIFIER_TGZ" > /dev/null 2>&1
  
  PACT_VERIFIER="$TEMP_INSTALL_DIR/node_modules/.bin/pact-verifier"
  
  if [ ! -f "$PACT_VERIFIER" ]; then
    echo "❌ Error: Failed to install pact-verifier from tarball"
    exit 1
  fi
  
  echo "   ✓ Installed pact-verifier from tarball"
  cd "$SCRIPT_DIR"
elif command -v pact-verifier &> /dev/null; then
  PACT_VERIFIER="pact-verifier"
  echo "Using installed pact-verifier: $(which pact-verifier)"
else
  echo "❌ Error: pact-verifier not found and tarball not available."
  echo "   Install with: npm install -g @pact/verifier"
  echo "   Or ensure $VERIFIER_TGZ exists"
  exit 1
fi

echo ""
echo "Verifying auditor packs..."
echo ""

FAILED=0
PASSED=0
REGENERATED=${REGENERATED:-0}
STALE_DEMO=0

# Safe emptiness check: find zips in packs/ (no glob)
PACKS_ZIPS=""
if [ -d "$PACKS_DIR" ]; then
  PACKS_ZIPS=$(find "$PACKS_DIR" -maxdepth 1 -name '*.zip' 2>/dev/null || true)
fi
if [ -z "$PACKS_ZIPS" ]; then
  echo "⚠️  No ZIP files in $PACKS_DIR"
  SETUP_SCRIPT="$SCRIPT_DIR/setup_demo.sh"
  if [ -f "$SETUP_SCRIPT" ]; then
    echo "  Running setup_demo.sh to generate and copy packs..."
    bash "$SETUP_SCRIPT" > /dev/null 2>&1 || true
    PACKS_ZIPS=$(find "$PACKS_DIR" -maxdepth 1 -name '*.zip' 2>/dev/null || true)
  fi
  # Require at least packs/ or demo/h5-golden to have zips (no false green)
  DEMO_ZIPS=$(find "$SCRIPT_DIR/demo/h5-golden" -maxdepth 2 -name '*.zip' 2>/dev/null || true)
  if [ -z "$PACKS_ZIPS" ] && [ -z "$DEMO_ZIPS" ]; then
    echo "❌ Error: setup_demo.sh did not produce any packs (packs/ and demo/h5-golden both empty)."
    echo "   Ensure design_partner_bundle/demo_fixtures/h5-golden exists and run.sh scripts succeed."
    exit 1
  fi
fi

if [ -n "$PACKS_ZIPS" ]; then
  while IFS= read -r ZIP_FILE; do
    [ -f "$ZIP_FILE" ] || continue
    PACK_NAME=$(basename "$ZIP_FILE")
    echo "  Verifying: $PACK_NAME"
    VERIFY_OUTPUT=$(eval "$PACT_VERIFIER auditor-pack-verify --zip \"$ZIP_FILE\"" 2>/dev/null || true)
    OK=$(echo "$VERIFY_OUTPUT" | jq -r '.ok' 2>/dev/null || echo "false")
    CHECKSUMS_OK=$(echo "$VERIFY_OUTPUT" | jq -r '.checksums_ok' 2>/dev/null || echo "false")
    RECOMPUTE_OK=$(echo "$VERIFY_OUTPUT" | jq -r '.recompute_ok' 2>/dev/null || echo "false")
    PROPHET_PRESENT=$(echo "$VERIFY_OUTPUT" | jq -r '.prophet_present' 2>/dev/null || echo "false")
    PROPHET_SCHEMA_OK=$(echo "$VERIFY_OUTPUT" | jq -r '.prophet_schema_ok' 2>/dev/null || echo "null")
    PROPHET_HASH_OK=$(echo "$VERIFY_OUTPUT" | jq -r '.prophet_hash_ok' 2>/dev/null || echo "null")
    if [ "$OK" = "true" ] && [ "$CHECKSUMS_OK" = "true" ] && [ "$RECOMPUTE_OK" = "true" ]; then
      if [ "$PROPHET_PRESENT" = "true" ]; then
        if [ "$PROPHET_SCHEMA_OK" != "true" ]; then
          echo "    ❌ FAIL: Prophet schema_ok=$PROPHET_SCHEMA_OK (expected true when Prophet present)"
          FAILED=$((FAILED + 1))
        elif [ "$PROPHET_HASH_OK" = "false" ]; then
          echo "    ❌ FAIL: Prophet hash_ok=false (expected true for valid pack)"
          FAILED=$((FAILED + 1))
        else
          echo "    ✓ PASS: ok=$OK, checksums_ok=$CHECKSUMS_OK, recompute_ok=$RECOMPUTE_OK; Prophet ok"
          PASSED=$((PASSED + 1))
        fi
      else
        echo "    ✓ PASS: ok=$OK, checksums_ok=$CHECKSUMS_OK, recompute_ok=$RECOMPUTE_OK"
        PASSED=$((PASSED + 1))
      fi
    else
      echo "    ❌ FAIL: ok=$OK, checksums_ok=$CHECKSUMS_OK, recompute_ok=$RECOMPUTE_OK"
      echo "    JSON output: $VERIFY_OUTPUT"
      FAILED=$((FAILED + 1))
    fi
  done <<< "$PACKS_ZIPS"
fi

# Verify demo packs
DEMO_DIR="$SCRIPT_DIR/demo/h5-golden"
if [ -d "$DEMO_DIR" ]; then
  echo ""
  echo "Verifying demo packs..."
  echo ""
  
  for SCENARIO_DIR in "$DEMO_DIR"/success "$DEMO_DIR"/policy_abort "$DEMO_DIR"/timeout "$DEMO_DIR"/tamper "$DEMO_DIR"/tier3; do
    if [ ! -d "$SCENARIO_DIR" ]; then
      continue
    fi
    
    SCENARIO_NAME=$(basename "$SCENARIO_DIR")
    
    for ZIP_FILE in "$SCENARIO_DIR"/*.zip; do
      if [ ! -f "$ZIP_FILE" ]; then
        continue
      fi
      
      PACK_NAME=$(basename "$ZIP_FILE")
      echo "  Verifying demo/$SCENARIO_NAME: $PACK_NAME"
      
      # Run verification - capture stdout and stderr (stderr has e.g. "Corrupted zip" errors)
      VERIFY_OUTPUT=$(eval "$PACT_VERIFIER auditor-pack-verify --zip \"$ZIP_FILE\"" 2>&1 || true)
      
      # Parse results (first JSON in output; stderr may be appended after)
      OK=$(echo "$VERIFY_OUTPUT" | jq -r '.ok' 2>/dev/null | head -1 || echo "false")
      CHECKSUMS_OK=$(echo "$VERIFY_OUTPUT" | jq -r '.checksums_ok' 2>/dev/null | head -1 || echo "false")
      RECOMPUTE_OK=$(echo "$VERIFY_OUTPUT" | jq -r '.recompute_ok' 2>/dev/null | head -1 || echo "false")
      PROPHET_PRESENT=$(echo "$VERIFY_OUTPUT" | jq -r '.prophet_present' 2>/dev/null | head -1 || echo "false")
      PROPHET_SCHEMA_OK=$(echo "$VERIFY_OUTPUT" | jq -r '.prophet_schema_ok' 2>/dev/null | head -1 || echo "null")
      PROPHET_HASH_OK=$(echo "$VERIFY_OUTPUT" | jq -r '.prophet_hash_ok' 2>/dev/null | head -1 || echo "null")
      
      # For tamper scenario, ok=false is expected (tamper detected; Prophet hash mismatch when hash included)
      if [ "$SCENARIO_NAME" = "tamper" ]; then
        if [ "$OK" = "false" ] && [ "$RECOMPUTE_OK" = "false" ]; then
          MSG="ok=$OK, checksums_ok=$CHECKSUMS_OK, recompute_ok=$RECOMPUTE_OK (tamper correctly detected)"
          if [ "$PROPHET_HASH_OK" = "false" ]; then
            MSG="$MSG; Prophet hash mismatch detected"
          fi
          echo "    ✓ PASS (expected): $MSG"
          PASSED=$((PASSED + 1))
        else
          echo "    ❌ FAIL (unexpected): ok=$OK, checksums_ok=$CHECKSUMS_OK, recompute_ok=$RECOMPUTE_OK (tamper should have been detected)"
          FAILED=$((FAILED + 1))
        fi
      else
        # Success, policy_abort, timeout, tier3: must pass and (when Prophet present) schema/hash ok
        if [ "$OK" = "true" ] && [ "$CHECKSUMS_OK" = "true" ] && [ "$RECOMPUTE_OK" = "true" ]; then
          MSG="ok=$OK, checksums_ok=$CHECKSUMS_OK, recompute_ok=$RECOMPUTE_OK"
          if [ "$PROPHET_PRESENT" = "true" ]; then
            if [ "$PROPHET_SCHEMA_OK" != "true" ]; then
              echo "    ❌ FAIL: $MSG; Prophet schema_ok=$PROPHET_SCHEMA_OK (expected true when Prophet present)"
              FAILED=$((FAILED + 1))
            elif [ "$PROPHET_HASH_OK" = "false" ]; then
              echo "    ❌ FAIL: $MSG; Prophet hash_ok=false (expected true for valid pack)"
              FAILED=$((FAILED + 1))
            else
              echo "    ✓ PASS: $MSG; Prophet present, schema ok, hash ok"
              PASSED=$((PASSED + 1))
            fi
          else
            echo "    ✓ PASS: $MSG"
            PASSED=$((PASSED + 1))
          fi
        else
          echo "    ❌ FAIL: ok=$OK, checksums_ok=$CHECKSUMS_OK, recompute_ok=$RECOMPUTE_OK"
          echo "    JSON output: $VERIFY_OUTPUT"
          FAILED=$((FAILED + 1))
          if echo "$VERIFY_OUTPUT" | grep -q "Corrupted zip\|end of central directory"; then
            STALE_DEMO=1
          fi
        fi
      fi
    done
  done
fi

# Auto-rebuild demo once if failures look like stale/corrupted packs
if [ "$FAILED" -gt 0 ] && [ "$STALE_DEMO" -eq 1 ] && [ "$REGENERATED" -eq 0 ]; then
  echo ""
  echo "⚠️  Stale demo packs detected; regenerating from fixtures..."
  bash "$SCRIPT_DIR/setup_demo.sh" > /dev/null 2>&1 || true
  echo "  Re-running full verification..."
  echo ""
  exec env REGENERATED=1 "$0" "$@"
fi

# Boxer recompute: art pack + anchors -> snapshot with anchor badges (optional)
if [ -f "$REPO_ROOT/packages/boxer/dist/cli/recompute.js" ]; then
  ART_PACK="$PACKS_DIR/auditor_pack_art_success.zip"
  ART_ANCHORS="$REPO_ROOT/fixtures/anchors/art_anchors.json"
  BOXER_ART_SNAPSHOT="/tmp/passport_art_v0_4.json"
  if [ -f "$ART_PACK" ] && [ -f "$ART_ANCHORS" ]; then
    echo ""
    echo "Boxer recompute (art pack + anchors)..."
    echo ""
    node "$REPO_ROOT/packages/boxer/dist/cli/recompute.js" \
      --pack "$ART_PACK" --anchors "$ART_ANCHORS" --out "$BOXER_ART_SNAPSHOT" 2>/dev/null || true
    if [ -f "$BOXER_ART_SNAPSHOT" ]; then
      ANCHOR_COUNT=$(jq '[.entities[]? | select((.anchors | length) > 0)] | length' "$BOXER_ART_SNAPSHOT" 2>/dev/null || echo "0")
      if [ "${ANCHOR_COUNT:-0}" -ge 1 ]; then
        echo "  ✓ PASS: Boxer art snapshot has entities with anchor badges (count=$ANCHOR_COUNT)"
        PASSED=$((PASSED + 1))
      else
        echo "  ❌ FAIL: Boxer art snapshot missing anchor badges"
        FAILED=$((FAILED + 1))
      fi
    else
      echo "  ❌ FAIL: Boxer did not produce $BOXER_ART_SNAPSHOT"
      FAILED=$((FAILED + 1))
    fi
  else
    echo ""
    echo "  Skip: Boxer recompute (art) requires packs/auditor_pack_art_success.zip and fixtures/anchors/art_anchors.json"
  fi

  # Boxer recompute: API pack + anchors -> snapshot with Provider B KYB badge (optional)
  API_PACK="$PACKS_DIR/auditor_pack_api_success.zip"
  API_ANCHORS="$REPO_ROOT/fixtures/anchors/api_anchors.json"
  BOXER_API_SNAPSHOT="/tmp/passport_api_v0_4.json"
  if [ -f "$API_PACK" ] && [ -f "$API_ANCHORS" ]; then
    echo ""
    echo "Boxer recompute (API pack + anchors)..."
    echo ""
    node "$REPO_ROOT/packages/boxer/dist/cli/recompute.js" \
      --pack "$API_PACK" --anchors "$API_ANCHORS" --out "$BOXER_API_SNAPSHOT" 2>/dev/null || true
    if [ -f "$BOXER_API_SNAPSHOT" ]; then
      PROVIDER_B_KYB=$(jq '[.entities[]? | select(.signer_public_key_b58 == "CACXbtJrzCQqTJ3Ms5EYjgmd4xccVm6uADUYLHZuMYLx") | .anchors[]? | select(.type == "kyb_verified")] | length' "$BOXER_API_SNAPSHOT" 2>/dev/null || echo "0")
      if [ "${PROVIDER_B_KYB:-0}" -ge 1 ]; then
        echo "  ✓ PASS: Boxer API snapshot has Provider B KYB badge"
        PASSED=$((PASSED + 1))
      else
        echo "  ❌ FAIL: Boxer API snapshot missing Provider B KYB badge"
        FAILED=$((FAILED + 1))
      fi
    else
      echo "  ❌ FAIL: Boxer did not produce $BOXER_API_SNAPSHOT"
      FAILED=$((FAILED + 1))
    fi
  else
    echo ""
    echo "  Skip: Boxer recompute (API) requires packs/auditor_pack_api_success.zip and fixtures/anchors/api_anchors.json"
  fi
else
  if [ -f "$PACKS_DIR/auditor_pack_art_success.zip" ] || [ -f "$PACKS_DIR/auditor_pack_api_success.zip" ]; then
    echo ""
    echo "  ⚠️  Skip: Boxer not built (pnpm -C packages/boxer build)"
  fi
fi

# Smoke: precomputed revoked snapshot has revoked anchor and revocation recommendation
REVOKED_SNAPSHOT="$SCRIPT_DIR/fixtures/snapshots/passport_api_revoked.json"
if [ -f "$REVOKED_SNAPSHOT" ]; then
  echo ""
  echo "Smoke: revoked snapshot (viewer warning expected)..."
  REVOKED_ANCHORS=$(jq '[.entities[]?.anchors[]? | select(.revoked == true)] | length' "$REVOKED_SNAPSHOT" 2>/dev/null || echo "0")
  REVOKED_REC=$(jq '[.recommendations[]? | select(.type == "avoid_revoked_identity" or .type == "revocation_warning")] | length' "$REVOKED_SNAPSHOT" 2>/dev/null || echo "0")
  if [ "${REVOKED_ANCHORS:-0}" -ge 1 ] && [ "${REVOKED_REC:-0}" -ge 1 ]; then
    echo "  ✓ PASS: revoked snapshot has revoked anchor(s) and revocation recommendation (viewer will show warning)"
    PASSED=$((PASSED + 1))
  else
    echo "  ❌ FAIL: revoked snapshot missing revoked anchor or recommendation (revoked_anchors=$REVOKED_ANCHORS, recs=$REVOKED_REC)"
    FAILED=$((FAILED + 1))
  fi
fi

echo ""
echo "═══════════════════════════════════════════════════════════"

if [ "$FAILED" -eq 0 ]; then
  echo "  ✅ All $PASSED checks passed!"
  echo "═══════════════════════════════════════════════════════════"
  exit 0
else
  echo "  ❌ $FAILED check(s) failed, $PASSED passed"
  echo "═══════════════════════════════════════════════════════════"
  exit 1
fi
