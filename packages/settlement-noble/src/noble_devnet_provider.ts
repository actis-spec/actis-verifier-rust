/**
 * Noble EVM devnet settlement provider.
 * Sends native NOBLE via PactSettlement contract: prepare → commit → confirm → reconcilePending.
 * Uses provider.getFeeData() for fee awareness; does not assume gas token (network decides).
 */

import {
  Contract,
  Interface,
  JsonRpcProvider,
  type Signer,
  getAddress,
  type TransactionReceipt,
  type Log,
} from "ethers";
import { PACT_SETTLEMENT_ABI, PACT_SETTLED_TOPIC0 } from "./abi.js";
import type {
  AttemptStore,
  NobleDevnetProviderConfig,
  NobleSettlementArtifact,
  NobleSettlementConfig,
  PreparedSettlement,
  PrepareInput,
  ReceiptLogLike,
  SettlementIdempotencyStore,
} from "./types.js";
import type { NobleSettlementArtifactV1 } from "./artifact_canonical.js";
import { MEMO_MAX_LENGTH } from "./memo.js";

export const NOBLE_DEVNET_RPC = "https://rpc.devnet.noble.xyz";
export const NOBLE_DEVNET_CHAIN_ID = 662532;
export const PACT_SETTLEMENT_ADDRESS = "0x42a885d0b99ca98e0a324e3cd259222271bd1570";

const iface = new Interface(PACT_SETTLEMENT_ABI);

function normalizeAddress(addr: string): string {
  return getAddress(addr);
}

/**
 * Prepares a settlement (no tx sent). Validates input and returns prepared object for commit/confirm.
 * Validates: to (address), amountWei > 0, memo length <= MEMO_MAX_LENGTH.
 * Optional overrides allow provider-specific chainId/contractAddress.
 */
export function prepare(
  input: PrepareInput,
  overrides?: { chainId?: number; contractAddress?: string }
): PreparedSettlement {
  if (input.memo.length > MEMO_MAX_LENGTH) {
    throw new Error(`Memo length ${input.memo.length} exceeds maximum ${MEMO_MAX_LENGTH}`);
  }
  if (input.amountWei <= 0n) {
    throw new Error("amountWei must be positive");
  }
  const to = normalizeAddress(input.to);
  const chainId = overrides?.chainId ?? NOBLE_DEVNET_CHAIN_ID;
  const contractAddress =
    overrides?.contractAddress != null
      ? normalizeAddress(overrides.contractAddress)
      : normalizeAddress(PACT_SETTLEMENT_ADDRESS);
  return {
    to,
    amountWei: input.amountWei,
    memo: input.memo,
    chainId,
    contractAddress,
    intentId: input.intentId,
    attemptId: input.attemptId,
  };
}

/**
 * Prepare from minimal config (backward compat). No intentId/attemptId validation.
 */
export function prepareFromConfig(
  config: NobleSettlementConfig,
  overrides?: { chainId?: number; contractAddress?: string }
): PreparedSettlement {
  const to = normalizeAddress(config.to);
  const chainId = overrides?.chainId ?? NOBLE_DEVNET_CHAIN_ID;
  const contractAddress =
    overrides?.contractAddress != null
      ? normalizeAddress(overrides.contractAddress)
      : normalizeAddress(PACT_SETTLEMENT_ADDRESS);
  return {
    to,
    amountWei: config.amountWei,
    memo: config.memo,
    chainId,
    contractAddress,
  };
}

/**
 * Options for commit when using duplicate send prevention: pass attemptId and an AttemptStore
 * (or legacy idempotencyStore). Only tx hashes are stored; secrets never touch the store.
 */
export interface CommitOptions {
  /** Idempotency key for this attempt; used with attemptStore to avoid duplicate sends. */
  attemptId?: string;
  /** Attempt store (getTxHash / putTxHash). Preferred. */
  attemptStore?: AttemptStore;
  /** Legacy store; used if attemptStore is not set. */
  idempotencyStore?: SettlementIdempotencyStore;
}

function toAttemptStore(legacy: SettlementIdempotencyStore): AttemptStore {
  return {
    getTxHash(attemptId: string) {
      return legacy.getTxHashForAttempt(attemptId);
    },
    putTxHash(attemptId: string, txHash: string) {
      legacy.saveTxHashForAttempt(attemptId, txHash);
    },
  };
}

/**
 * Commits the settlement: sends settle(to, memo) with value amountWei.
 * Returns the transaction hash.
 *
 * Duplicate send prevention: when options.attemptId and an attempt store are provided,
 * the store is checked first. If a tx hash is already recorded for this attemptId (e.g.
 * from a previous commit that succeeded but the client timed out), that hash is returned
 * and we do not re-broadcast. Otherwise we broadcast, then store.putTxHash(attemptId, txHash),
 * then return the tx hash. Only tx hashes are persisted; the private key never touches the store.
 */
export async function commit(
  prepared: PreparedSettlement,
  signer: Signer,
  options?: CommitOptions
): Promise<string> {
  const { attemptId, attemptStore, idempotencyStore } = options ?? {};
  const store = attemptStore ?? (idempotencyStore != null ? toAttemptStore(idempotencyStore) : undefined);

  if (attemptId != null && store != null) {
    const existing = store.getTxHash(attemptId);
    if (existing != null) return existing;
  }

  const provider = signer.provider ?? new JsonRpcProvider(NOBLE_DEVNET_RPC);
  const connectedSigner = signer.connect(provider);
  await provider.getFeeData();
  const contract = new Contract(
    prepared.contractAddress,
    PACT_SETTLEMENT_ABI,
    connectedSigner
  );
  const tx = await contract.settle(prepared.to, prepared.memo, {
    value: prepared.amountWei,
  });
  const txHash = tx.hash;
  if (!txHash) throw new Error("Missing tx hash from transaction");

  if (attemptId != null && store != null) {
    store.putTxHash(attemptId, txHash);
  }

  const receipt = await tx.wait();
  if (!receipt?.hash) throw new Error("Missing tx hash in receipt");
  return receipt.hash;
}

/**
 * Pure decode+verify: find PactSettled in receiptLogs, decode, and verify against prepared.
 * No network; safe for unit tests with synthetic logs (e.g. from ethers Interface.encodeEventLog).
 * Throws if no matching log or verification fails.
 */
export function decodePactSettledFromReceipt(params: {
  receiptLogs: ReceiptLogLike[];
  settlementContract: string;
  prepared: PreparedSettlement;
}): { from: string; to: string; amountWei: bigint; memo: string; logIndex: number } {
  const { receiptLogs, settlementContract, prepared } = params;
  const contractAddr = normalizeAddress(settlementContract);
  const preparedTo = normalizeAddress(prepared.to);

  const log = receiptLogs.find(
    (l) =>
      normalizeAddress(l.address) === contractAddr &&
      l.topics[0] === PACT_SETTLED_TOPIC0
  );
  if (!log) {
    throw new Error(
      `No PactSettled log found in receipt (contract=${contractAddr}, topic0=${PACT_SETTLED_TOPIC0})`
    );
  }

  const decoded = iface.parseLog({
    topics: log.topics,
    data: log.data,
  });
  if (!decoded || decoded.name !== "PactSettled") {
    throw new Error("Failed to decode PactSettled log");
  }

  const from = normalizeAddress(decoded.args[0] as string);
  const to = normalizeAddress(decoded.args[1] as string);
  const amountWei = decoded.args[2] as bigint;
  const memo = decoded.args[3] as string;

  if (to !== preparedTo) {
    throw new Error(`PactSettled to mismatch: ${to} !== ${preparedTo}`);
  }
  if (amountWei !== prepared.amountWei) {
    throw new Error(
      `PactSettled amount mismatch: ${amountWei} !== ${prepared.amountWei}`
    );
  }
  if (memo !== prepared.memo) {
    throw new Error(`PactSettled memo mismatch: "${memo}" !== "${prepared.memo}"`);
  }

  return { from, to, amountWei, memo, logIndex: log.index };
}

/**
 * Finds the PactSettled log in the receipt and verifies it matches prepared.
 * Thin wrapper around decodePactSettledFromReceipt for receipt-shaped input.
 */
export function parseAndVerifyPactSettled(
  receipt: TransactionReceipt,
  prepared: PreparedSettlement
): { from: string; to: string; amountWei: bigint; memo: string; logIndex: number } {
  const receiptLogs: ReceiptLogLike[] = receipt.logs.map((l: Log) => ({
    address: l.address,
    topics: l.topics as string[],
    data: l.data,
    index: l.index,
  }));
  return decodePactSettledFromReceipt({
    receiptLogs,
    settlementContract: prepared.contractAddress,
    prepared,
  });
}

/**
 * Confirms a settlement tx: fetches receipt, waits for N confirmations, decodes PactSettled,
 * verifies decoded(to, amount, memo) match prepared, fetches block timestamp,
 * and returns the canonical settlement artifact (for transcripts/evidence).
 */
export async function confirm(
  prepared: PreparedSettlement,
  txHash: string,
  rpcUrl: string = NOBLE_DEVNET_RPC,
  confirmations: number = 0
): Promise<NobleSettlementArtifactV1> {
  const provider = new JsonRpcProvider(rpcUrl);
  let receipt = await provider.getTransactionReceipt(txHash);
  if (!receipt) throw new Error(`Receipt not found for tx ${txHash}`);
  if (receipt.status !== 1) throw new Error(`Tx reverted: ${txHash}`);

  if (confirmations > 0) {
    const needed = receipt.blockNumber + confirmations;
    while (true) {
      const current = await provider.getBlockNumber();
      if (current >= needed) break;
      await new Promise((r) => setTimeout(r, 2000));
      receipt = await provider.getTransactionReceipt(txHash);
      if (!receipt) throw new Error(`Receipt not found for tx ${txHash}`);
    }
  }

  const { from, to, amountWei, memo, logIndex } = parseAndVerifyPactSettled(
    receipt,
    prepared
  );

  const block = await provider.getBlock(receipt.blockNumber);
  const blockTimestamp = block?.timestamp ?? 0;

  const gasPrice =
    (receipt as { gasPrice?: bigint }).gasPrice ??
    (receipt as { effectiveGasPrice?: bigint }).effectiveGasPrice;

  const artifact: NobleSettlementArtifactV1 = {
    kind: "noble_evm_settlement",
    chain_id: prepared.chainId,
    rpc_url: rpcUrl,
    settlement_contract: prepared.contractAddress,
    tx_hash: receipt.hash,
    block_number: receipt.blockNumber,
    block_timestamp: blockTimestamp,
    log_index: logIndex,
    from,
    to,
    amount_wei: amountWei.toString(),
    memo,
  };
  if (gasPrice != null) artifact.effective_gas_price_wei = String(gasPrice);
  if (receipt.gasUsed != null) artifact.gas_used = String(receipt.gasUsed);
  if (receipt.gasUsed != null && gasPrice != null) {
    artifact.total_fee_wei = (receipt.gasUsed * gasPrice).toString();
  }
  return artifact;
}

/**
 * Reconciles pending: polls for receipt by txHash. If receipt is missing, returns null.
 * If receipt is present, verifies and returns the canonical settlement artifact (same as confirm).
 */
export async function reconcilePending(
  prepared: PreparedSettlement,
  txHash: string,
  rpcUrl: string = NOBLE_DEVNET_RPC,
  confirmations: number = 0
): Promise<NobleSettlementArtifactV1 | null> {
  const provider = new JsonRpcProvider(rpcUrl);
  const receipt = await provider.getTransactionReceipt(txHash);
  if (!receipt) return null;
  return confirm(prepared, txHash, rpcUrl, confirmations);
}

/**
 * Noble devnet settlement provider (class form for consistency with provider interfaces).
 * Constructor accepts an optional AttemptStore for duplicate send prevention: if commit()
 * is retried with the same attemptId, the stored tx hash is returned and we do not re-broadcast.
 * Only tx hashes are stored; secrets (private key) never touch the store.
 */
export class NobleDevnetSettlementProvider {
  readonly rpcUrl: string;
  readonly chainId: number;
  readonly contractAddress: string;
  readonly confirmations: number;
  /** Resolved attempt store (attemptStore ?? adapt(idempotencyStore)); used for duplicate send prevention. */
  readonly attemptStore: AttemptStore | undefined;

  constructor(options: NobleDevnetProviderConfig | string = {}) {
    const opts =
      typeof options === "string" ? { rpcUrl: options } : options;
    this.rpcUrl = opts.rpcUrl ?? NOBLE_DEVNET_RPC;
    this.chainId = opts.chainId ?? NOBLE_DEVNET_CHAIN_ID;
    this.contractAddress =
      opts.settlementContract != null
        ? normalizeAddress(opts.settlementContract)
        : normalizeAddress(PACT_SETTLEMENT_ADDRESS);
    this.confirmations = opts.confirmations ?? 0;
    this.attemptStore =
      opts.attemptStore ??
      (opts.idempotencyStore != null ? toAttemptStore(opts.idempotencyStore) : undefined);
  }

  prepare(input: PrepareInput): PreparedSettlement {
    return prepare(input, {
      chainId: this.chainId,
      contractAddress: this.contractAddress,
    });
  }

  prepareFromConfig(config: NobleSettlementConfig): PreparedSettlement {
    return prepareFromConfig(config, {
      chainId: this.chainId,
      contractAddress: this.contractAddress,
    });
  }

  /**
   * Commits the settlement. Duplicate send prevention: if attemptId is set and this instance
   * has an attempt store, we return the stored tx hash when present and do not re-broadcast.
   */
  async commit(
    prepared: PreparedSettlement,
    signer: Signer,
    attemptId?: string
  ): Promise<string> {
    return commit(prepared, signer, {
      attemptId,
      attemptStore: this.attemptStore,
    });
  }

  async confirm(prepared: PreparedSettlement, txHash: string): Promise<NobleSettlementArtifactV1> {
    return confirm(prepared, txHash, this.rpcUrl, this.confirmations);
  }

  async reconcilePending(
    prepared: PreparedSettlement,
    txHash: string
  ): Promise<NobleSettlementArtifactV1 | null> {
    return reconcilePending(prepared, txHash, this.rpcUrl, this.confirmations);
  }
}
