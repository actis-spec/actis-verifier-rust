# Prophet Demo Flow (Investor-Ready)

One-command demo path: generate pack → run prophet-api → view in Evidence Viewer → see verified hash match.

---

## Narrative (3 sentences)

**What’s happening:** Prophet recomputes a deterministic “derived intelligence” snapshot from an auditor pack (transcript, judgment, outcome events) using the same verifier logic as Pact One. The API returns snapshot quality, context quality, and a **hash match** that confirms the recomputed snapshot matches any Prophet artifact already embedded in the pack. **Why it matters:** For GC and insurers, this gives an underwriting-grade, verifier-backed view: same pack always yields the same Prophet result, and the hash match signals that the pack’s embedded Prophet (if present) is consistent with a fresh recompute—critical for trust and auditability.

---

## Step-by-step

1. **Generate the pack (and copy to `packs/`)**
   - From repo root: `bash design_partner_bundle/setup_demo.sh`
   - This produces (among others) `design_partner_bundle/packs/auditor_pack_success.zip`.

2. **Start prophet-api**
   - From repo root: `pnpm --filter @pact/prophet-api dev`
   - Service listens on `http://localhost:4004` by default.

3. **POST the pack to Prophet API**
   - Use the curl command printed by `pnpm demo:prophet` (or see below).
   - Example (no API key):
     ```bash
     curl -s -X POST "http://localhost:4004/v1/prophet/from-auditor-pack" \
       -F "pack=@design_partner_bundle/packs/auditor_pack_success.zip" \
       -o response.json
     ```
   - With API key (if your deployment requires it):
     ```bash
     curl -s -X POST "http://localhost:4004/v1/prophet/from-auditor-pack" \
       -H "x-api-key: YOUR_API_KEY" \
       -F "pack=@design_partner_bundle/packs/auditor_pack_success.zip" \
       -o response.json
     ```

4. **View in Evidence Viewer**
   - Start viewer: `pnpm evidence-viewer:dev`
   - Open the URL Vite prints (e.g. http://localhost:5173).
   - Load the same pack: **Demos** tab → open or drag-drop `design_partner_bundle/packs/auditor_pack_success.zip` (or use **Send this pack to Prophet API** in the toolbar with base URL `http://localhost:4004`).
   - In the **Evidence** tab, click **Run Prophet (Verifier-backed)**; if base URL is already saved, the inline result panel appears immediately.

5. **Confirm verified hash match**
   - In the result panel (toolbar modal or Evidence tab inline), you should see:
     - **Prophet snapshot matches embedded pack (verified)** (green)
     - `prophet_snapshot_recomputed_hash` (with Copy)
     - `snapshot_quality`, `context_quality`, `quality_gate`, and optional `top_contexts`.

---

## One command

From repo root:

```bash
pnpm demo:prophet
```

This runs `design_partner_bundle/setup_demo.sh`, then prints the path to `auditor_pack_success.zip` and the curl command (with placeholders for API key). You still need to start prophet-api and the Evidence Viewer separately.
