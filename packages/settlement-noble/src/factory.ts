/**
 * Settlement provider factory: create provider by key (e.g. "noble_devnet").
 * Private key is read from env (NOBLE_DEVNET_PRIVATE_KEY); never pass or persist secrets.
 */

import { Wallet, JsonRpcProvider } from "ethers";
import { NobleDevnetSettlementProvider } from "./noble_devnet_provider.js";
import type { NobleSettlementArtifactV1 } from "./artifact_canonical.js";
import type {
  AttemptStore,
  NobleDevnetProviderConfig,
  NobleSettlementConfig,
  PreparedSettlement,
  PrepareInput,
  SettlementIdempotencyStore,
} from "./types.js";

const NOBLE_DEVNET_PRIVATE_KEY_ENV = "NOBLE_DEVNET_PRIVATE_KEY";

/** Public config safe to attach to transcripts/evidence (no secrets). */
export interface NobleDevnetPublicConfig {
  provider: "noble_devnet";
  rpcUrl: string;
  chainId: number;
  settlementContract: string;
  confirmations: number;
}

/** Options for commit when using idempotency (optional attemptId). */
export interface CommitOptionsForProvider {
  /** If set and provider has an idempotency store, returns existing tx hash for this attempt without re-broadcasting. */
  attemptId?: string;
}

/** Minimal settlement provider interface for Pact integration. */
export interface SettlementProvider {
  prepare(input: PrepareInput): PreparedSettlement;
  commit(prepared: PreparedSettlement, options?: CommitOptionsForProvider): Promise<string>;
  confirm(prepared: PreparedSettlement, txHash: string): Promise<NobleSettlementArtifactV1>;
  reconcilePending(
    prepared: PreparedSettlement,
    txHash: string
  ): Promise<NobleSettlementArtifactV1 | null>;
  /** Verifies RPC network chainId matches expected; throws if mismatch. Call before commit to fail fast. */
  assertNetwork(): Promise<void>;
  /** Public config for transcripts/evidence (no secrets). */
  getPublicConfig(): NobleDevnetPublicConfig;
}

function validateNobleDevnetConfig(
  cfg: unknown
): { ok: true; config: NobleDevnetProviderConfig } | { ok: false; reason: string } {
  if (cfg == null || typeof cfg !== "object") {
    return { ok: false, reason: "Config must be an object" };
  }
  const c = cfg as Record<string, unknown>;
  if (c.rpcUrl != null && typeof c.rpcUrl !== "string") {
    return { ok: false, reason: "rpcUrl must be string" };
  }
  if (c.chainId != null && typeof c.chainId !== "number") {
    return { ok: false, reason: "chainId must be number" };
  }
  if (c.settlementContract != null && typeof c.settlementContract !== "string") {
    return { ok: false, reason: "settlementContract must be string" };
  }
  if (c.confirmations != null && typeof c.confirmations !== "number") {
    return { ok: false, reason: "confirmations must be number" };
  }
  if (c.attemptStore != null) {
    const store = c.attemptStore as AttemptStore;
    if (
      typeof store.getTxHash !== "function" ||
      typeof store.putTxHash !== "function"
    ) {
      return { ok: false, reason: "attemptStore must implement getTxHash and putTxHash" };
    }
  }
  if (c.idempotencyStore != null) {
    const store = c.idempotencyStore as SettlementIdempotencyStore;
    if (
      typeof store.getTxHashForAttempt !== "function" ||
      typeof store.saveTxHashForAttempt !== "function"
    ) {
      return { ok: false, reason: "idempotencyStore must implement getTxHashForAttempt and saveTxHashForAttempt" };
    }
  }
  return {
    ok: true,
    config: {
      rpcUrl: c.rpcUrl as string | undefined,
      chainId: c.chainId as number | undefined,
      settlementContract: c.settlementContract as string | undefined,
      confirmations: c.confirmations as number | undefined,
      attemptStore: c.attemptStore as AttemptStore | undefined,
      idempotencyStore: c.idempotencyStore as SettlementIdempotencyStore | undefined,
    },
  };
}

/**
 * Creates a settlement provider by key. For "noble_devnet", reads signer from
 * NOBLE_DEVNET_PRIVATE_KEY (never pass or persist the key).
 * Config shape: { rpcUrl?, chainId?, settlementContract?, confirmations?, attemptStore?, idempotencyStore? }.
 * Optional attemptStore (getTxHash/putTxHash) enables duplicate send prevention; only tx hashes are stored, no secrets.
 */
export function createSettlementProvider(
  providerKey: string,
  cfg: unknown
): SettlementProvider {
  if (providerKey !== "noble_devnet") {
    throw new Error(`Unknown settlement provider: ${providerKey}`);
  }

  const validation = validateNobleDevnetConfig(cfg);
  if (!validation.ok) {
    throw new Error(`noble_devnet config invalid: ${validation.reason}`);
  }
  const providerConfig = validation.config;

  const privateKey = process.env[NOBLE_DEVNET_PRIVATE_KEY_ENV];
  if (!privateKey || typeof privateKey !== "string") {
    throw new Error(
      `${NOBLE_DEVNET_PRIVATE_KEY_ENV} must be set to use noble_devnet settlement provider`
    );
  }

  const rpcUrl = providerConfig.rpcUrl ?? "https://rpc.devnet.noble.xyz";
  const noble = new NobleDevnetSettlementProvider({ ...providerConfig, rpcUrl });
  const provider = new JsonRpcProvider(rpcUrl, noble.chainId);
  const signer = new Wallet(privateKey, provider);

  async function assertNetwork(): Promise<void> {
    const net = await provider.getNetwork();
    const actualChainId = Number(net.chainId);
    if (actualChainId !== noble.chainId) {
      throw new Error(
        `Network mismatch: expected chainId ${noble.chainId}, got ${actualChainId} (rpcUrl: ${rpcUrl})`
      );
    }
  }

  const adapter: SettlementProvider = {
    prepare(input: PrepareInput) {
      return noble.prepare(input);
    },
    async commit(prepared: PreparedSettlement, options?: CommitOptionsForProvider) {
      await assertNetwork();
      return noble.commit(prepared, signer, options?.attemptId);
    },
    async confirm(prepared: PreparedSettlement, txHash: string) {
      return noble.confirm(prepared, txHash);
    },
    async reconcilePending(prepared: PreparedSettlement, txHash: string) {
      return noble.reconcilePending(prepared, txHash);
    },
    assertNetwork,
    getPublicConfig(): NobleDevnetPublicConfig {
      return {
        provider: "noble_devnet",
        rpcUrl: noble.rpcUrl,
        chainId: noble.chainId,
        settlementContract: noble.contractAddress,
        confirmations: noble.confirmations,
      };
    },
  };
  return adapter;
}
