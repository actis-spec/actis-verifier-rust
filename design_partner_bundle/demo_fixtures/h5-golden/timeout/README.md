# Timeout Scenario (PACT-404)

## Overview

This scenario demonstrates the verification workflow for a negotiation that terminated due to settlement timeout (e.g. provider unreachable or SLA breach). The auditor pack includes a Prophet snapshot (`derived/prophet_snapshot_v1.json`) for constitutional, deterministic risk context.

## Transaction Summary

| Field | Value |
|-------|-------|
| Fixture | `PACT-404-settlement-timeout.json` |
| Outcome | FAILED_TIMEOUT (or settlement failure) |

## Regenerate pack

From repo root:

```bash
./design_partner_bundle/demo/h5-golden/timeout/run.sh
```

This produces `auditor_pack_timeout.zip` in this directory (canonical demo fixture).
