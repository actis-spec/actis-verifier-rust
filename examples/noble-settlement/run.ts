/**
 * Canonical example: create Noble devnet settlement provider via factory.
 * Requires NOBLE_DEVNET_PRIVATE_KEY in env to create the provider (used for commit only; never written to transcripts).
 *
 * Run: NOBLE_DEVNET_PRIVATE_KEY=0x... pnpm example:noble-settlement
 * Or:  tsx examples/noble-settlement/run.ts
 */

import {
  createSettlementProvider,
  makeMemoV1,
} from "@pact/settlement-noble";

const cfg = {
  rpcUrl: "https://rpc.devnet.noble.xyz",
  chainId: 662532,
  settlementContract: "0x42a885d0b99ca98e0a324e3cd259222271bd1570",
  confirmations: 0,
};

const settlementProvider = createSettlementProvider("noble_devnet", cfg);

// Public config is safe to attach to transcripts/evidence (no secrets)
const publicConfig = settlementProvider.getPublicConfig();
console.log("Public config (transcript-safe):", JSON.stringify(publicConfig, null, 2));

const memo = makeMemoV1({
  intentId: "intent-1",
  attemptId: "attempt-1",
  transcriptRootHashShort: "abc123",
});
const prepared = settlementProvider.prepare({
  intentId: "intent-1",
  attemptId: "attempt-1",
  to: "0x0000000000000000000000000000000000000001",
  amountWei: BigInt(1e14),
  memo,
});
console.log("Prepared:", {
  to: prepared.to,
  amountWei: prepared.amountWei.toString(),
  memo: prepared.memo,
  chainId: prepared.chainId,
  contractAddress: prepared.contractAddress,
});

// Optional: commit and confirm (uses NOBLE_DEVNET_PRIVATE_KEY; not written to transcript)
// const txHash = await settlementProvider.commit(prepared);
// const artifact = await settlementProvider.confirm(prepared, txHash);
// console.log("Settlement artifact:", artifact);
