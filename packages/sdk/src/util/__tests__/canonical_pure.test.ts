/**
 * Tests for stableCanonicalize
 */

import { describe, it, expect } from "vitest";
import { stableCanonicalize } from "../canonical_pure";

describe("stableCanonicalize", () => {
  it("same object with different key order produces identical string", () => {
    const a = { z: 1, a: 2, m: 3 };
    const b = { a: 2, m: 3, z: 1 };
    expect(stableCanonicalize(a)).toBe(stableCanonicalize(b));
    expect(stableCanonicalize(a)).toBe('{"a":2,"m":3,"z":1}');
  });

  it("primitives are JSON stringified", () => {
    expect(stableCanonicalize(null)).toBe("null");
    expect(stableCanonicalize(42)).toBe("42");
    expect(stableCanonicalize("foo")).toBe('"foo"');
    expect(stableCanonicalize(true)).toBe("true");
  });

  it("arrays preserve order", () => {
    expect(stableCanonicalize([3, 1, 2])).toBe("[3,1,2]");
  });

  it("nested objects have keys sorted at each level", () => {
    const obj = { b: { y: 1, x: 2 }, a: 0 };
    expect(stableCanonicalize(obj)).toBe('{"a":0,"b":{"x":2,"y":1}}');
  });
});
