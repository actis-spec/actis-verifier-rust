/**
 * Placeholder test file – Prophet package test scaffolding.
 * Add real tests here or in per-module __tests__ as needed.
 */

import { describe, it, expect } from "vitest";
import { PROPHET_SPEC_VERSION, CONSTITUTION_REQUIRED_VERSION } from "../version.js";
import { extractOutcome } from "../outcome_extractor.js";
import { sortKeys } from "../context_aggregator.js";

describe("Prophet package", () => {
  it("exports spec version and constitution version", () => {
    expect(PROPHET_SPEC_VERSION).toBe("prophet_v1");
    expect(CONSTITUTION_REQUIRED_VERSION).toBe("constitution/1.0");
  });

  it("extractOutcome returns SUCCESS when no failure_event", () => {
    const outcome = extractOutcome({ transcript_id: "t1" });
    expect(outcome).toBe("SUCCESS");
  });

  it("sortKeys returns object with sorted keys", () => {
    const out = sortKeys({ z: 1, a: 2, m: 3 });
    expect(Object.keys(out)).toEqual(["a", "m", "z"]);
  });
});
