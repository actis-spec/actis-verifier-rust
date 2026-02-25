/**
 * Load Constitution v1 from filesystem (Node only).
 * Used by CLI; not loaded when viewer passes constitutionContent + sha256Async.
 */
/** Resolve path to CONSTITUTION_v1.md (for reading content). */
export declare function getConstitutionPath(constitutionPath?: string): string;
/** Read raw constitution content (for verify_auditor_pack_core and tests). */
export declare function getConstitutionContent(constitutionPath?: string): string;
/** Alias for tests: standard constitution content from canonical path. */
export declare const getStandardConstitutionContent: typeof getConstitutionContent;
export declare function loadConstitution(constitutionPath?: string): {
    version: "constitution/1.0";
    hash: string;
};
//# sourceMappingURL=load_constitution_node.d.ts.map