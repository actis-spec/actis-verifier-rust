# Prophet Quality Gate Spec v1

Frozen, deterministic thresholds and gate definitions for Prophet summary (context_quality, snapshot_quality, quality_gate). Used by prophet-api and Evidence Viewer. **No knobs:** same pack ⇒ same result.

---

## Frozen thresholds

Defined in `services/prophet-api/src/prophet-summary.ts` (single source of truth):

| Constant | Value | Meaning |
|----------|--------|--------|
| `MIN_SAMPLE_SIZE_HIGH` | 30 | Context needs ≥ 30 samples to be eligible for HIGH. |
| `MIN_CONFIDENCE_LOW` | 0.55 | Confidence &lt; 0.55 ⇒ context is LOW. |
| `MIN_CONFIDENCE_HIGH` | 0.75 | Confidence ≥ 0.75 required (with other conditions) for HIGH. |
| `MIN_CONTEXT_LEVEL_HIGH` | 3 | context_level_used ≥ 3 required for HIGH. |
| `MIN_STABILITY_HIGH` | 0.7 | stability_score ≥ 0.7 required for HIGH. |

---

## Context quality (per context)

Deterministic mapping:

- **LOW** if:
  - `sample_size_used` &lt; 30, or
  - `confidence` &lt; 0.55, or
  - `data_sufficiency` is present and ≠ `"HIGH"`.
- **HIGH** if:
  - `context_level_used` ≥ 3, and
  - `stability_score` ≥ 0.7, and
  - `confidence` ≥ 0.75, and
  - `drift_flag` ≠ true.
- **MEDIUM** otherwise.

**Explicit “HIGH is rare” stance:** HIGH is underwriting-grade; most contexts will be MEDIUM or LOW unless all of the above are satisfied.

---

## Snapshot quality (aggregate)

- No contexts ⇒ **LOW**.
- Any top_context is LOW ⇒ snapshot capped at **MEDIUM** (cannot be HIGH).
- All top_contexts HIGH and no drift ⇒ **HIGH**.
- Else ⇒ **MEDIUM**.
- If `drift_flag` is true on any context:
  - HIGH → MEDIUM, MEDIUM → LOW.

---

## Quality gate (passed / failed arrays)

Deterministic mapping to `quality_gate.passed` and `quality_gate.failed`:

| Gate id | Pass condition | Fail condition |
|---------|----------------|----------------|
| `no_low_context` | No top_context has context_quality LOW | At least one top_context is LOW. |
| `all_high_context` | At least one context and every top_context is HIGH | Zero contexts or at least one not HIGH. |
| `no_drift` | No context has drift_flag true | At least one context has drift_flag true. |

Arrays are ordered as above. No magic numbers elsewhere; all logic uses the constants in `prophet-summary.ts`.
