# Prophet — Pact Intelligence (Actuarial Layer)

Overview of Prophet as part of Pact’s Intelligence layer: derived actuarial outcome distributions from evidence.

---

## What is Prophet?

**Prophet** (Pact Intelligence layer) turns Pact transcripts into **actuarial outcome distributions**—answers like “how often does this agent succeed vs. policy-abort vs. timeout?”—for underwriting, pricing, and risk reporting. In plain terms: you get **per-agent, per-context** outcome probabilities (e.g. SUCCESS, POLICY_ABORT, TIMEOUT, DISPUTE) derived from the same signed evidence as the rest of the pack.

- **Deterministic and replayable:** Same transcript + constitution → same snapshot; no runtime config, randomness, or network in core paths.
- **Offline-verifiable:** Auditor packs can include a Prophet snapshot (`derived/prophet_snapshot_v1.json`); the verifier validates schema, constitution/spec version compatibility, and optional snapshot hash.
- **Constitutional:** All dimensions, outcome taxonomy, and constants are **frozen** in [Constitution Appendix P](./CONSTITUTION_APPENDIX_P_PROPHET.md) (Prophet actuarial specification); changes require an appendix version bump.
- **Designed for insurers, enterprises, and regulators** as a derived risk layer on top of signed evidence (transcript + judgment + optional outcome events).
- **Included inside evidence bundles:** Pack generator can add Prophet with `--include-prophet`; manifest may store `prophet_snapshot_hash` for integrity checks.
- **Surfaced in Evidence Viewer:** Prophet results (per-context probabilities, backoff level, sample size) are displayed in the **Prophet Score** panel when a pack contains a Prophet snapshot.
- Prophet is **derived from the same evidence** as GC View and DBL; it does not replace them but adds actuarial summaries for risk and compliance workflows.

---

## Try Prophet in 60 seconds

**Option A – Demos tab (recommended):**

1. From repo root, copy the canonical demo packs into the Evidence Viewer:  
   `pnpm evidence-viewer:demo-packs`
2. Start the Evidence Viewer:  
   `pnpm evidence-viewer:dev`
3. Open the URL (e.g. http://localhost:5173), switch to the **Demos** tab, and click **Load demo** on each card (Success, Policy abort, Timeout, Tamper). Use **Recent Packs** to switch. In the **Prophet Score** panel you’ll see outcome probabilities per context, confidence, sample size, and any drift flags.

**Option B – CLI script + drag-drop:**

From repo root, run `./bin/prophet_demo.sh`. It builds the verifier if needed and generates three auditor packs with Prophet (success, policy_abort, timeout). The script prints where the packs were written. Start the Evidence Viewer with `pnpm evidence-viewer:dev`, then drag any of the three zips into the viewer. Use **Recent Packs** to switch. In the Prophet Score panel you’ll see outcome probabilities per context, confidence, sample size, backoff level, and any drift flags.

---

## Where Prophet Hooks In

Use this guidance when adding or changing Prophet integration:

- **Best place for Prophet:** `packages/prophet` as a first-class core package (like verifier, escrow, etc.).
- **Data source:** Transcript store + outcome events + DBL output (whatever is in auditor/claims packs now).
- **Artifact output:** Include `prophet_snapshot_v1.json` inside packs alongside Boxer snapshot / claims artifacts.
- **Viewer:** Follow existing Boxer loading and presentation patterns for Prophet in the Evidence Viewer.
- **Verifier:** Add offline verification for Prophet as a first-class check (schema, version compatibility, snapshot hash, optional spot-check).

---

## Manual smoke (build + one pack)

If you prefer to run steps yourself (aligned with [WORKFLOW_CONVENTIONS.md](./WORKFLOW_CONVENTIONS.md)):

1. **Build verifier**  
   `pnpm verifier:build`

2. **Generate a demo pack with Prophet** (single fixture):  
   `node packages/verifier/dist/bin/pact-verifier.js auditor-pack --transcript fixtures/success/SUCCESS-001-simple.json --out auditor_pack_success.zip --include-prophet`

3. **Verify the pack**  
   `node packages/verifier/dist/bin/pact-verifier.js auditor-pack-verify --zip auditor_pack_success.zip`

Load the zip in the Evidence Viewer (upload or Demos tab); the Prophet Score panel shows the snapshot when present. The same flow is used by `design_partner_bundle/demo/h5-golden/success/run.sh`, which builds the pack with `--include-prophet` and then runs verify.

---

## Partner update (1 paragraph)

**Copy-paste for partners:**

Prophet is now part of the Pact evidence stack. It turns signed Pact transcripts into deterministic, per-context actuarial outcome distributions (e.g. success vs policy-abort vs timeout rates) using frozen priors and hierarchical backoff defined in the Constitution (Appendix P). Computations are offline, replayable, and verifiable; auditor packs can include a Prophet snapshot and optional hash, and the Evidence Viewer surfaces these results in the Prophet Score panel when present. The feature is aimed at insurers, enterprises, and regulators who need risk and outcome summaries derived from the same evidence as the rest of the bundle, without extra configuration or network calls.
