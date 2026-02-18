/**
 * Unit tests for DISPUTE mapping (Appendix P §4.4.1 trigger order).
 * Ensures extractOutcome returns DISPUTE only when triggers (a)→(b)→(c) fire in order; else not DISPUTE.
 */

import { describe, it, expect } from "vitest";
import {
  extractOutcome,
  type TranscriptLike,
  type JudgmentLike,
  type OutcomeEventsLike,
} from "../outcome_extractor.js";

/** Minimal transcript: no failure_event, no arbiter_decision_ref (unless overridden). */
function baseTranscript(overrides: Partial<TranscriptLike> = {}): TranscriptLike {
  return {
    transcript_id: "t-demo",
    transcript_version: "4.0",
    ...overrides,
  };
}

/** Minimal judgment: no dispute/arbiter text (unless overridden). */
function baseJudgment(overrides: Partial<JudgmentLike> = {}): JudgmentLike {
  return { version: "dbl/2.0", ...overrides };
}

/** Minimal outcome_events: empty or with given events. */
function outcomeEvents(events: OutcomeEventsLike["events"] = []): OutcomeEventsLike {
  return { events: events ?? [] };
}

describe("DISPUTE mapping (trigger order)", () => {
  describe("Trigger (a): outcome_events contains DISPUTE category or dispute-like event_type/type", () => {
    it("returns DISPUTE when an event has outcome_category === DISPUTE", () => {
      const transcript = baseTranscript();
      const judgment = baseJudgment();
      const events = outcomeEvents([
        { event_type: "delivery_verified", outcome_category: "DISPUTE", ref: "t-demo", timestamp_ms: 1 },
      ]);
      expect(extractOutcome(transcript, judgment, events)).toBe("DISPUTE");
    });

    it("returns DISPUTE when an event has dispute-like event_type (dispute_resolved)", () => {
      const transcript = baseTranscript();
      const judgment = baseJudgment();
      const events = outcomeEvents([
        { event_type: "dispute_resolved", ref: "t-demo", timestamp_ms: 1 },
      ]);
      expect(extractOutcome(transcript, judgment, events)).toBe("DISPUTE");
    });

    it("returns DISPUTE when an event has dispute-like type (legacy shape)", () => {
      const transcript = baseTranscript();
      const judgment = baseJudgment();
      const events = outcomeEvents([
        { type: "dispute_opened", ref: "t-demo", at_ms: 1 },
      ]);
      expect(extractOutcome(transcript, judgment, events)).toBe("DISPUTE");
    });

    it("trigger (a) wins over (b) and (c): DISPUTE even with arbiter_decision_ref and judgment text", () => {
      const transcript = baseTranscript({ arbiter_decision_ref: "arb-1" });
      const judgment = baseJudgment({ recommendation: "arbiter ruled", notes: "dispute" });
      const events = outcomeEvents([
        { event_type: "delivery_verified", outcome_category: "DISPUTE", ref: "t-demo", timestamp_ms: 1 },
      ]);
      expect(extractOutcome(transcript, judgment, events)).toBe("DISPUTE");
    });
  });

  describe("Trigger (b): transcript has arbiter_decision_ref (no outcome_events DISPUTE)", () => {
    it("returns DISPUTE when arbiter_decision_ref is non-empty and no (a)", () => {
      const transcript = baseTranscript({ arbiter_decision_ref: "some-ref" });
      const judgment = baseJudgment();
      const events = outcomeEvents([
        { event_type: "delivery_verified", ref: "t-demo", timestamp_ms: 1 },
      ]);
      expect(extractOutcome(transcript, judgment, events)).toBe("DISPUTE");
    });

    it("returns DISPUTE when arbiter_decision_ref set and outcome_events empty", () => {
      const transcript = baseTranscript({ arbiter_decision_ref: "arb-123" });
      expect(extractOutcome(transcript, null, null)).toBe("DISPUTE");
    });

    it("trigger (b) wins over (c): DISPUTE when arbiter_decision_ref set and judgment has dispute text", () => {
      const transcript = baseTranscript({ arbiter_decision_ref: "ref" });
      const judgment = baseJudgment({ notes: "arbiter involved" });
      expect(extractOutcome(transcript, judgment, outcomeEvents())).toBe("DISPUTE");
    });

    it("not DISPUTE when arbiter_decision_ref is null or empty", () => {
      const transcriptNull = baseTranscript({ arbiter_decision_ref: null });
      const transcriptEmpty = baseTranscript({ arbiter_decision_ref: "" });
      const judgment = baseJudgment();
      expect(extractOutcome(transcriptNull, judgment, null)).toBe("SUCCESS");
      expect(extractOutcome(transcriptEmpty, judgment, null)).toBe("SUCCESS");
    });
  });

  describe("Trigger (c): judgment recommendation or notes contains dispute/arbiter (no (a),(b))", () => {
    it("returns DISPUTE when recommendation contains 'dispute'", () => {
      const transcript = baseTranscript();
      const judgment = baseJudgment({ recommendation: "Escalate to dispute process" });
      expect(extractOutcome(transcript, judgment, null)).toBe("DISPUTE");
    });

    it("returns DISPUTE when notes contain 'arbiter'", () => {
      const transcript = baseTranscript();
      const judgment = baseJudgment({ notes: "Referred to arbiter for resolution" });
      expect(extractOutcome(transcript, judgment, null)).toBe("DISPUTE");
    });

    it("returns DISPUTE when recommendation contains 'arbiter' (case-insensitive)", () => {
      const transcript = baseTranscript();
      const judgment = baseJudgment({ recommendation: "ARBITER decision pending" });
      expect(extractOutcome(transcript, judgment, null)).toBe("DISPUTE");
    });

    it("not DISPUTE when judgment has no recommendation/notes or no dispute/arbiter substring", () => {
      const transcript = baseTranscript();
      expect(extractOutcome(transcript, baseJudgment(), null)).toBe("SUCCESS");
      expect(extractOutcome(transcript, baseJudgment({ recommendation: "Approved" }), null)).toBe("SUCCESS");
    });
  });

  describe("Trigger (d): none of (a),(b),(c) -> not DISPUTE", () => {
    it("returns SUCCESS when no failure, no outcome_events DISPUTE, no arbiter_ref, no dispute in judgment", () => {
      const transcript = baseTranscript();
      const judgment = baseJudgment();
      const events = outcomeEvents([{ event_type: "delivery_verified", ref: "t-demo", timestamp_ms: 1 }]);
      expect(extractOutcome(transcript, judgment, events)).toBe("SUCCESS");
    });

    it("returns POLICY_ABORT (or other non-DISPUTE) when failure_event set but no dispute triggers", () => {
      const transcript = baseTranscript({
        failure_event: { code: "PACT-404", stage: "intent" },
      });
      const judgment = baseJudgment({ failureCode: "PACT-404" });
      expect(extractOutcome(transcript, judgment, null)).toBe("POLICY_ABORT");
    });
  });
});
