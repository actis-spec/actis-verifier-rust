/**
 * Canonical end-to-end demo: TranscriptV4 via createTranscriptV4 + addRoundToTranscript (INTENT → ASK → ACCEPT),
 * with real Ed25519 signatures; pre-settlement hash → settleAndProve → attach artifact → set final_hash.
 *
 * Run: NOBLE_DEVNET_PRIVATE_KEY=0x... pnpm demo:v4:noble-devnet-settlement
 * Or:  tsx examples/v4/noble-devnet-settlement-demo.ts
 */

import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { parseEther, Wallet } from "ethers";
import { settleAndProve, makeMemoV1 } from "@pact/settlement-noble";
import {
  createTranscriptV4,
  addRoundToTranscript,
  attachSettlementArtifact,
  computePreSettlementHashV4,
  computeTranscriptHashV4,
  generateEd25519Keypair,
  signEnvelopeHash,
} from "@pact/sdk";

const INTENT_ID = "noble-devnet-demo-intent";
const ATTEMPT_ID = "0001";
const OUTPUT_DIR = ".pact/transcripts";
const OUTPUT_FILE = "noble-devnet-demo-transcript.json";

const CREATED_AT_MS = 1700000000000; // deterministic for demo

function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

function getTo(): string {
  const to = process.env.NOBLE_DEVNET_TO;
  if (to && to.startsWith("0x")) return to;
  const key = process.env.NOBLE_DEVNET_PRIVATE_KEY;
  if (!key) throw new Error("NOBLE_DEVNET_PRIVATE_KEY is required.");
  return new Wallet(key).address;
}

async function main(): Promise<void> {
  if (!process.env.NOBLE_DEVNET_PRIVATE_KEY?.trim()) {
    throw new Error("NOBLE_DEVNET_PRIVATE_KEY is required. Set it and try again.");
  }

  const to = getTo();
  const amountWei = process.env.NOBLE_AMOUNT_WEI
    ? BigInt(process.env.NOBLE_AMOUNT_WEI)
    : parseEther(process.env.NOBLE_AMOUNT ?? "0.0001");

  // 1) Build TranscriptV4 with createTranscriptV4
  let transcript = createTranscriptV4({
    intent_id: INTENT_ID,
    intent_type: "api.procurement",
    created_at_ms: CREATED_AT_MS,
    policy_hash: "sha256:demo-policy",
    strategy_hash: "sha256:demo-strategy",
    identity_snapshot_hash: "sha256:demo-identity",
  });

  // 2) Demo identities (in-process only; no secrets from env)
  const buyerKeypair = generateEd25519Keypair();
  const providerKeypair = generateEd25519Keypair();

  // 3) Append rounds with valid Ed25519 signatures (envelope_hash = 32-byte hex, then sign)
  const t0 = CREATED_AT_MS;
  const t1 = CREATED_AT_MS + 1000;
  const t2 = CREATED_AT_MS + 2000;

  const envelopeHashIntent = sha256Hex(`INTENT:${INTENT_ID}:${t0}`);
  const envelopeHashAsk = sha256Hex(`ASK:${INTENT_ID}:${t1}`);
  const envelopeHashAccept = sha256Hex(`ACCEPT:${INTENT_ID}:${t2}`);

  transcript = addRoundToTranscript(transcript, {
    round_type: "INTENT",
    message_hash: sha256Hex(`msg:INTENT:${INTENT_ID}`),
    envelope_hash: envelopeHashIntent,
    signature: signEnvelopeHash(envelopeHashIntent, buyerKeypair, t0),
    timestamp_ms: t0,
    agent_id: "buyer",
    public_key_b58: buyerKeypair.publicKeyB58,
  });

  transcript = addRoundToTranscript(transcript, {
    round_type: "ASK",
    message_hash: sha256Hex(`msg:ASK:${INTENT_ID}`),
    envelope_hash: envelopeHashAsk,
    signature: signEnvelopeHash(envelopeHashAsk, providerKeypair, t1),
    timestamp_ms: t1,
    agent_id: "provider",
    public_key_b58: providerKeypair.publicKeyB58,
  });

  transcript = addRoundToTranscript(transcript, {
    round_type: "ACCEPT",
    message_hash: sha256Hex(`msg:ACCEPT:${INTENT_ID}`),
    envelope_hash: envelopeHashAccept,
    signature: signEnvelopeHash(envelopeHashAccept, buyerKeypair, t2),
    timestamp_ms: t2,
    agent_id: "buyer",
    public_key_b58: buyerKeypair.publicKeyB58,
  });

  // 3) BEFORE settlement: pre-settlement hash and short form for memo
  const preSettlementHash = computePreSettlementHashV4(transcript);
  const transcriptRootHashShort = preSettlementHash.slice(0, 12);

  (transcript.metadata ??= {} as Record<string, unknown>);
  (transcript.metadata as Record<string, unknown>).pre_settlement_hash = preSettlementHash;

  // 4) settleAndProve uses makeMemoV1 internally with transcriptRootHashShort
  // 5) Call settleAndProve then attach artifact
  const artifact = await settleAndProve({
    config: {
      rpcUrl: process.env.NOBLE_RPC_URL ?? "https://rpc.devnet.noble.xyz",
      chainId: Number(process.env.NOBLE_CHAIN_ID ?? "662532"),
      settlementContract:
        process.env.NOBLE_SETTLEMENT_CONTRACT ?? "0x42A885D0b99Ca98e0A324e3cd259222271bD1570",
      confirmations: Number(process.env.NOBLE_CONFIRMATIONS ?? "1"),
    },
    intentId: INTENT_ID,
    attemptId: ATTEMPT_ID,
    to,
    amountWei,
    transcriptRootHashShort,
  });

  attachSettlementArtifact(transcript, artifact);

  const memo = makeMemoV1({
    intentId: INTENT_ID,
    attemptId: ATTEMPT_ID,
    transcriptRootHashShort,
  });
  (transcript.metadata as Record<string, unknown>).settlement_binding = {
    memo_v1: memo,
    pre_settlement_hash: preSettlementHash,
    pre_settlement_hash_short: transcriptRootHashShort,
    settlement_tx_hash: artifact.tx_hash,
    settlement_contract: artifact.settlement_contract,
  };

  // 6) AFTER attaching: set final_hash (includes metadata/settlement_artifacts; excludes model_context)
  transcript.final_hash = computeTranscriptHashV4(transcript);

  // 7) Write transcript
  const outDir = path.resolve(process.cwd(), OUTPUT_DIR);
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, OUTPUT_FILE);
  fs.writeFileSync(outPath, JSON.stringify(transcript, null, 2), "utf8");

  const zipPath = path.join(outDir, "noble-devnet-demo-pack.zip");

  // 8) Print hashes, tx, and auditor pack command (metadata has pre_settlement_hash + settlement_artifacts)
  console.log("preSettlementHash:", preSettlementHash);
  console.log("transcript.final_hash:", transcript.final_hash);
  console.log("artifact.tx_hash:", artifact.tx_hash);
  console.log("");
  console.log("Transcript path:", outPath);
  console.log(
    "Next: pnpm verifier:build && pnpm -C packages/verifier exec pact-verifier auditor-pack --transcript " +
      outPath +
      " --out " +
      zipPath
  );
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
