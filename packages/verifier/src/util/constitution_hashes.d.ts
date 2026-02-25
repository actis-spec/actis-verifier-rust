/**
 * Accepted Constitution Hashes
 *
 * This module defines the list of accepted constitution hashes that are recognized
 * as standard. Any transcript or auditor pack using a non-standard constitution
 * hash will trigger warnings or failures depending on the verification context.
 */
/**
 * Accepted constitution hashes for constitution/1.0
 *
 * These are SHA-256 hashes of the canonicalized CONSTITUTION_v1.md content.
 * Only hashes in this list are considered standard and safe for production use.
 */
export declare const ACCEPTED_CONSTITUTION_HASHES: readonly string[];
/**
 * Check if a constitution hash is accepted (standard)
 *
 * @param hash - The constitution hash to check
 * @returns true if the hash is in the accepted list, false otherwise
 */
export declare function isAcceptedConstitutionHash(hash: string): boolean;
/**
 * Get the list of accepted constitution hashes
 *
 * @returns Array of accepted hashes
 */
export declare function getAcceptedConstitutionHashes(): readonly string[];
//# sourceMappingURL=constitution_hashes.d.ts.map