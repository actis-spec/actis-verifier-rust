# Pact Evidence Viewer

Read-only evidence viewer for Auditor Packs (ZIP archives).

## Features

- **Upload or drag-and-drop** Auditor Pack ZIP files
- **Parse ZIP files client-side** (no backend required)
- **Display all panels** from the Evidence Viewer specification:
  1. Case Header (with Transcript ID)
  2. Outcome Panel
  3. Integrity Panel
  4. Responsibility Panel
  5. Insurance Panel
  6. Evidence Files Panel
  7. Verify Locally CTA
  8. **Passport Panel** — Buyer/provider tiers and scores from insurer summary; warnings for non-standard constitution, low confidence, or recent failures
  9. **Prophet Score panel** — Per-context outcome probabilities, confidence, sample size, and drift when the pack includes `derived/prophet_snapshot_v1.json` (see [docs/PROPHET_OVERVIEW.md](../../docs/PROPHET_OVERVIEW.md))
- **Copy Transcript ID** — One-click copy to clipboard; truncated display with full ID on hover
- **Export GC View as Legal PDF** — Multi-page, institutional-style PDF for legal and compliance teams (Executive Summary, Responsibility & Outcome, Integrity & Verification, Insurer View)
- **Export Insurer Summary PDF** — Underwriting-grade PDF for insurers and risk teams; NOT INSURABLE / NON-STANDARD RULES banners when applicable
- **Generate Claims Intake Package** — Single ZIP for claims systems: README, verify command, underwriting summary PDF, GC summary PDF, auditor pack, metadata JSON
- **Demos tab** — Copy canonical demo packs with `pnpm evidence-viewer:demo-packs` from repo root, then click **Load demo** on each card (Success, Policy Abort, Timeout, Tamper)
- **Download** raw artifacts from the pack
- **Institutional, document-viewer aesthetic**

## Development

**Run from the same repo root** where you built and verified. Running from a different clone can cause port conflicts and wrong-repo confusion. See [docs/WORKFLOW_CONVENTIONS.md](../../docs/WORKFLOW_CONVENTIONS.md).

From **repo root**, use this exact set (version-pinned):

```bash
pnpm install
pnpm -C packages/verifier build

./design_partner_bundle/verify_all.sh

node packages/verifier/dist/bin/pact-verifier.js auditor-pack-verify --zip design_partner_bundle/demo/h5-golden/policy_abort/auditor_pack_101.zip
node packages/verifier/dist/bin/pact-verifier.js auditor-pack-verify --zip design_partner_bundle/demo/h5-golden/timeout/auditor_pack_timeout.zip
node packages/verifier/dist/bin/pact-verifier.js auditor-pack-verify --zip design_partner_bundle/demo/h5-golden/tamper/auditor_pack_semantic_tampered.zip

pnpm --filter @pact/evidence-viewer build
pnpm --filter @pact/evidence-viewer dev
```

Open the URL Vite prints (e.g. http://localhost:5173) in your browser.

**Optional: Send pack to Prophet API** — In the viewer toolbar (when a pack is loaded), a button **Send this pack to Prophet API** appears next to Export. Click it to open a modal: set base URL (default `http://localhost:4004`), optional API key (x-api-key), and optionally remember (saved to `pact_prophet_base_url` / `pact_prophet_api_key` in localStorage). On success the modal shows `prophet_summary` (snapshot_quality, context_quality, quality_gate, top_contexts, warnings, explanation), prophet_snapshot_recomputed_hash, prophet_snapshot_hash_match, and a compact Verifier OK/FAIL line. The viewer remains offline-first; this feature is optional and uses the raw zip bytes already in memory.

**Minimal manual test checklist (Send to Prophet API):**
1. Start prophet-api on port 4004 (e.g. `pnpm --filter @pact/prophet-api dev`).
2. Start Evidence Viewer (e.g. `pnpm --filter @pact/evidence-viewer dev`).
3. Load `auditor_pack_success.zip` in the viewer (e.g. from `design_partner_bundle/packs/` after running `setup_demo.sh`, or use Demos tab).
4. Click **Send this pack to Prophet API** in the toolbar.
5. Enter base URL (e.g. http://localhost:4004) and optional API key, then **Send**.
6. Confirm the result panel shows snapshot_quality, prophet_snapshot_hash_match, and Verifier OK (or expected error if API is unreachable).

**Run Prophet (Evidence tab):**
1. Load a pack (e.g. from Demos or upload).
2. Open the **Evidence** tab.
3. At the top, click **Run Prophet** (and confirm the description: "Runs verifier-backed Prophet on this pack and shows underwriter summary").
4. If base URL/API key are not saved: the Send-to-Prophet modal opens; enter URL and optional key, check Remember, click **Send**; the modal closes and the inline result panel appears in the Evidence tab.
5. If settings are already saved: the inline result panel appears directly (snapshot_quality, hash match, quality_gate, top_contexts, etc.).
6. Click **Re-run** to run again; click **Clear** to hide the panel.

**Optional: Anchor onboarding link** — In the Passport modal (Identity section), when no snapshot is loaded or the party has no anchors, a short note explains that identity attestation is set up during onboarding (not after a transaction) and links to Anchor onboarding. Set `VITE_ANCHOR_ONBOARDING_URL` (e.g. in `.env`) to that URL; if unset, the link is hidden. Copy `apps/evidence-viewer/.env.example` to `.env` and fill in the onboarding URL.

Minimal (viewer only, after verifier is built):

```bash
pnpm install
pnpm -C packages/verifier build
pnpm --filter @pact/evidence-viewer build
pnpm --filter @pact/evidence-viewer dev
```

## Demo Packs

The viewer does **not** ship embedded demo zips. To load demos:

1. **Recommended:** From repo root run `pnpm evidence-viewer:demo-packs` to copy canonical packs into the viewer, then start the viewer (`pnpm evidence-viewer:dev`) and use the **Demos** tab to click **Load demo** on each card (Success, Policy Abort, Timeout, Tamper).
2. **Alternative:** Canonical source is **`design_partner_bundle/demo/h5-golden/`**. Run `bash design_partner_bundle/setup_demo.sh` from repo root, then in the Demos tab use **Copy path** or drag-drop packs from that folder. Do not copy packs into `public/packs` or commit them there.

Packs with Prophet include a **Prophet Score** panel; see [docs/PROPHET_OVERVIEW.md](../../docs/PROPHET_OVERVIEW.md).

## Usage

1. Open a pack from the canonical folder or drag-and-drop an Auditor Pack ZIP file
2. The viewer parses and displays all panels, including the Passport Panel when insurer summary is present
3. **Copy Transcript ID** — Click the copy button next to the Transcript ID in the Case Header
4. **Export PDFs** — Use "Export GC View (PDF)" or "Export Insurer Summary (PDF)" for legal/underwriting summaries
5. **Claims Intake Package** — Use "Generate Claims Intake Package" to create a ZIP for claims submission
6. Use "Download" to extract individual files; use "Copy Verify Command" to verify the pack locally

## What NOT to change (viewer-only)

This app is **presentation only**. It reads packs and verifier output as-is and may normalize **display** (e.g. labels, tooltips, verdict summary). UI and PDFs display **"INDETERMINATE"** only—never "INDETERMINATE_TAMPER"—so auditors do not see "tamper" as an accusation. Do **not** change:

- **Verifier output** — Do not change what the pact-verifier CLI or packages produce.
- **Pack structure** — Do not change the auditor pack ZIP layout or required artifacts.
- **DBL semantics** — Do not change Default Blame Logic or judgment semantics; only how they are displayed.
- **Claims intake logic** — Do not change coverage, underwriting, or claims rules; only how they are presented (PDFs, metadata, README).

All changes in this app are **viewer-only**.

## Architecture

- **Vite + React + TypeScript**: Modern frontend stack
- **jszip**: Client-side ZIP parsing (loaded on demand when you upload a pack or download a file)
- **jspdf**: PDF generation (loaded on demand when you export a PDF or generate the claims package)
- **Lazy-loaded heavy libs**: jsPDF and JSZip are loaded only when needed (first export, first pack load, or first file download). This keeps the initial bundle smaller and improves first-load performance.
- **No backend**: Fully client-side, no data leaves your browser
- **Read-only**: No editing, no auth, no data storage

## Production deployment

The Evidence Viewer is a static SPA. Build and deploy the `dist/` output:

```bash
pnpm --filter @pact/evidence-viewer build
# Deploy dist/ to your host (Vercel, Netlify, S3, etc.)
```

**Environment variables (build-time):**

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_ANCHOR_ONBOARDING_URL` | (none) | URL of the Anchor Onboarding app. If unset, the "Manage anchors" link is hidden. |
| `VITE_BASE_PATH` | `/` | Base path for subpath deployment (e.g. `/evidence-viewer/`). |

**Subpath deployment:** Set `VITE_BASE_PATH=/your-path/` before building. Demo packs and asset paths will use this base.

**Universal:** The viewer works with any valid Auditor Pack ZIP. No backend required; all processing is client-side. Gracefully handles missing or malformed data.

---

## Acceptance Criteria

✅ Upload `auditor_pack_success.zip`  
✅ See status: COMPLETED  
✅ See integrity: VALID  
✅ See constitution hash displayed  
✅ Demos tab shows canonical path and Generate demos; drag-drop works with packs from design_partner_bundle/demo/h5-golden/  
✅ Semantic warning pack shows warnings; real tamper shows TAMPERED  
✅ Download raw artifacts  
✅ Copy verification command  
✅ Copy Transcript ID to clipboard  
✅ Export GC View as Legal PDF  
✅ Export Insurer Summary PDF (with NOT INSURABLE / NON-STANDARD banners when applicable)  
✅ **PDF export sanity:** Both GC and Insurer PDFs show **Integrity (pack verification): VALID** for success/101/420 packs; any mismatch warnings appear under **"Warnings & Exceptions"** (as "Warnings: …"), never as "Integrity Verdict"  
✅ Generate Claims Intake Package (ZIP)  
✅ Passport Panel shows buyer/provider tiers and scores; warnings for non-standard / low confidence / recent failures
