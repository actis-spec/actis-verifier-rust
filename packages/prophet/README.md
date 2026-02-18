# @pact/prophet

Pact Prophet – Actuarial specification and outcome aggregation (Constitution Appendix P).

- **No runtime config:** All actuarial parameters are frozen in `version.ts` and MUST match [docs/CONSTITUTION_APPENDIX_P_PROPHET.md](../../docs/CONSTITUTION_APPENDIX_P_PROPHET.md).
- **Deterministic:** Stable key ordering and enum-only mappings; no `Date.now()`, randomness, or I/O in core paths.
- **Standalone:** No dependency on `@pact/verifier` or other Pact packages; consumes transcript/judgment-like shapes only.

## Build

```bash
pnpm build
```

## Test

```bash
pnpm test
```

## Exports

- **Types:** `ActuarialOutcome`, `ProphetContext`, `ProphetSnapshot`, dimension enums, etc.
- **Outcome extraction:** `extractOutcome(transcript, judgment?)` → actuarial outcome.
- **Context:** `extractContext(transcript, signerKey)`, `contextToDimensionKey(ctx)`, `sortKeys()`.
- **Actuarial:** `recencyWeight()`, `posteriorRate()`, `wilsonInterval()`, `levelHasEnoughSamples()`, priors.
- **Snapshot:** `buildSnapshot(agentId, options?)`, `snapshotToJson(snapshot)`.
- **Version constants:** All Appendix P constants from `version.ts`.
