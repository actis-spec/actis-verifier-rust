# Autonomous API Procurement Pilot v0.4 – Fixtures

- **API-001-autonomous-procurement-success.json** – Success path: INTENT (api.procurement, request, budget_max, sla, min_reliability_gate, min_calibration_gate) → ASK (Provider A quote) → ASK (Provider B quote) → ACCEPT (select Provider B, economic terms). Deterministic keys from `scripts/generate-api-fixture.mjs`.

Regenerate:

```bash
node scripts/generate-api-fixture.mjs
```

Then build auditor pack (canonical demo location or a path of your choice):

```bash
pnpm -C packages/verifier build
mkdir -p design_partner_bundle/demo/h5-golden/api-pilot
node bin/pact-verifier.mjs auditor-pack --transcript fixtures/api/API-001-autonomous-procurement-success.json --out design_partner_bundle/demo/h5-golden/api-pilot/auditor_pack_api_success.zip
```

Open the pack from the Evidence Viewer Demos tab (Copy path → open or drag-drop from that folder). Do not copy packs into `apps/evidence-viewer/public/packs`.
