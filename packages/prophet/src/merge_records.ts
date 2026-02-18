/**
 * Merge multiple NormalizedOutcomeRecord streams for a single subject (e.g. showcase aggregation).
 * Deterministic: filter to subject, concatenate, sort by occurred_at then evidence_refs.
 * No config knobs; for demo/showcase use only.
 */

import type { NormalizedOutcomeRecord } from "./types.js";

/**
 * Merge multiple arrays of NormalizedOutcomeRecord for one subject into a single
 * deterministically ordered array. Used to build a single Prophet snapshot across
 * multiple runs (e.g. success + policy_abort + timeout) for demo/showcase.
 *
 * @param recordArrays - One array of records per source (e.g. per pack)
 * @param subjectId - Agent subject ID (e.g. first signer); only records with this agent_subject_id are kept
 * @returns Merged records sorted by occurred_at ascending, then by evidence_refs for tie-break
 */
export function mergeNormalizedOutcomeRecordsForSubject(
  recordArrays: NormalizedOutcomeRecord[][],
  subjectId: string
): NormalizedOutcomeRecord[] {
  const merged: NormalizedOutcomeRecord[] = [];
  for (const arr of recordArrays) {
    for (const r of arr) {
      if (r.agent_subject_id === subjectId) {
        merged.push(r);
      }
    }
  }
  merged.sort((a, b) => {
    if (a.occurred_at !== b.occurred_at) return a.occurred_at - b.occurred_at;
    const refsA = a.evidence_refs.join(",");
    const refsB = b.evidence_refs.join(",");
    return refsA.localeCompare(refsB);
  });
  return merged;
}
