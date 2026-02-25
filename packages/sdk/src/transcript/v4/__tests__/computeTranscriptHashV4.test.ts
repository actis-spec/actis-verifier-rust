/**
 * Tests for computeTranscriptHashV4, computePreSettlementHashV4, and shortHash12
 */

import { describe, it, expect } from "vitest";
import { createTranscriptV4, addRoundToTranscript, attachSettlementArtifact } from "../transcript";
import { computeTranscriptHashV4, computePreSettlementHashV4, shortHash12 } from "../replay";
import type { TranscriptV4 } from "../replay";

const DUMMY_ROUND = {
  round_type: "INTENT" as const,
  message_hash: "sha256:demo:msg0",
  envelope_hash: "sha256:demo:envelope0",
  signature: {
    signer_public_key_b58: "sha256:demo:pubkey",
    signature_b58: "sha256:demo:sig",
    signed_at_ms: 1000,
    scheme: "ed25519" as const,
  },
  timestamp_ms: 1000,
  agent_id: "buyer",
  public_key_b58: "sha256:demo:pubkey",
};

function transcriptWithOneRound(): TranscriptV4 {
  const t = createTranscriptV4({
    intent_id: "test-intent",
    intent_type: "api.procurement",
    created_at_ms: 1000,
    policy_hash: "sha256:demo:policy",
    strategy_hash: "sha256:demo:strategy",
    identity_snapshot_hash: "sha256:demo:identity",
  });
  return addRoundToTranscript(t, DUMMY_ROUND);
}

describe("computeTranscriptHashV4", () => {
  it("returns stable deterministic value for same transcript", () => {
    const transcript = transcriptWithOneRound();
    const h1 = computeTranscriptHashV4(transcript);
    const h2 = computeTranscriptHashV4(transcript);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
  });

  it("changing model_context does NOT change computed hash", () => {
    const transcript = transcriptWithOneRound();
    const hashWithout = computeTranscriptHashV4(transcript);

    const withModelA = { ...transcript, model_context: { model_id: "model-a" } };
    const withModelB = { ...transcript, model_context: { model_id: "model-b", deployment_hash: "xyz" } };

    expect(computeTranscriptHashV4(withModelA)).toBe(hashWithout);
    expect(computeTranscriptHashV4(withModelB)).toBe(hashWithout);
  });

  it("adding final_hash does NOT change computed hash (excluded from input)", () => {
    const transcript = transcriptWithOneRound();
    const hashWithout = computeTranscriptHashV4(transcript);

    const withFinalHash = { ...transcript, final_hash: "anotherhex123" };
    expect(computeTranscriptHashV4(withFinalHash)).toBe(hashWithout);
  });
});

describe("computePreSettlementHashV4", () => {
  it("adding metadata.settlement_artifacts changes computeTranscriptHashV4 but NOT computePreSettlementHashV4", () => {
    const transcript = transcriptWithOneRound();
    const preHashNoArtifacts = computePreSettlementHashV4(transcript);
    const fullHashNoArtifacts = computeTranscriptHashV4(transcript);

    const withArtifacts = {
      ...transcript,
      metadata: { ...transcript.metadata, settlement_artifacts: [{ tx_hash: "0xabc", kind: "noble" }] },
    };
    const preHashWithArtifacts = computePreSettlementHashV4(withArtifacts);
    const fullHashWithArtifacts = computeTranscriptHashV4(withArtifacts);

    expect(fullHashNoArtifacts).not.toBe(fullHashWithArtifacts);
    expect(preHashNoArtifacts).toBe(preHashWithArtifacts);
  });

  it("model_context changes do not affect computePreSettlementHashV4", () => {
    const transcript = transcriptWithOneRound();
    const h = computePreSettlementHashV4(transcript);

    const withModel = { ...transcript, model_context: { model_id: "model-x" } };
    expect(computePreSettlementHashV4(withModel)).toBe(h);
  });
});

describe("pre_settlement_hash in metadata with settlement_artifacts", () => {
  it("persists pre_settlement_hash; pre-settlement hash unchanged after attach; final hash changes", () => {
    const transcript = transcriptWithOneRound();
    const preSettlementHash = computePreSettlementHashV4(transcript);

    (transcript.metadata ??= {} as Record<string, unknown>);
    (transcript.metadata as Record<string, unknown>).pre_settlement_hash = preSettlementHash;

    const hashBeforeArtifacts = computeTranscriptHashV4(transcript);

    const dummyArtifact = { kind: "noble_evm_settlement" as const, tx_hash: "0xabc", chain_id: 662532 };
    attachSettlementArtifact(transcript, dummyArtifact);

    expect((transcript.metadata as Record<string, unknown>).pre_settlement_hash).toBe(preSettlementHash);
    expect(computePreSettlementHashV4(transcript)).toBe(preSettlementHash);
    expect(computeTranscriptHashV4(transcript)).not.toBe(hashBeforeArtifacts);
  });
});

describe("shortHash12", () => {
  it("returns first 12 characters of hex string", () => {
    const hex = "a1b2c3d4e5f6789012345678901234567890abcdef";
    expect(shortHash12(hex)).toBe("a1b2c3d4e5f6");
    expect(shortHash12(hex).length).toBe(12);
  });

  it("handles short string", () => {
    expect(shortHash12("abc")).toBe("abc");
  });
});
