/**
 * Tests for Ed25519 signing utilities (signatures accepted by replay verifier).
 */

import { describe, it, expect } from "vitest";
import {
  generateEd25519Keypair,
  signEnvelopeHash,
  attachSignatureToRound,
} from "../signing";
import { verifySignature } from "../replay";
import type { TranscriptRound } from "../replay";

describe("signing", () => {
  it("generateEd25519Keypair returns base58 public and secret keys", () => {
    const kp = generateEd25519Keypair();
    expect(typeof kp.publicKeyB58).toBe("string");
    expect(typeof kp.secretKeyB58).toBe("string");
    expect(kp.publicKeyB58.length).toBeGreaterThan(0);
    expect(kp.secretKeyB58.length).toBeGreaterThan(0);
  });

  it("signEnvelopeHash produces a signature that replay verifySignature accepts", () => {
    const kp = generateEd25519Keypair();
    const envelopeHashHex = "a".repeat(64);
    const signedAtMs = 1700000000000;
    const sig = signEnvelopeHash(envelopeHashHex, kp, signedAtMs);

    expect(sig.signer_public_key_b58).toBe(kp.publicKeyB58);
    expect(sig.signed_at_ms).toBe(signedAtMs);
    expect(sig.scheme).toBe("ed25519");

    const ok = verifySignature(envelopeHashHex, sig, kp.publicKeyB58);
    expect(ok).toBe(true);
  });

  it("attachSignatureToRound produces a round that replay verifier accepts", () => {
    const kp = generateEd25519Keypair();
    const envelopeHashHex = "b".repeat(64);
    const round: TranscriptRound = {
      round_number: 0,
      round_type: "INTENT",
      message_hash: "sha256:msg0",
      envelope_hash: envelopeHashHex,
      signature: {
        signer_public_key_b58: "",
        signature_b58: "",
        signed_at_ms: 0,
        scheme: "ed25519",
      },
      timestamp_ms: 1700000000000,
      previous_round_hash: "0".repeat(64),
      round_hash: "c".repeat(64),
      agent_id: "",
      public_key_b58: "",
    };

    attachSignatureToRound(round, kp, "test-agent");

    expect(round.public_key_b58).toBe(kp.publicKeyB58);
    expect(round.agent_id).toBe("test-agent");
    const ok = verifySignature(round.envelope_hash, round.signature, round.public_key_b58);
    expect(ok).toBe(true);
  });
});
