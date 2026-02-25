/**
 * Unit tests for makeMemoV1 (PACT:v4 format, 180-char limit).
 */

import { describe, it, expect } from "vitest";
import { makeMemoV1, MEMO_MAX_LENGTH } from "../memo.js";

describe("makeMemoV1", () => {
  it("produces PACT:v4;intent=...;attempt=... when h omitted", () => {
    const memo = makeMemoV1({
      intentId: "i1",
      attemptId: "a1",
    });
    expect(memo).toBe("PACT:v4;intent=i1;attempt=a1");
  });

  it("includes ;h= when transcriptRootHashShort provided", () => {
    const memo = makeMemoV1({
      intentId: "i1",
      attemptId: "a1",
      transcriptRootHashShort: "abc",
    });
    expect(memo).toBe("PACT:v4;intent=i1;attempt=a1;h=abc");
  });

  it("throws when memo length exceeds MEMO_MAX_LENGTH", () => {
    const long = "x".repeat(200);
    expect(() =>
      makeMemoV1({
        intentId: long,
        attemptId: "a1",
      })
    ).toThrow(`exceeds maximum ${MEMO_MAX_LENGTH}`);
  });

  it("accepts memo at or under MEMO_MAX_LENGTH", () => {
    const prefixLen = "PACT:v4;intent=;attempt=;h=".length;
    const h = "y".repeat(Math.max(0, MEMO_MAX_LENGTH - prefixLen));
    const memo = makeMemoV1({
      intentId: "",
      attemptId: "",
      transcriptRootHashShort: h,
    });
    expect(memo.length).toBeLessThanOrEqual(MEMO_MAX_LENGTH);
  });
});
