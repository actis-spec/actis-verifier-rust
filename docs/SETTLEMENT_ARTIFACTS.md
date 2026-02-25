# Settlement Artifacts

## What is a settlement artifact?

A **settlement artifact** is a canonical, deterministic proof that a settlement (payment) was executed on a given rail. For Noble EVM devnet, it is a JSON object produced after calling the PactSettlement contract: it includes `tx_hash`, `block_number`, `block_timestamp`, `from`, `to`, `amount_wei`, `memo`, and optional gas fields. The artifact is **public-only** (no private keys or secrets) and is suitable for attachment to Pact transcripts and evidence bundles.

Artifacts are produced by settlement providers such as `@pact/settlement-noble`. The one-call helper `settleAndProve()` returns this artifact after running: prepare → commit → confirm against the chain.

---

## Where it lives in the transcript

Settlement artifacts are stored on the Pact v4 transcript under **metadata**:

- **Path:** `transcript.metadata.settlement_artifacts[]`
- **Type:** Array of settlement artifact objects (e.g. `NobleSettlementArtifactV1` for Noble devnet with `kind: "noble_evm_settlement"`).

The transcript type in the verifier (`packages/verifier/src/util/transcript_types.ts`) defines:

```ts
metadata?: {
  // ...
  settlement_artifacts?: unknown[];
};
```

The SDK treats `metadata` as `Record<string, unknown>`, so attaching `settlement_artifacts` is additive and does not change existing transcript semantics.

---

## Auditor pack

The auditor pack generator (`pact-verifier auditor-pack`) reads the transcript from disk and adds it to the zip as **`input/transcript.json`**. The pack does not strip or transform transcript fields; whatever is in the transcript (including `metadata.settlement_artifacts`) is included as-is.

**No changes to the packer are needed** for settlement artifacts to appear in the pack. Run:

```bash
pnpm verifier:build && pnpm -C packages/verifier exec pact-verifier auditor-pack --transcript <path-to-transcript.json> --out <output.zip>
```

---

## How to run the Noble devnet demo script

The canonical end-to-end demo that builds a minimal transcript (INTENT → ASK → ACCEPT), runs Noble devnet settlement, and writes a transcript with `metadata.settlement_artifacts` is:

**Script:** `examples/v4/noble-devnet-settlement-demo.ts`

**Commands:**

```bash
# From repo root (requires NOBLE_DEVNET_PRIVATE_KEY)
NOBLE_DEVNET_PRIVATE_KEY=0x... pnpm demo:v4:noble-devnet-settlement
```

or:

```bash
tsx examples/v4/noble-devnet-settlement-demo.ts
```

The script writes the transcript to **`.pact/transcripts/noble-devnet-demo-transcript.json`** and prints the transcript path, settlement `tx_hash`, and the exact `pact-verifier auditor-pack` command you can run to produce the zip.

---

## Required and optional env vars

| Variable | Required | Description |
|----------|----------|-------------|
| `NOBLE_DEVNET_PRIVATE_KEY` | **Yes** | Private key for the signer (hex string). Used by `@pact/settlement-noble` to sign the settlement tx. Never logged or written to the transcript. |
| `NOBLE_RPC_URL` | No | RPC URL (default: `https://rpc.devnet.noble.xyz`) |
| `NOBLE_CHAIN_ID` | No | Chain ID (default: `662532`) |
| `NOBLE_SETTLEMENT_CONTRACT` | No | PactSettlement contract address (default: `0x42A885D0b99Ca98e0A324e3cd259222271bD1570`) |
| `NOBLE_CONFIRMATIONS` | No | Block confirmations to wait (default: `1`) |
| `NOBLE_DEVNET_TO` | No | Recipient address; if unset, the signer’s own address is used |
| `NOBLE_AMOUNT` | No | Amount in ether string (default: `"0.0001"`); alternative: `NOBLE_AMOUNT_WEI` (decimal string) |

---

## Code snippet: attach artifact to transcript

```ts
import { settleAndProve } from "@pact/settlement-noble";

// After negotiation (e.g. ACCEPT) and policy gate:
const artifact = await settleAndProve({
  config: {
    rpcUrl: process.env.NOBLE_RPC_URL ?? "https://rpc.devnet.noble.xyz",
    chainId: 662532,
    settlementContract: process.env.NOBLE_SETTLEMENT_CONTRACT ?? "0x42A885D0b99Ca98e0A324e3cd259222271bD1570",
    confirmations: 1,
  },
  intentId: transcript.intent_id,
  attemptId: "0001",
  to: recipientAddress,
  amountWei: agreedAmountWei,
  transcriptRootHashShort: "deadbeefcaf0", // optional
});

// Attach artifact to transcript
(transcript.metadata ??= {}) as Record<string, unknown>;
const md = transcript.metadata as { settlement_artifacts?: unknown[] };
md.settlement_artifacts = [...(md.settlement_artifacts ?? []), artifact];

// Then write transcript (e.g. to .pact/transcripts/...) and optionally set final_hash
```

Requires **`NOBLE_DEVNET_PRIVATE_KEY`** in the environment. The returned artifact contains no secrets.
