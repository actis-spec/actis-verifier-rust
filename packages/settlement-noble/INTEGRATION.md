# Wiring Noble settlement into Pact

## Where settlement is invoked

This repo does **not** currently have a single canonical file that runs "negotiation → settlement → write transcript." The docs and RECAP describe the flow; the types support it.

- **Transcript**: `metadata.settlement_artifacts` is the designated place for settlement proof (see `packages/verifier/src/util/transcript_types.ts`).
- **Auditor pack**: Reads the transcript from disk and zips it as `input/transcript.json`. Whatever is in the transcript (including `metadata.settlement_artifacts`) is already included. **No change needed** in the auditor pack generator.

When you add or identify the place that runs the **settlement stage** (after ACCEPT / policy gate), wire it there.

---

## 1. Call `settleAndProve` at the settlement stage

In the file that runs settlement (e.g. after negotiation completes and policy passes):

```ts
import { settleAndProve } from "@pact/settlement-noble";

// After ACCEPT / policy gate, when you have: intentId, attemptId, to, amountWei, optional transcriptRootHashShort
const settlementArtifact = await settleAndProve({
  config: {
    rpcUrl: process.env.NOBLE_RPC_URL ?? "https://rpc.devnet.noble.xyz",
    chainId: 662532,
    settlementContract: process.env.NOBLE_SETTLEMENT_CONTRACT ?? "0x42a885d0b99ca98e0a324e3cd259222271bd1570",
    confirmations: 1,
    attemptStore: createMemoryAttemptStore(), // or your persistent store
  },
  intentId: transcript.intent_id,
  attemptId: attemptId, // e.g. "0001" or attempt index
  to: recipientAddress,
  amountWei: agreedAmountWei,
  transcriptRootHashShort: transcriptRootHashShort, // optional
});
```

Requires `NOBLE_DEVNET_PRIVATE_KEY` in env. No secrets in the returned artifact.

---

## 2. Attach artifact to transcript and write

Before or when you finalize the transcript:

```ts
// Attach settlement proof to transcript (no refactors; additive only)
if (!transcript.metadata) transcript.metadata = {};
transcript.metadata.settlement_artifacts = transcript.metadata.settlement_artifacts ?? [];
(transcript.metadata.settlement_artifacts as unknown[]).push(settlementArtifact);

// Then write transcript as you do today (e.g. to .pact/transcripts/...)
// If you compute final_hash, do it after the above so it covers metadata.
```

---

## 3. Auditor pack

No code change. The pack generator already includes `input/transcript.json` as the full transcript, so `metadata.settlement_artifacts` is in the zip.

```bash
pact-verifier auditor-pack --transcript path/to/transcript.json --out evidence.zip
```

---

## Cursor prompts (when you have the settlement-stage file)

**Prompt A – Add settlement call and attach artifact**

In the file that runs the settlement stage after ACCEPT:

1. Add: `import { settleAndProve, createMemoryAttemptStore } from "@pact/settlement-noble";`
2. After policy gate / before or when finalizing the transcript, call:
   `const settlementArtifact = await settleAndProve({ config: {...}, intentId, attemptId, to, amountWei, transcriptRootHashShort });`
   Use env for `NOBLE_RPC_URL`, `NOBLE_SETTLEMENT_CONTRACT` and `NOBLE_DEVNET_PRIVATE_KEY`; default config as in INTEGRATION.md.
3. Attach to transcript: `(transcript.metadata ??= {}).settlement_artifacts = [...(transcript.metadata.settlement_artifacts ?? []), settlementArtifact];`
4. Then write the transcript (and set `final_hash` if applicable).

**Prompt B – Include in auditor pack**

No change. The auditor pack already includes the full transcript; `metadata.settlement_artifacts` is part of it. If you want the pack to list settlement in the manifest or README, add a note that settlement proof (if present) is in `input/transcript.json` under `metadata.settlement_artifacts`.

---

## Minimal example (transcript + artifact, no network)

See `examples/noble_devnet_settle.ts` for a standalone settlement that prints the artifact. To produce a **saved transcript** that includes the artifact (for testing the pack), you can:

1. Build a minimal v4 transcript (e.g. INTENT + ACCEPT rounds).
2. Call `settleAndProve` with your config.
3. Set `transcript.metadata.settlement_artifacts = [artifact]`.
4. Write `transcript.json` and run `auditor-pack --transcript transcript.json --out pack.zip`.

The artifact shape is `NobleSettlementArtifactV1` (`kind: "noble_evm_settlement"`, `tx_hash`, `block_number`, etc.). Verifier and evidence viewer already accept `metadata.settlement_artifacts` as an optional array.
