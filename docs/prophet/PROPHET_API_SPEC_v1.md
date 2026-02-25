# Prophet API Spec v1

**Bundle-scoped** Prophet HTTP API for Pact One. Prophet is derived strictly from Evidence Bundles / Auditor Packs using the same verifier logic as Pact One; there is **no** transcript ingestion from `.pact/transcripts` or synthetic transcript generation.

---

## Scope

- **Bundle-scoped only:** Endpoints accept an auditor pack (ZIP) and return Prophet snapshot + summary for that pack. Same pack ⇒ same snapshot (deterministic).
- **No agent-scoped aggregation:** There is **no** canonical `GET /v1/prophet/:agent_id` without a defined evidence store. Agent-scoped aggregation endpoints are not part of this spec.

---

## Base URL and health

- **GET /healthz** — Service health (e.g. `{ "status": "ok", "service": "prophet-api" }`).
- **GET /v1/prophet/health** — Prophet API health (e.g. `{ "status": "ok" }`).

**Default base URL:** `http://localhost:4004` (when running the service locally).

---

## Quickstart (CLI)

Use **plain curl** for multipart upload. If your deployment requires an API key, set it in a header (e.g. `Authorization: Bearer YOUR_API_KEY` or `X-Api-Key: YOUR_API_KEY`). Replace `BASE` with your base URL (default `http://localhost:4004`).

**Sample pack:** After running `setup_demo.sh`, a sample pack is at `design_partner_bundle/packs/auditor_pack_success.zip`. From the repo root:

```bash
PACK="design_partner_bundle/packs/auditor_pack_success.zip"
BASE="http://localhost:4004"
```

**CLI helper (from repo root):**

```bash
pnpm prophet:from-pack --zip design_partner_bundle/packs/auditor_pack_success.zip --api-key "$PROPHET_API_KEY"
```

Prints `snapshot_quality`, `hash_match`, `recomputed_hash`, metering (when present), and top context. Exit codes: **0** hash_match true, **2** hash_match false, **1** request error, **3** quota_exceeded (429), **4** feature_not_enabled (403).

### 1) from-auditor-pack

Upload a pack and get Prophet snapshot + summary and verification signals.

**With API key header (optional):**

```bash
curl -s -X POST "$BASE/v1/prophet/from-auditor-pack" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -F "pack=@$PACK" \
  -o response.json
```

**Without auth (local):**

```bash
curl -s -X POST "$BASE/v1/prophet/from-auditor-pack" \
  -F "pack=@$PACK" \
  -o response.json
```

**Extract fields (with jq):**

```bash
# snapshot quality
jq -r '.prophet_summary.snapshot_quality' response.json

# recomputed hash
jq -r '.prophet_snapshot_recomputed_hash' response.json

# hash match (true/false)
jq -r '.prophet_snapshot_hash_match' response.json
```

**Extract fields (no jq):** Use your shell or another tool. Example (POSIX) for a single value:

```bash
# snapshot_quality (requires grep/sed or similar)
grep -o '"snapshot_quality":"[^"]*"' response.json
```

### 2) verify-and-extract

Verify the pack and read the verifier summary (and optional Prophet snapshot + hash comparison).

```bash
curl -s -X POST "$BASE/v1/prophet/verify-and-extract" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -F "pack=@$PACK" \
  -o verify.json
```

**With jq — verifier summary:**

```bash
jq '.verifier_summary' verify.json
```

**No jq — print raw JSON:**

```bash
cat verify.json
```

---

## Bundle-scoped endpoints

### POST /v1/prophet/from-auditor-pack

**Purpose:** Verify an auditor pack (ZIP), recompute Prophet snapshot from pack contents, and return the snapshot plus a compact GC/Underwriter summary.

**Request:**

- **Content-Type:** `multipart/form-data`
- **Body:** Single file field **`pack`** (ZIP). The zip is written to a temp location (or processed in memory), verified offline with `@pact/verifier`, and Prophet is recomputed using the same codepath the verifier uses for `derived/prophet_snapshot_v1.json`.

**Success (200):**

```json
{
  "schema": "pact.prophet_response.v1",
  "prophet_snapshot_recomputed_hash": "<64 hex or sha256:<hex>>",
  "prophet_snapshot_hash_match": true,
  "verifier_summary": {
    "ok": true,
    "checksums_ok": true,
    "recompute_ok": true,
    "constitution_ok": true,
    "prophet_present": true,
    "prophet_schema_ok": true,
    "prophet_hash_ok": true,
    "prophet_spotcheck_ok": true
  },
  "pack": {
    "manifest_hash": null,
    "pack_hash": "<sha256 hex of zip bytes>",
    "filename": "<original filename>"
  },
  "prophet_snapshot": { ... },
  "prophet_summary": {
    "schema": "pact.prophet_summary.v1",
    "snapshot_quality": "HIGH" | "MEDIUM" | "LOW",
    "top_contexts": [ ... ],
    "quality_gate": { "passed": [ ... ], "failed": [ ... ] },
    "warnings": [ "TAMPER_NOT_OK" | "DRIFT_PRESENT" | "LOW_QUALITY" ],
    "explanation": "<deterministic 2-paragraph text>"
  }
}
```

- **prophet_snapshot_recomputed_hash** — SHA-256 (64 hex) of the canonical recomputed snapshot from `verifyAuditorPackFromBytesWithProphet`. Always present when verification runs.
- **prophet_snapshot_hash_match** — `true` when the pack’s stored `manifest.prophet_snapshot_hash` equals the recomputed hash; `false` when the pack has no stored hash or the hashes differ.
- **verifier_summary** — Compact subset of verifier result (no `mismatches` or long lines). Always present when verification runs.
- **prophet_snapshot** — Contents of the recomputed `prophet_snapshot_v1` (schema_version `prophet_snapshot_v1`). Hash verification is applied where applicable.
- **prophet_summary** — Compact summary for GC/Underwriter: quality, top contexts, quality_gate, warnings, and a deterministic explanation.
- **metering** (optional) — Present when request used an API key and metering is enabled: `{ "used": number, "limit": number, "period_end": "ISO date" }`. Use for “runs remaining” in the UI.

**Quota exceeded (429):** When the org’s Prophet run quota for the period is exceeded, the API returns:

```json
{
  "error": "quota_exceeded",
  "limit": 10,
  "used": 10,
  "period_start": "2025-02-01T00:00:00.000Z",
  "period_end": "2025-02-28T23:59:59.999Z",
  "upgrade_url": "https://pactprotocol.com/pricing",
  "message": "Prophet run quota exceeded for this period. Upgrade for more runs."
}
```

**Feature not enabled (403):** When the plan does not allow the action (e.g. feature gate):

```json
{
  "error": "feature_not_enabled",
  "limit": 0,
  "used": 0,
  "period_start": "...",
  "period_end": "...",
  "upgrade_url": "https://pactprotocol.com/pricing",
  "message": "This feature is not included in your plan. Upgrade to Builder."
}
```

**Verification failed (422):** Body includes `error`, `pack`, and `verifier_report` (e.g. `checksums_ok`, `recompute_ok`, `mismatches`).

**Bad request (400):** Missing or invalid multipart (e.g. wrong field name, not a zip).

---

### POST /v1/prophet/verify-and-extract

**Purpose:** For insurers/auditors: “What does Pact say about this pack?” Same upload as `from-auditor-pack`, but the response is focused on verifier result and snapshot hash comparison.

**Request:** Same as `POST /v1/prophet/from-auditor-pack` (multipart, field `pack`).

**Success (200):**

```json
{
  "schema": "pact.prophet_verify_extract.v1",
  "pack": { "filename": "...", "pack_hash": "..." },
  "verifier_summary": {
    "ok": true,
    "checksums_ok": true,
    "recompute_ok": true,
    "constitution_ok": true,
    "prophet_present": true,
    "prophet_schema_ok": true,
    "prophet_hash_ok": true,
    "prophet_spotcheck_ok": true,
    "mismatches": []
  },
  "prophet_snapshot": { ... },
  "prophet_snapshot_recomputed_hash": "<sha256 hex>",
  "prophet_snapshot_hash_match": true
}
```

When the pack does not contain a Prophet snapshot or verification does not reach the bundle, `prophet_snapshot` and related fields may be omitted.

---

## Implementation notes

- **Verifier in process:** The service calls `@pact/verifier` functions directly (e.g. `verifyAuditorPackFromBytesWithProphet`). It does **not** shell out to the Node CLI.
- **Temp files:** Uploaded zip may be written to a temp dir (e.g. `services/prophet-api/tmp` or OS temp). Temp files are deleted after the request (try/finally).
- **Summary:** `snapshot_quality` / `context_quality` use frozen thresholds; `top_contexts` are derived from `prophet_snapshot.contexts` with deterministic sorting; `warnings` include `TAMPER_NOT_OK` (verifier integrity ≠ OK), `DRIFT_PRESENT` (drift flags in contexts), `LOW_QUALITY` (snapshot_quality LOW).

---

## No canonical GET /v1/prophet/:agent_id

There is **no** canonical **GET /v1/prophet/:agent_id** endpoint without a defined evidence store. Prophet in this API is **bundle-scoped only**: you supply a pack and receive the Prophet snapshot and summary for that pack. Agent-scoped aggregation (e.g. “all evidence for agent X”) is not defined in this spec.
