/**
 * Transcript signer extraction (no Node deps).
 * Used by verify_auditor_pack_core so the core can be bundled for browser without pulling in canonical.js (node:crypto).
 */
/**
 * Get the canonical signer key from a round.
 */
export function getRoundSignerKey(round) {
    if (round.signature?.signer_public_key_b58) {
        return round.signature.signer_public_key_b58;
    }
    if (round.public_key_b58) {
        return round.public_key_b58;
    }
    return null;
}
/**
 * Get all unique signer keys from a transcript (sorted lexicographically).
 */
export function getTranscriptSigners(transcript) {
    const signerSet = new Set();
    for (const round of transcript.rounds) {
        const signerKey = getRoundSignerKey(round);
        if (signerKey) {
            signerSet.add(signerKey);
        }
    }
    return Array.from(signerSet).sort();
}
//# sourceMappingURL=passport_v1_signers.js.map