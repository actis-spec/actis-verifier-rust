/**
 * Pure canonical JSON (no Node). Used by verify_auditor_pack_core and renderer when sha256Async is provided.
 */
export function stableCanonicalize(obj) {
    if (obj === null || obj === undefined)
        return JSON.stringify(obj);
    if (typeof obj === "string" || typeof obj === "number" || typeof obj === "boolean")
        return JSON.stringify(obj);
    if (Array.isArray(obj)) {
        const items = obj.map((item) => stableCanonicalize(item));
        return `[${items.join(",")}]`;
    }
    if (typeof obj === "object") {
        const keys = Object.keys(obj).sort();
        const pairs = keys.map((key) => {
            const value = obj[key];
            return `${JSON.stringify(key)}:${stableCanonicalize(value)}`;
        });
        return `{${pairs.join(",")}}`;
    }
    return JSON.stringify(obj);
}
//# sourceMappingURL=canonical_pure.js.map