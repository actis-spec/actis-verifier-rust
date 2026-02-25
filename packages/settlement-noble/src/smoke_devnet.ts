/**
 * Smoke script: real devnet settlement against PactSettlement contract.
 * Run from package: pnpm run smoke:devnet
 * Requires NOBLE_DEVNET_PRIVATE_KEY. Other env optional with defaults.
 */

import { parseEther, Wallet } from "ethers";
import { settleAndProve, createMemoryAttemptStore } from "./index.js";

const ENV = {
  NOBLE_DEVNET_PRIVATE_KEY: "NOBLE_DEVNET_PRIVATE_KEY",
  NOBLE_DEVNET_RPC_URL: "NOBLE_DEVNET_RPC_URL",
  NOBLE_DEVNET_CHAIN_ID: "NOBLE_DEVNET_CHAIN_ID",
  NOBLE_DEVNET_CONTRACT: "NOBLE_DEVNET_CONTRACT",
  NOBLE_DEVNET_TO: "NOBLE_DEVNET_TO",
  NOBLE_DEVNET_AMOUNT: "NOBLE_DEVNET_AMOUNT",
} as const;

const DEFAULTS = {
  RPC_URL: "https://rpc.devnet.noble.xyz",
  CHAIN_ID: 662532,
  CONTRACT: "0x42a885d0b99ca98e0a324e3cd259222271bd1570",
  AMOUNT: "0.0001",
} as const;

function env(name: string, required: boolean): string | undefined {
  const v = process.env[name];
  if (required && (v === undefined || v === "")) {
    throw new Error(`Missing required env: ${name}. Set it and try again.`);
  }
  return v;
}

function getTo(): string {
  const to = env(ENV.NOBLE_DEVNET_TO, false);
  if (to) return to;
  const key = env(ENV.NOBLE_DEVNET_PRIVATE_KEY, true)!;
  return new Wallet(key).address;
}

async function main(): Promise<void> {
  const privateKey = env(ENV.NOBLE_DEVNET_PRIVATE_KEY, true);
  if (!privateKey) throw new Error("NOBLE_DEVNET_PRIVATE_KEY is required.");

  const rpcUrl = env(ENV.NOBLE_DEVNET_RPC_URL, false) ?? DEFAULTS.RPC_URL;
  const chainIdRaw = env(ENV.NOBLE_DEVNET_CHAIN_ID, false);
  const chainId =
    chainIdRaw !== undefined ? parseInt(chainIdRaw, 10) : DEFAULTS.CHAIN_ID;
  if (Number.isNaN(chainId)) {
    throw new Error(`Invalid ${ENV.NOBLE_DEVNET_CHAIN_ID}: must be a number.`);
  }
  const contract =
    env(ENV.NOBLE_DEVNET_CONTRACT, false) ?? DEFAULTS.CONTRACT;
  const amountStr = env(ENV.NOBLE_DEVNET_AMOUNT, false) ?? DEFAULTS.AMOUNT;
  const to = getTo();

  const config = {
    rpcUrl,
    chainId,
    settlementContract: contract,
    confirmations: 0,
    attemptStore: createMemoryAttemptStore(),
  };

  const artifact = await settleAndProve({
    config,
    intentId: "devnet_smoke",
    attemptId: "0001",
    to,
    amountWei: parseEther(amountStr),
    transcriptRootHashShort: "deadbeefcaf0",
  });

  console.log(JSON.stringify(artifact, null, 0));

  // --- Old flow (manual prepare → commit → confirm), kept for reference:
  // import { createSettlementProvider, makeMemoV1 } from "./index.js";
  // const provider = createSettlementProvider("noble_devnet", config);
  // const memo = makeMemoV1({ intentId: "devnet_smoke", attemptId: "0001", transcriptRootHashShort: "deadbeefcaf0" });
  // const prepared = provider.prepare({ intentId: "devnet_smoke", attemptId: "0001", to, amountWei: parseEther(amountStr), memo });
  // const txHash = await provider.commit(prepared, { attemptId: "0001" });
  // const artifact = await provider.confirm(prepared, txHash);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
