# Pact One — Full Verification Gate Report

**Date:** 2025-02-19  
**Role:** Release captain  
**Goal:** Publish-the-standard release; verification gates only (no new features, no hygiene refactors).

---

## B1 — Clean setup (simulate new user)

### Commands run

```bash
rm -rf .pact
pnpm install
pnpm -C packages/verifier build
pnpm -C packages/prophet build
pnpm -C packages/boxer build
pnpm --filter @pact/acp-adapter build
pnpm --filter @pact/ucp-adapter build
```

### Result: **PASS**

| Step | Result | Notes |
|------|--------|--------|
| Remove `.pact` | OK | (none present) |
| `pnpm install` | OK | Lockfile up to date; packages installed |
| verifier build | OK | dist/cli + dist/bin built |
| prophet build | OK | dist/index.js + .d.ts |
| boxer build | OK | dist/cli/recompute.js |
| @pact/acp-adapter build | OK | tsc |
| @pact/ucp-adapter build | OK | tsc |

**Key output (pnpm install):**

```
Scope: all 16 workspace projects
Lockfile is up to date, resolution step is skipped
Done in 828ms using pnpm v9.15.9
```

---

## B2 — Test suite

### Commands run

```bash
pnpm --filter @pact/verifier test
pnpm --filter @pact/prophet test
pnpm --filter @pact/boxer test
pnpm test
```

### Result: **PASS**

| Package / scope | Test files | Tests | Result |
|-----------------|------------|--------|--------|
| @pact/verifier | 14 | 175 | passed |
| @pact/prophet | 5 | 35 | passed |
| @pact/boxer | 1 | 2 | passed (2 skips: art/API pack not found) |
| **Root `pnpm test`** | multiple | (see below) | passed |

**Root test summary (representative):**  
Verifier 175, evidence-viewer 178, passport 87, prophet 35, registry 38, prophet-api 42, passport-api 30, boxer 2, pact-authz 13, anchor-onboarding 11; one skipped (services/metering). **Root test run is stable and was executed; all passed.**

---

## B3 — Design Partner Bundle gate

### Command run

```bash
# Packs cleared to test “empty packs” path
rm -f design_partner_bundle/packs/*.zip
bash design_partner_bundle/verify_all.sh
```

### Result: **PASS**

- From empty `packs/`, script auto-ran `setup_demo.sh`, which generated demo packs and copied them into `design_partner_bundle/packs/`.
- All pack verifications passed.
- **Tamper pack** (`demo/tamper/auditor_pack_semantic_tampered.zip`): **expected-failure semantics** — `ok=false`, `recompute_ok=false` (tamper correctly detected); reported as “✓ PASS (expected)”.
- **Boxer recompute:** **SKIP** (art/API packs and anchors not in bundle) — message: “Skip: Boxer recompute (art) requires packs/auditor_pack_art_success.zip and fixtures/anchors/art_anchors.json” and same for API. No FAIL.
- Script exited **0**. “✅ All 8 checks passed!”

**Key output:**

```
Using repo verifier: .../bin/pact-verifier.mjs
⚠️  No ZIP files in .../design_partner_bundle/packs
  Running setup_demo.sh to generate and copy packs...
  Verifying: auditor_pack_timeout.zip    ✓ PASS ...
  Verifying: auditor_pack_101.zip         ✓ PASS ...
  Verifying: auditor_pack_success.zip    ✓ PASS ...
Verifying demo packs...
  Verifying demo/tamper: auditor_pack_semantic_tampered.zip
    ✓ PASS (expected): ok=false, checksums_ok=true, recompute_ok=false (tamper correctly detected)
  Skip: Boxer recompute (art) ...
  Skip: Boxer recompute (API) ...
  ✅ All 8 checks passed!
```

### B3b — Tarball / bundle-only path (self-contained story)

**Bundle fix (Option A):** Added `design_partner_bundle/verifier/pact-verifier-0.2.1.tgz` and `pact-prophet-0.1.0.tgz`. Verifier selection order in `verify_all.sh`: (1) repo verifier, (2) tarball, (3) global. To refresh bundle tarballs: `bash scripts/build-bundle-verifier.sh` (rewrites verifier dependency, packs, restores package.json, copies into design_partner_bundle/verifier/). When using tarball, script installs prophet tarball then verifier tarball so the verifier’s `@pact/prophet@0.1.0` dependency resolves.

**Commands run (force tarball usage):** Repo and global verifier hidden, then `bash design_partner_bundle/verify_all.sh`.

```bash
mv bin/pact-verifier.mjs /tmp/pact-verifier.mjs.bak
# hide global: mv $(which pact-verifier) $(dirname $(which pact-verifier))/pact-verifier.bak
bash design_partner_bundle/verify_all.sh
# restore both
```

**Result:** **PASS.** Script installed from tarball; all 8 checks passed (same as B3). “✅ All 8 checks passed!”

**Linux / Docker:** For release credibility, one Linux run (e.g. in a Docker container with Node + pnpm + jq) is recommended; not required for this report.

---

## B4 — Offline verifier gate

### Command run

```bash
node bin/pact-verifier.mjs auditor-pack-verify --zip design_partner_bundle/packs/auditor_pack_success.zip
```

### Result: **PASS** (offline; no network required)

**Recorded JSON fields:**

| Field | Value |
|-------|--------|
| `ok` | `true` |
| `checksums_ok` | `true` |
| `recompute_ok` | `true` |
| `prophet_present` | `true` |
| `prophet_schema_ok` | `true` |
| `prophet_hash_ok` | `true` |
| `prophet_spotcheck_ok` | `true` |

**Full JSON (key fields):**

```json
{
  "version": "auditor_pack_verify/1.0",
  "ok": true,
  "checksums_ok": true,
  "recompute_ok": true,
  "prophet_present": true,
  "prophet_schema_ok": true,
  "prophet_hash_ok": true,
  "prophet_spotcheck_ok": true,
  "prophet_ok_summary": "Prophet ok: contexts=1, max_level_available=L0, max_level_used=L0, drift_warnings=0"
}
```

---

## B5 — Evidence Viewer smoke

### Commands run

```bash
pnpm --filter @pact/evidence-viewer build
pnpm --filter @pact/evidence-viewer dev
# (started; confirmed local URL printed; then terminated)
```

### Result: **PASS**

- **Build:** Succeeded (Vite build; prophet prebuild ran).
- **Dev:** `pnpm --filter @pact/evidence-viewer dev` starts and prints:
  - `Local: http://localhost:5173/`
- **Pack for drag-drop:** User should use a success pack, e.g.  
  **`design_partner_bundle/packs/auditor_pack_success.zip`**  
  (or `design_partner_bundle/demo/h5-golden/success/auditor_pack_success.zip`).

---

## Part C — Release decision and tagging plan

### Ready to tag? **YES**

All gates (B1–B5) passed. No failing steps. Tarball path (B3b) passes with bundle 0.2.1 + prophet 0.1.0. Clean-state gate was run: `rm -rf node_modules .pact && pnpm install && bash design_partner_bundle/verify_all.sh` → exit 0, “✅ All 8 checks passed!”

### Proposed tag and git commands (do not run unless explicitly requested)

- **Tag:** `v1.0.0-pact-one`
- **Commands (execute only on explicit request):**
  ```bash
  git tag -a v1.0.0-pact-one -m "Pact One standard release: frozen surfaces (pact-transcript/4.0, dbl/2.0, prophet_snapshot_v1, constitution/1.0); verification gates passed"
  git push origin v1.0.0-pact-one
  ```

---

*Report generated as part of the Pact One publish-the-standard release. No behavior/semantic changes to transcript, DBL, Prophet, Constitution, verifier, or pack contents.*
