/**
 * One-call settlement lifecycle: create provider → prepare → commit → confirm.
 * Uses the provider's attempt store so that if commit throws after the tx hash is known,
 * a retry with the same attemptId will not re-broadcast (duplicate send prevention).
 * The returned artifact is public-only; no secrets are included.
 */

import { createSettlementProvider } from "./factory.js";
import { makeMemoV1 } from "./memo.js";
import type { NobleSettlementArtifactV1 } from "./artifact_canonical.js";
import type { PreparedSettlement } from "./types.js";

/** Arguments for settleAndProve. Config shape is the same as createSettlementProvider(providerKey, config). */
export interface SettleAndProveArgs {
  /** Defaults to "noble_devnet". Only noble_devnet is supported. */
  providerKey?: "noble_devnet";
  config: unknown;
  intentId: string;
  attemptId: string;
  to: string;
  amountWei: bigint;
  /** Optional; if omitted, memo will not include ";h=..." */
  transcriptRootHashShort?: string;
}

/** Optional options for settleAndProve (reserved for future use). */
export interface SettleAndProveOptions {
  // e.g. signal?: AbortSignal;
}

/**
 * Runs the full settlement lifecycle in one call: create provider, build memo, prepare,
 * commit (with attemptId for idempotency), confirm, and return the artifact.
 * The artifact is safe to attach to transcripts/evidence (no secrets).
 * If commit throws after the tx hash was already stored (e.g. network failure during wait),
 * a retry with the same args will return the stored tx hash and not re-broadcast.
 *
 * @returns The canonical settlement artifact (NobleSettlementArtifactV1).
 */
export async function settleAndProve(
  args: SettleAndProveArgs,
  _opts?: SettleAndProveOptions
): Promise<NobleSettlementArtifactV1> {
  const {
    providerKey = "noble_devnet",
    config,
    intentId,
    attemptId,
    to,
    amountWei,
    transcriptRootHashShort,
  } = args;

  const provider = createSettlementProvider(providerKey, config);

  await provider.assertNetwork();

  const memo = makeMemoV1({
    intentId,
    attemptId,
    transcriptRootHashShort,
  });

  const prepared: PreparedSettlement = provider.prepare({
    intentId,
    attemptId,
    to,
    amountWei,
    memo,
  });

  const txHash = await provider.commit(prepared, { attemptId });
  const artifact = await provider.confirm(prepared, txHash);

  return artifact;
}
