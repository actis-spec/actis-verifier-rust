/**
 * Unit tests for derived/outcome_events.json schema validation (pact_outcome_events_pack/1.0).
 */

import { describe, it, expect } from "vitest";
import { validateOutcomeEventsPack } from "../../verify_auditor_pack_core.js";

describe("validateOutcomeEventsPack", () => {
  it("returns null for valid pact_outcome_events_pack/1.0", () => {
    const valid = JSON.stringify({
      schema_version: "pact_outcome_events_pack/1.0",
      transcript_id: "transcript-abc",
      events: [
        {
          event_type: "delivery_verified",
          timestamp_ms: 1000000002000,
          ref: "transcript-abc",
          subject: "api:weather:nyc",
        },
      ],
    });
    expect(validateOutcomeEventsPack(valid)).toBeNull();
  });

  it("returns null for legacy outcome_events (skipped validation)", () => {
    const legacy = JSON.stringify({
      version: "outcome_events/1.0",
      transcript_id: "transcript-abc",
      events: [{ type: "delivery_verified", at_ms: 1000, ref: "transcript-abc" }],
    });
    expect(validateOutcomeEventsPack(legacy)).toBeNull();
  });

  it("returns error for invalid JSON", () => {
    expect(validateOutcomeEventsPack("not json")).toContain("invalid JSON");
  });

  it("returns error when schema_version is pact_outcome_events_pack/1.0 but event missing event_type", () => {
    const bad = JSON.stringify({
      schema_version: "pact_outcome_events_pack/1.0",
      events: [{ timestamp_ms: 1000, ref: "t-1" }],
    });
    expect(validateOutcomeEventsPack(bad)).toContain("event_type");
  });

  it("returns error when schema_version is pact_outcome_events_pack/1.0 but event missing ref", () => {
    const bad = JSON.stringify({
      schema_version: "pact_outcome_events_pack/1.0",
      events: [{ event_type: "delivery_verified", timestamp_ms: 1000 }],
    });
    expect(validateOutcomeEventsPack(bad)).toContain("ref");
  });
});
