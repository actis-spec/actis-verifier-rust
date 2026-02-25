/**
 * End-to-end smoke: Noble devnet settlement (prepare → commit → confirm).
 * Requires NOBLE_DEVNET_PRIVATE_KEY. Optional: NOBLE_DEVNET_RPC_URL, CHAIN_ID, CONTRACT, RECIPIENT.
 *
 * Run: NOBLE_DEVNET_PRIVATE_KEY=0x... pnpm example:noble-devnet-settle
 * Or:  tsx examples/noble_devnet_settle.ts
 */

import { parseEther, Wallet } from "ethers";
import {
  createSettlementProvider,
  createMemoryIdempotencyStore,
  makeMemoV1,
  nobleSettlementArtifactV1ToCanonicalJson,
} from "@pact/settlement-noble";

const ENV = {
  NOBLE_DEVNET_PRIVATE_KEY: "NOBLE_DEVNET_PRIVATE_KEY",
  NOBLE_DEVNET_RPC_URL: "NOBLE_DEVNET_RPC_URL",
  NOBLE_DEVNET_CHAIN_ID: "NOBLE_DEVNET_CHAIN_ID",
  NOBLE_DEVNET_CONTRACT: "NOBLE_DEVNET_CONTRACT",
  NOBLE_DEVNET_RECIPIENT: "NOBLE_DEVNET_RECIPIENT",
} as const;

const DEFAULTS = {
  RPC_URL: "https://rpc.devnet.noble.xyz",
  CHAIN_ID: 662532,
  CONTRACT: "0x42a885d0b99ca98e0a324e3cd259222271bd1570",
} as const;

function env(name: string, required: boolean): string | undefined {
  const v = process.env[name];
  if (required && (v === undefined || v === "")) {
    throw new Error(`Missing required env: ${name}. Set it and try again.`);
  }
  return v;
}

function getRecipient(): string {
  const recipient = env(ENV.NOBLE_DEVNET_RECIPIENT, false);
  if (recipient) return recipient;
  const key = env(ENV.NOBLE_DEVNET_PRIVATE_KEY, true)!;
  return new Wallet(key).address;
}

async function main(): Promise<void> {
  const privateKey = env(ENV.NOBLE_DEVNET_PRIVATE_KEY, true);
  if (!privateKey) throw new Error("NOBLE_DEVNET_PRIVATE_KEY is required.");

  const rpcUrl = env(ENV.NOBLE_DEVNET_RPC_URL, false) ?? DEFAULTS.RPC_URL;
  const chainIdRaw = env(ENV.NOBLE_DEVNET_CHAIN_ID, false);
  const chainId = chainIdRaw !== undefined ? parseInt(chainIdRaw, 10) : DEFAULTS.CHAIN_ID;
  if (Number.isNaN(chainId)) {
    throw new Error(`Invalid ${ENV.NOBLE_DEVNET_CHAIN_ID}: must be a number.`);
  }
  const contract =
    env(ENV.NOBLE_DEVNET_CONTRACT, false) ?? DEFAULTS.CONTRACT;

  const recipient = getRecipient();

  const idempotencyStore = createMemoryIdempotencyStore();
  const cfg = {
    rpcUrl,
    chainId,
    settlementContract: contract,
    confirmations: 0,
    idempotencyStore,
  };
  const settlementProvider = createSettlementProvider("noble_devnet", cfg);

  const memo = makeMemoV1({
    intentId: "smoke-intent-1",
    attemptId: "smoke-attempt-1",
    transcriptRootHashShort: "smoke-root-abc",
  });

  const prepared = settlementProvider.prepare({
    intentId: "smoke-intent-1",
    attemptId: "smoke-attempt-1",
    to: recipient,
    amountWei: parseEther("0.0001"),
    memo,
  });

  const attemptId = "smoke-attempt-1";
  const txHash = await settlementProvider.commit(prepared, { attemptId });
  const artifact = await settlementProvider.confirm(prepared, txHash);

  console.log("Noble devnet settlement smoke — canonical artifact:");
  console.log("  tx_hash:              ", artifact.tx_hash);
  console.log("  block_number:         ", artifact.block_number);
  console.log("  block_timestamp:      ", artifact.block_timestamp);
  console.log("  settlement_contract:  ", artifact.settlement_contract);
  console.log("  log_index:            ", artifact.log_index);
  console.log("  from:                 ", artifact.from);
  console.log("  to:                   ", artifact.to);
  console.log("  amount_wei:          ", artifact.amount_wei);
  console.log("  memo:                 ", artifact.memo);
  if (artifact.effective_gas_price_wei != null) console.log("  effective_gas_price_wei:", artifact.effective_gas_price_wei);
  if (artifact.gas_used != null) console.log("  gas_used:               ", artifact.gas_used);

  const canonicalJson = nobleSettlementArtifactV1ToCanonicalJson(artifact);
  console.log("Canonical JSON (for transcript.metadata.settlement_artifacts):");
  console.log(canonicalJson);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
