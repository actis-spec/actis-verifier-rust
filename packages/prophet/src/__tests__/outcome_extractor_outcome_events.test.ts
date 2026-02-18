/**
 * Unit tests for outcome_events parsing (parseOutcomeEventsFromBundle) – schema-conformant and graceful fallback.
 */

import { describe, it, expect } from "vitest";
import { parseOutcomeEventsFromBundle } from "../outcome_extractor.js";

describe("parseOutcomeEventsFromBundle", () => {
  it("returns object for valid pact_outcome_events_pack/1.0", () => {
    const valid = {
      schema_version: "pact_outcome_events_pack/1.0",
      transcript_id: "transcript-abc",
      events: [
        { event_type: "delivery_verified", timestamp_ms: 1000, ref: "transcript-abc" },
      ],
    };
    const result = parseOutcomeEventsFromBundle(valid);
    expect(result).not.toBeNull();
    expect(result?.schema_version).toBe("pact_outcome_events_pack/1.0");
    expect(result?.events).toHaveLength(1);
    expect(result?.events?.[0]?.event_type).toBe("delivery_verified");
  });

  it("returns null for invalid structure (missing events array)", () => {
    expect(parseOutcomeEventsFromBundle({ schema_version: "pact_outcome_events_pack/1.0" })).toBeNull();
    expect(parseOutcomeEventsFromBundle({ schema_version: "pact_outcome_events_pack/1.0", events: null })).toBeNull();
  });

  it("returns null for pact_outcome_events_pack/1.0 with event missing ref", () => {
    const bad = {
      schema_version: "pact_outcome_events_pack/1.0",
      events: [{ event_type: "x", timestamp_ms: 1 }],
    };
    expect(parseOutcomeEventsFromBundle(bad)).toBeNull();
  });

  it("returns object for legacy shape (version + type/at_ms) and null for invalid JSON string", () => {
    const legacy = { version: "outcome_events/1.0", events: [{ type: "y", at_ms: 2, ref: "t" }] };
    expect(parseOutcomeEventsFromBundle(legacy)).not.toBeNull();
    expect(parseOutcomeEventsFromBundle("not json")).toBeNull();
  });
});
