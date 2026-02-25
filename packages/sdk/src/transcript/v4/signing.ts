/**
 * Ed25519 signing utilities for v4 transcript rounds.
 * Signatures are verified by replay (verifySignature in replay.ts).
 */

import bs58 from "bs58";
import nacl from "tweetnacl";
import type { Signature, TranscriptRound } from "./replay";

export type Ed25519Keypair = {
  publicKeyB58: string;
  secretKeyB58: string;
};

/**
 * Generate a new Ed25519 keypair; keys are base58-encoded.
 */
export function generateEd25519Keypair(): Ed25519Keypair {
  const kp = nacl.sign.keyPair();
  return {
    publicKeyB58: bs58.encode(kp.publicKey),
    secretKeyB58: bs58.encode(kp.secretKey),
  };
}

/**
 * Sign an envelope hash (32-byte hex string) with the keypair; returns a Signature
 * in the shape expected by replay verification.
 */
export function signEnvelopeHash(
  envelopeHashHex: string,
  keypair: Ed25519Keypair,
  signedAtMs: number
): Signature {
  const hashBytes = Buffer.from(envelopeHashHex, "hex");
  const secretKeyBytes = new Uint8Array(bs58.decode(keypair.secretKeyB58));
  const sigBytes = nacl.sign.detached(hashBytes, secretKeyBytes);
  return {
    signer_public_key_b58: keypair.publicKeyB58,
    signature_b58: bs58.encode(sigBytes),
    signed_at_ms: signedAtMs,
    scheme: "ed25519",
  };
}

/**
 * Attach signature and public key to a round (mutates the round and returns it).
 */
export function attachSignatureToRound(
  round: TranscriptRound,
  keypair: Ed25519Keypair,
  agentId: string
): TranscriptRound {
  round.public_key_b58 = keypair.publicKeyB58;
  round.agent_id = agentId;
  round.signature = signEnvelopeHash(round.envelope_hash, keypair, round.timestamp_ms);
  return round;
}
