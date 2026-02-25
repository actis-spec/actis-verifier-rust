# Monetization Spec v1 (Hybrid tiers)

**Scope:** Prophet API metering, billing entitlements, and Evidence Viewer gating. This spec does **not** change core Pact evidence semantics, verifier determinism, or evidence bundle formats (except adding fields in API responses).

---

## Billable surfaces

| Surface | Description | Metered / gated |
|--------|-------------|------------------|
| **Prophet runs** | `POST /v1/prophet/from-auditor-pack`, `POST /v1/prophet/verify-and-extract` | Metered by `prophet_runs_per_period`; **billed per request** (each API call consumes one unit of quota). Not per unique pack — re-running the same pack in separate requests counts as multiple runs. Idempotency key is per-request (e.g. `x-request-id` or a generated UUID), never pack hash. |
| **Export PDF** | GC View PDF, Insurer Summary PDF (Evidence Viewer) | Gated by `export_pdf` entitlement (no usage counter in v1) |
| **Aggregation** | Future agent-scoped aggregation endpoints | Gated by `aggregation` entitlement |

---

## Entitlements schema

Plans expose a **features_json** object (and flattened fields in the API response):

```json
{
  "prophet_runs_per_period": 10,
  "export_pdf": false,
  "aggregation": false
}
```

**GET /v1/entitlements/:org_id** (billing service) returns:

```json
{
  "plan_id": "free",
  "plan_name": "Free",
  "billing_period": "month",
  "currency": "usd",
  "limit": 10,
  "prophet_runs_per_period": 10,
  "export_pdf": false,
  "aggregation": false,
  "upgrade_url": "https://pactprotocol.com/pricing"
}
```

- **limit** — Same as `prophet_runs_per_period` for Prophet endpoints (used by metering).
- **upgrade_url** — Shown in UI when quota is exceeded or feature is not enabled.

---

## Endpoint mapping (metering)

When **INTERNAL_SERVICE_TOKEN** is set in the metering service, callers (e.g. prophet-api) must send the same value in the **X-Internal-Token** header on `POST /v1/usage/check-and-record`; otherwise the request is rejected with 401.

| Endpoint (metering) | Billing / metering behavior |
|---------------------|----------------------------|
| `prophet.from_pack` | Counted against `prophet_runs_per_period` (single org-wide counter). One usage event per API call; idempotency key is request-scoped (client `x-request-id` or server-generated UUID), so each call consumes quota. |
| `prophet.verify_extract` | Same counter as `prophet.from_pack`. |
| `prophet.export_pdf` | Feature gate only: if `export_pdf` is false → `allowed: false`, `reason: "feature"`. No quota decrement in v1. |

Metering **check-and-record** response shape:

```json
{
  "allowed": true,
  "limit": 10,
  "used": 3,
  "period_start": "2025-02-01T00:00:00.000Z",
  "period_end": "2025-02-28T23:59:59.999Z",
  "reason": "quota"
}
```

- **reason** (optional): `"quota"` | `"feature"` | omitted when allowed.

---

## Hybrid tiers (v1 seed)

| Tier | prophet_runs_per_period | export_pdf | aggregation |
|------|-------------------------|------------|-------------|
| **free** | 10 | false | false |
| **builder** | 500 | true | false |
| **scale** | 5000 | true | true |

Existing plan fields (e.g. `included_queries_per_month`, `billing_period`, `currency`) remain; `prophet_runs_per_period` is the limit used for Prophet run metering.

---

## Prophet API enforcement

- When **x-api-key** is present, prophet-api resolves **org_id** via billing **POST /v1/verify-key**, then calls metering **POST /v1/usage/check-and-record** with endpoint `prophet.from_pack` or `prophet.verify_extract`.
- If metering returns **allowed: false**:
  - **reason "quota"** → HTTP **429** with body `error: "quota_exceeded"`, `limit`, `used`, `period_start`, `period_end`, `upgrade_url`.
  - **reason "feature"** → HTTP **403** with body `error: "feature_not_enabled"`, `upgrade_url`.
- On success, response may include **metering**: `{ "used", "limit", "period_end" }` for “runs remaining” in the Evidence Viewer.

---

## Evidence Viewer behavior

- **Runs remaining:** Shown in toolbar when API key is present and a Prophet run has returned metering (e.g. “Prophet runs: 3/10”).
- **Run Prophet / Send:** Disabled when quota is exhausted; tooltip “Quota exceeded. Upgrade to Builder.”; clicking can open upgrade modal with **upgrade_url**.
- **Export PDF:** Disabled when **export_pdf** is false; tooltip “PDF export requires Builder plan.”
- **Errors:** 429 and 403 from Prophet API show an inline upgrade card with “Upgrade” button opening **upgrade_url**.

---

## Production

In production, **METERING_FAIL_OPEN** must be **false** (the default). Do not set `METERING_FAIL_OPEN=true` in production or monetized endpoints will fail-open and enforcement will be bypassed when metering is unavailable. When metering is unreachable or returns an error, prophet-api returns **503** `metering_unavailable` unless fail-open is enabled.

---

## Evidence Viewer manual checklist (monetization)

No automated test framework required; use this to verify Hybrid monetization UX:

1. **Setup:** Start billing (4001), metering (4002), prophet-api (4004), Evidence Viewer. Seed plans with free tier (e.g. 10 prophet_runs_per_period). Create an org and API key in billing.
2. **Load pack:** In Evidence Viewer, load an auditor pack (Upload or Demos). Enter Prophet base URL and API key (e.g. in Send modal) and save.
3. **Runs remaining:** Run Prophet from the Evidence tab (or Send this pack). Confirm toolbar shows “Prophet runs: X/Y” after a successful run.
4. **Quota exhausted:** Run Prophet until the free-tier limit is reached. Confirm the next run returns 429 and the viewer shows an upgrade hint (inline or modal with “Upgrade” opening upgrade_url). Confirm “Run Prophet” and “Send this pack to Prophet API” are disabled with tooltip “Quota exceeded. Upgrade to Builder.”
5. **PDF export gating:** With a free-tier API key (export_pdf: false), confirm Export PDF items are disabled with tooltip “PDF export requires Builder plan.”
6. **Upgrade modal:** When quota is exceeded and user clicks the disabled Run Prophet (or the upgrade hint), confirm the upgrade modal appears with Upgrade link to upgrade_url.
