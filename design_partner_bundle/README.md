# Pact Design Partner Bundle

**Pact** is the constitutional trust layer for autonomous agent transactions: it generates cryptographic evidence, assigns responsibility, and produces insurer-grade risk signals — all offline-verifiable.

Self-contained bundle for GC/insurer review of Pact verification artifacts (five layers: Core, Identity, Evidence, Settlement Integration, Intelligence).

---

## 5-minute runbook (offline demo)

Requires **jq** (macOS: `brew install jq`; Linux: `sudo apt-get install jq`). From a **fresh clone**, run from **repo root**:

```bash
pnpm install
./design_partner_bundle/verify_all.sh
pnpm --filter @pact/evidence-viewer dev
```

Then:

1. **Verify packs offline** — `verify_all.sh` runs `pact-verifier auditor-pack-verify` on packs under `design_partner_bundle/demo/h5-golden/` (no network).
2. **Evidence Viewer** — Does **not** ship embedded demo zips. In the Demos tab: use **Copy path** for the canonical folder `design_partner_bundle/demo/h5-golden/`, run **Generate demos** (`bash design_partner_bundle/setup_demo.sh`), then open or drag-drop packs from that folder.
3. **Two canonical pilots** — Open packs from `design_partner_bundle/demo/h5-golden/` (or `design_partner_bundle/fixtures/` if present). Then **Load Passport Snapshot** → choose from `design_partner_bundle/fixtures/snapshots/` (e.g. `passport_api_enterprise.json`, `passport_art_enterprise.json`).
4. **Revocation demo (offline)** — Load API pack, then load `passport_api_revoked.json`. See global banner, ⚠ on party with revoked anchor, and Party modal "Revoked" + reason. Evidence stays valid; trust degraded.

**Demo script:** [walkthrough/WALKTHROUGH.md](walkthrough/WALKTHROUGH.md) — step-by-step (API first, then Art, then revoked).

**Registry:** Not required for this runbook. Optional for "live issuance" demos (see [Optional: Live identity issuance](#optional-live-identity-issuance) below).

---

## Contents

### Documentation

| File | Description |
|------|-------------|
| `CONSTITUTION_v1.md` | Pact Rules of Evidence & Responsibility Attribution |
| `GC_5_MINUTE_APPROVAL_CHECKLIST.md` | Quick legal approval checklist |
| `INSURER_UNDERWRITING_VIEW.md` | Underwriting guidelines and risk model |
| `PROVIDER_FAILURES.md` | Canonical failure scenarios (PACT-420, PACT-421) |
| `PACT_COMPLIANCE_CHECKLIST.md` | Institutional compliance checklist (8 criteria) |

### Demo packs (single source of truth)

**Canonical demo packs live only under `design_partner_bundle/demo/h5-golden/**`** (e.g. `success/auditor_pack_success.zip`, `policy_abort/auditor_pack_101.zip`). Generate them with `bash design_partner_bundle/setup_demo.sh` from repo root.

- **Do not** commit or copy packs into `apps/evidence-viewer/public` or `apps/evidence-viewer/dist`.
- **CI** must not depend on embedded demo zips in the viewer. Run `setup_demo.sh` or use packs from `demo/h5-golden/` when needed.

| Pack | Scenario | Description |
|------|----------|-------------|
| `auditor_pack_success.zip` | success/ | Successful transaction |
| `auditor_pack_101.zip` | policy_abort/ | Policy violation (PACT-101) |
| `auditor_pack_timeout.zip` | timeout/ | Settlement/timeout failure |
| `auditor_pack_*.zip` | tamper/, tier3/ | Tamper demo, tier3 SLA |

### H5 Golden Demo

Interactive demonstration suite in `demo/h5-golden/`:

| Scenario | Description |
|----------|-------------|
| `success/` | Successful transaction (Scenario A) |
| `policy_abort/` | Policy violation abort (Scenario B - PACT-101) |
| `timeout/` | Settlement/timeout failure (PACT-404) |
| `tamper/` | Tamper detection demonstration (Scenario C) |

Demo packs for success, policy_abort, and timeout include **Prophet** (`derived/prophet_snapshot_v1.json`). Prophet is constitutional and deterministic, derived from the same evidence; the verifier checks schema, version compatibility, and optional snapshot hash.

Each scenario includes:
- `run.sh` - Executable scenario script
- `README.md` - Customer-facing documentation
- `CUSTOMER_MESSAGE.txt` - Plain-English customer notification
- `INSURER_MESSAGE.txt` - Underwriting summary
- `auditor_pack_*.zip` - Generated evidence bundle

### Verifier

| File | Description |
|------|-------------|
| `verifier/pact-verifier-0.2.0.tgz` | Bundled verifier CLI (npm tarball) |

---

## Quick Start

### Prerequisites

- Node.js 18+ and npm
- jq (for JSON parsing)

**Recommended:** Use the verifier from the repo via `node packages/verifier/dist/bin/pact-verifier.js` (see "Verify Everything" below). Do **not** use global `pact-verifier` in docs or workflows—it may point to a different version. See [docs/WORKFLOW_CONVENTIONS.md](../docs/WORKFLOW_CONVENTIONS.md).

The bundle includes a pre-built verifier tarball (`verifier/pact-verifier-0.2.0.tgz`). The verification script will use it when run from this directory.

---

## Verify Everything

### From repo root (version-pinned)

Run from the **repository root**:

```bash
pnpm install
./design_partner_bundle/verify_all.sh
pnpm --filter @pact/evidence-viewer dev
```

`verify_all.sh` builds the verifier, verifies all packs in `demo/h5-golden/*/` (and any in `packs/` if present), runs **Boxer** recompute smoke checks when art/API packs exist (passport snapshot = trust signals; see [docs/BOXER.md](../docs/BOXER.md)), and exits non-zero on failure. Then start the viewer and open the URL Vite prints. The viewer does not load from `public/packs`; use the Demos tab **Copy path** and open packs from `design_partner_bundle/demo/h5-golden/`.

**Important:** Run viewer dev from the **same repo root** where you ran `verify_all.sh`. See [docs/WORKFLOW_CONVENTIONS.md](../docs/WORKFLOW_CONVENTIONS.md).

### From this directory

Run the verification script from this directory:

```bash
bash verify_all.sh
```

This will:
1. Install the verifier from the included tarball (if not globally installed)
2. Verify checksums for all auditor packs in `packs/`
3. Verify demo packs in `demo/h5-golden/*/`
4. Recompute derived artifacts and compare
5. Print PASS/FAIL for each pack

**Expected output:**

```
═══════════════════════════════════════════════════════════
  Pact Design Partner Bundle - Verification
═══════════════════════════════════════════════════════════

Verifying auditor packs...

  Verifying: auditor_pack_101.zip
    ✓ PASS: ok=true, checksums_ok=true, recompute_ok=true
  Verifying: auditor_pack_420.zip
    ✓ PASS: ok=true, checksums_ok=true, recompute_ok=true
  Verifying: auditor_pack_success.zip
    ✓ PASS: ok=true, checksums_ok=true, recompute_ok=true
  Verifying: auditor_pack_tier3.zip
    ✓ PASS: ok=true, checksums_ok=true, recompute_ok=true

Verifying demo packs...
  ...

═══════════════════════════════════════════════════════════
  ✅ All packs verified successfully!
═══════════════════════════════════════════════════════════
```

When run from a repo checkout, the script prefers the repo-built verifier so tier/Merkle support matches the packs. See [docs/gc/TIERED_VERIFICATION_NOTE.md](../docs/gc/TIERED_VERIFICATION_NOTE.md) for prevention vs evidence vs tier.

### Canonical packs (single source of truth)

- **Canonical source only:** `design_partner_bundle/demo/h5-golden/**` (e.g. `success/auditor_pack_success.zip`, `policy_abort/auditor_pack_101.zip`, `tamper/auditor_pack_semantic_tampered.zip`). Do not copy packs into `design_partner_bundle/packs` or `apps/evidence-viewer/public/packs`.
- **Viewer:** Does not ship or load from `public/packs`. In the Demos tab use **Copy path** for the canonical folder and open or drag-drop packs from there.
- **Regenerating packs:** Run `setup_demo.sh` or each scenario’s `run.sh` under `demo/h5-golden/`. Do not commit packs into viewer `public` or `dist`. CI must not depend on embedded demo zips.

### Precomputed snapshots (offline)

- **Location:** `design_partner_bundle/fixtures/snapshots/` — `passport_art_enterprise.json`, `passport_api_enterprise.json`, `passport_api_revoked.json`.
- **Derived, not evidence:** These are **Boxer** (Pact passport-snapshot component) outputs for trust signals and identity badges; Boxer does not verify the pack. See [docs/BOXER.md](../docs/BOXER.md).
- **Regenerate:** From repo root: `./design_partner_bundle/scripts/recompute_snapshots.sh` (uses `fixtures/anchors/` and repo `fixtures/anchors/`; no registry).

### Optional: Live identity issuance

For demos that **issue** anchors via the registry (not required for offline verification or viewer demo):

1. Copy `.env.registry.example` to `.env.registry` in repo root and set `REGISTRY_ISSUER_SECRET_KEY_B58` / `REGISTRY_ISSUER_PUBLIC_KEY_B58` (e.g. `pnpm -C packages/registry gen:keys`).
2. Start registry: `PORT=3099 pnpm -C packages/registry start` (or use `design_partner_bundle/scripts/live_identity_demo.sh` if provided).
3. Run issue scripts (e.g. `./scripts/issue_demo_platform_stripe.sh`), then Boxer recompute with the issued anchors file.

**Production anchors:** For real Stripe Connect or OIDC anchors, use the Anchor Onboarding app. See [docs/guides/RUN_PRODUCTION_FLOWS_LOCAL.md](../docs/guides/RUN_PRODUCTION_FLOWS_LOCAL.md).

Pack verification remains **offline**; the registry is only for issuance and optional revocation checks.

---

## What to Look At

Each auditor pack contains a `gc_view.json` with the following key fields:

### 1. Constitution Hash

```json
"constitution": {
  "version": "constitution/1.0",
  "hash": "a0ea6fe329251b8c92112fd7518976a031eb8db76433e8c99c77060fc76d7d9d",
  "rules_applied": ["DBL-1", "DBL-2", "DET-1", "EVD-1", "INT-1", "LVSH-1"]
}
```

**What this means:** The rules used to judge responsibility are immutable. Same inputs → same outputs.

### 2. Integrity

```json
"integrity": {
  "hash_chain": "VALID",
  "signatures_verified": { "verified": 3, "total": 3 },
  "final_hash_validation": "MATCH"
}
```

**What to check:**
- `hash_chain: VALID` → No transcript tampering
- `signatures_verified` → All parties signed their actions
- `final_hash_validation: MATCH` → Container hash verified

### 3. Outcome

```json
"executive_summary": {
  "status": "COMPLETED | ABORTED_POLICY | FAILED_PROVIDER_UNREACHABLE | ...",
  "money_moved": true | false,
  "final_outcome": "No action required | Refund required | Retry required"
}
```

**What this means:** The legal bottom line for this transaction.

### 4. Responsibility

```json
"responsibility": {
  "judgment": {
    "fault_domain": "NO_FAULT | BUYER_AT_FAULT | PROVIDER_AT_FAULT",
    "required_next_actor": "NONE | BUYER | PROVIDER",
    "required_action": "NONE | RETRY | REFUND | FIX_POLICY",
    "terminal": true,
    "confidence": 0.85
  }
}
```

**Key guarantees:**
- Exactly one fault domain
- Exactly one required next actor
- Exactly one required action
- Deterministic confidence score

---

## Manual Verification

To manually inspect a pack:

```bash
# Extract and view gc_view
unzip -p packs/auditor_pack_success.zip derived/gc_view.json | jq .

# View the transcript
unzip -p packs/auditor_pack_success.zip source/transcript.json | jq .

# View the manifest
unzip -p packs/auditor_pack_success.zip manifest.json | jq .
```

To verify with the CLI (from repo root; do **not** use global `pact-verifier`):

```bash
# From repo root, after: pnpm -C packages/verifier build
node packages/verifier/dist/bin/pact-verifier.js auditor-pack-verify --zip design_partner_bundle/packs/auditor_pack_success.zip
```

See [docs/WORKFLOW_CONVENTIONS.md](../docs/WORKFLOW_CONVENTIONS.md) for conventions.

---

## Tier (additive metadata)

- **Tier metadata** (T1/T2/T3) and **audit SLA** (e.g. "daily digest") are informational only; they affect audit cadence, not verification or admissibility. See [docs/gc/TIERED_VERIFICATION_NOTE.md](../docs/gc/TIERED_VERIFICATION_NOTE.md) and [docs/TIERED_VERIFICATION_SPEC.md](../docs/TIERED_VERIFICATION_SPEC.md).
- **Merkle digest** is a doc-only future spec (see [docs/MERKLE_DIGEST_v1.md](../docs/MERKLE_DIGEST_v1.md)); not implemented in v4.0.5-rc1.

## Questions?

See the included documentation files for detailed explanations of:
- Evidence rules (CONSTITUTION_v1.md)
- Legal approval workflow (GC_5_MINUTE_APPROVAL_CHECKLIST.md)
- Insurance underwriting (INSURER_UNDERWRITING_VIEW.md)
- Provider failure scenarios (PROVIDER_FAILURES.md)
- Compliance requirements (PACT_COMPLIANCE_CHECKLIST.md)
- Tier and verification (docs/gc/TIERED_VERIFICATION_NOTE.md)
- Interactive demo (demo/h5-golden/README.md)
