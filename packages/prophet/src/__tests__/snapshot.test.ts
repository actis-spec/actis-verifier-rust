/**
 * Unit tests for snapshot.ts – prophet_snapshot_v1 and hashing.
 */

import { describe, it, expect } from "vitest";
import type { NormalizedOutcomeRecord } from "../types.js";
import {
  buildProphetSnapshotV1,
  canonicalSnapshotString,
  computeSnapshotHash,
  prophetSnapshotV1ToJson,
  signSnapshot,
} from "../snapshot.js";

function makeRecord(overrides: Partial<NormalizedOutcomeRecord> = {}): NormalizedOutcomeRecord {
  return {
    agent_subject_id: "agent_a",
    counterparty_subject_id: "agent_b",
    transaction_type: "generic",
    settlement_mode: "stripe",
    sla_tier: "T1",
    value_tier: "small",
    counterparty_class: "buyer",
    occurred_at: 1705312800000,
    actuarial_outcome_category: "SUCCESS",
    fault_attribution: "NO_FAULT",
    evidence_refs: [],
    constitution_version: "constitution/1.0",
    prophet_spec_version: "prophet_v1",
    ...overrides,
  };
}

describe("buildProphetSnapshotV1", () => {
  it("produces schema_version prophet_snapshot_v1 and deterministic contexts order", () => {
    const records: NormalizedOutcomeRecord[] = [
      makeRecord(),
      makeRecord({ counterparty_class: "provider" }),
    ];
    const snapshot = buildProphetSnapshotV1({
      subject_id: "agent_a",
      records,
      generated_from: ["abc123"],
      constitution_version: "constitution/1.0",
    });
    expect(snapshot.schema_version).toBe("prophet_snapshot_v1");
    expect(snapshot.prophet_spec_version).toBeDefined();
    expect(snapshot.constitution_version).toBe("constitution/1.0");
    expect(snapshot.subject_id).toBe("agent_a");
    expect(snapshot.generated_from).toEqual(["abc123"]);
    expect(Array.isArray(snapshot.contexts)).toBe(true);
    for (let i = 1; i < snapshot.contexts.length; i++) {
      const a = snapshot.contexts[i - 1]!;
      const b = snapshot.contexts[i]!;
      const keyCmp = a.context_key_used.localeCompare(b.context_key_used);
      expect(keyCmp <= 0).toBe(true);
      if (keyCmp === 0) expect(a.context_level_used <= b.context_level_used).toBe(true);
    }
  });

  it("with no records still produces L0 prior-only context", () => {
    const snapshot = buildProphetSnapshotV1({
      subject_id: "agent_x",
      records: [],
      generated_from: [],
    });
    expect(snapshot.contexts.length).toBeGreaterThanOrEqual(1);
    expect(snapshot.contexts.some((c) => c.context_key_used === "L0|global")).toBe(true);
  });
});

describe("canonicalSnapshotString and computeSnapshotHash", () => {
  it("canonical string is deterministic", () => {
    const snapshot = buildProphetSnapshotV1({
      subject_id: "a",
      records: [makeRecord()],
      generated_from: ["h1"],
    });
    const s1 = canonicalSnapshotString(snapshot);
    const s2 = canonicalSnapshotString(snapshot);
    expect(s1).toBe(s2);
  });

  it("computeSnapshotHash returns 64-char hex", async () => {
    const snapshot = buildProphetSnapshotV1({
      subject_id: "a",
      records: [makeRecord()],
      generated_from: ["h1"],
    });
    const hash = await computeSnapshotHash(snapshot);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("same snapshot produces same hash", async () => {
    const snapshot = buildProphetSnapshotV1({
      subject_id: "a",
      records: [makeRecord()],
      generated_from: ["h1"],
    });
    const h1 = await computeSnapshotHash(snapshot);
    const h2 = await computeSnapshotHash(snapshot);
    expect(h1).toBe(h2);
  });
});

describe("prophetSnapshotV1ToJson", () => {
  it("output is valid JSON and contains schema_version", () => {
    const snapshot = buildProphetSnapshotV1({
      subject_id: "a",
      records: [makeRecord()],
      generated_from: ["h1"],
    });
    const json = prophetSnapshotV1ToJson(snapshot);
    const parsed = JSON.parse(json);
    expect(parsed.schema_version).toBe("prophet_snapshot_v1");
  });
});

describe("signSnapshot", () => {
  it("placeholder returns empty string", async () => {
    const sig = await signSnapshot("a".repeat(64));
    expect(sig).toBe("");
  });
});
