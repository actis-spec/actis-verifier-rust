# Partner Onboarding: Prophet

Onboarding guide for partners evaluating Prophet (actuarial layer from Pact evidence). What Prophet is, how to run the demo, what to send us, and what we return.

---

## What Prophet is

**Prophet** is an **actuarial layer** derived from Pact evidence. It turns signed Pact transcripts into deterministic, per-context outcome distributions (e.g. SUCCESS, POLICY_ABORT, TIMEOUT, DISPUTE) for underwriting, pricing, and risk reporting. Computations use frozen priors and hierarchical backoff defined in Constitution Appendix P; they are offline, replayable, and verifiable. Prophet does not replace GC View or DBL—it adds actuarial summaries on top of the same evidence. See [PROPHET_OVERVIEW.md](./PROPHET_OVERVIEW.md) and [CONSTITUTION_APPENDIX_P_PROPHET.md](./CONSTITUTION_APPENDIX_P_PROPHET.md) for full detail.

---

## 60-second quickstart

From the repo root, use either flow below.

**Flow 1 – Demos tab (copy packs into viewer, then load in-browser):**

1. Copy the canonical demo packs into the Evidence Viewer:  
   `pnpm evidence-viewer:demo-packs`
2. Start the Evidence Viewer:  
   `pnpm evidence-viewer:dev`
3. Open the URL (e.g. http://localhost:5173), go to the **Demos** tab, and click **Load demo** on each card (Success, Policy abort, Timeout, Tamper).
4. Use **Recent Packs** to switch between loaded packs. In the **Prophet Score** panel you’ll see per-context outcome probabilities, backoff level, sample size, and any drift flags.

**Flow 2 – prophet_demo.sh + drag-drop:**

1. Run the Prophet demo (builds verifier if needed, generates 3 packs, verifies one):  
   `./bin/prophet_demo.sh`
2. Note the output: the script prints where the pack zips were written and the Evidence Viewer command.
3. Start the Evidence Viewer:  
   `pnpm evidence-viewer:dev`
4. Open the URL Vite prints (e.g. http://localhost:5173), then **drag-drop any of the three pack zips** into the viewer.
5. Use **Recent Packs** to load another zip and compare. In the **Prophet Score** panel you’ll see per-context outcome probabilities, backoff level, sample size, and any drift flags.

That’s it. No backend, no network; everything runs locally. Each pack is a standard single-transcript auditor pack (no custom “merged” format).

---

## What to send us for an evaluation

To get a Prophet-enabled evaluation of your flows, send one of the following:

- **Transcript packs (preferred)**  
  Auditor packs (ZIP) or at least **signed Pact v4 transcript JSON** for each transaction you want evaluated. One file per transaction is enough; we can run the verifier and add Prophet ourselves.

- **Logs to convert**  
  If you don’t have Pact transcripts yet, send **structured logs** (or a sample) that capture: parties, round sequence, signatures (or signature references), outcome, and any failure codes. We’ll work with you to map these into Pact transcript shape so they can be verified and run through Prophet.

Include a short note on what you want evaluated (e.g. “underwriting view for these 10 deals” or “Prophet snapshot for this agent over the last 30 days”).

---

## What we send back

After we run your evidence through the verifier and Prophet pipeline, we return:

- **Auditor pack(s)**  
  One ZIP per transcript (standard single-transcript auditor pack), including:
  - `input/transcript.json`
  - `derived/gc_view.json`, `derived/judgment.json`, `derived/insurer_summary.json`
  - `derived/prophet_snapshot_v1.json` (Prophet snapshot)
  - `manifest.json`, `checksums.sha256`, constitution

- **Verifier report**  
  Output of `pact-verifier auditor-pack-verify` (e.g. `ok`, integrity, constitution hash, Prophet checks).

- **GC / insurer summaries**  
  Human-readable GC view and insurer (underwriting) summary; you can also open the pack in the Evidence Viewer to explore these and the Prophet panel.

You can re-verify everything locally with the same verifier CLI and constitution.

---

## Partner update (email snippet)

**Copy-paste for partner email (no hype):**

Prophet is now available as part of the Pact evidence stack. It turns signed Pact transcripts into deterministic, per-context actuarial outcome distributions (e.g. success vs policy-abort vs timeout rates) using frozen priors and hierarchical backoff defined in the Constitution. Evaluations are offline and replayable. If you send us your transcript packs (or logs we can map to transcripts), we’ll return auditor packs with Prophet snapshots, verifier reports, and GC/insurer summaries. For a quick local demo, run `pnpm evidence-viewer:demo-packs` from the repo root, then start the Evidence Viewer, open the Demos tab, and click Load demo for each pack (or run `./bin/prophet_demo.sh` and drag-drop zips); use Recent Packs to compare. Full onboarding: [PARTNER_ONBOARDING_PROPHET.md](./PARTNER_ONBOARDING_PROPHET.md).

---

**See also:** [PROPHET_OVERVIEW.md](./PROPHET_OVERVIEW.md) · [CONSTITUTION_APPENDIX_P_PROPHET.md](./CONSTITUTION_APPENDIX_P_PROPHET.md) · [DOCUMENTATION_INDEX.md](./DOCUMENTATION_INDEX.md)
