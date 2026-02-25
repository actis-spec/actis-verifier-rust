/**
 * Tests for attachSettlementArtifact
 */

import { describe, it, expect } from "vitest";
import { attachSettlementArtifact, createTranscriptV4 } from "../transcript";
import type { TranscriptV4 } from "../replay";

describe("attachSettlementArtifact", () => {
  const fakeArtifact = { kind: "noble_evm_settlement", tx_hash: "0xabc", chain_id: 662532 };

  it("creates metadata and settlement_artifacts when missing", () => {
    const transcript = createTranscriptV4({
      intent_id: "i1",
      intent_type: "api.procurement",
      created_at_ms: 1000,
      policy_hash: "ph",
    });
    expect(transcript.metadata).toBeUndefined();

    const out = attachSettlementArtifact(transcript, fakeArtifact);

    expect(out).toBe(transcript);
    expect(transcript.metadata).toBeDefined();
    expect(Array.isArray(transcript.metadata!.settlement_artifacts)).toBe(true);
    expect((transcript.metadata as { settlement_artifacts: unknown[] }).settlement_artifacts).toHaveLength(1);
    expect((transcript.metadata as { settlement_artifacts: unknown[] }).settlement_artifacts[0]).toEqual(fakeArtifact);
  });

  it("appends to existing settlement_artifacts array", () => {
    const transcript = createTranscriptV4({
      intent_id: "i2",
      intent_type: "api.procurement",
      created_at_ms: 2000,
      policy_hash: "ph2",
    });
    attachSettlementArtifact(transcript, fakeArtifact);
    const second = { kind: "other", id: "2" };
    attachSettlementArtifact(transcript, second);

    const arr = (transcript.metadata as { settlement_artifacts: unknown[] }).settlement_artifacts;
    expect(arr).toHaveLength(2);
    expect(arr[0]).toEqual(fakeArtifact);
    expect(arr[1]).toEqual(second);
  });

  it("initializes settlement_artifacts when metadata exists but array is missing", () => {
    const transcript: TranscriptV4 = {
      ...createTranscriptV4({
        intent_id: "i3",
        intent_type: "api.procurement",
        created_at_ms: 3000,
        policy_hash: "ph3",
      }),
      metadata: { audit_tier: "T2" },
    };

    attachSettlementArtifact(transcript, fakeArtifact);

    expect(transcript.metadata!.settlement_artifacts).toBeDefined();
    expect((transcript.metadata as { settlement_artifacts: unknown[] }).settlement_artifacts).toHaveLength(1);
    expect((transcript.metadata as { audit_tier: string }).audit_tier).toBe("T2");
  });

  it("returns the same transcript reference", () => {
    const transcript = createTranscriptV4({
      intent_id: "i4",
      intent_type: "api.procurement",
      created_at_ms: 4000,
      policy_hash: "ph4",
    });
    const out = attachSettlementArtifact(transcript, fakeArtifact);
    expect(out).toBe(transcript);
  });
});
