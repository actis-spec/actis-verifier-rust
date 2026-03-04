/**
 * Pure auditor pack verification (no Node deps).
 * Same logic as pact-verifier auditor-pack-verify; accepts zip bytes and injectable sha256 + constitution.
 * Used by CLI (Node sha256) and evidence-viewer (WebCrypto).
 */

import JSZip from "jszip";
import type { TranscriptV4 } from "./util/transcript_types.js";
import { stableCanonicalize } from "./util/canonical_pure.js";
import { renderGCView } from "./gc_view/renderer.js";
import { resolveBlameV1 } from "./dbl/blame_resolver_v1.js";
import { stripNondeterministic, generateInsurerSummary } from "./auditor_pack_verify_shared.js";
import { isAcceptedConstitutionHash, getAcceptedConstitutionHashes } from "./util/constitution_hashes.js";
import type { ProphetContextResult, ProphetSnapshotV1 } from "@pact/prophet";
import {
  buildProphetSnapshotV1,
  canonicalSnapshotString,
  extractNormalizedOutcomesFromTranscriptBundle,
  mergeNormalizedOutcomeRecordsForSubject,
  NUMERIC_TOLERANCE,
} from "@pact/prophet";
import { getTranscriptSigners } from "./util/passport_v1_signers.js";

const PACKAGE_VERSION = "auditor_pack_verify/1.0";
const VERIFIER_VERSION = "0.2.1";

const REQUIRED_FILES = [
  "checksums.sha256",
  "manifest.json",
  "input/transcript.json",
  "derived/gc_view.json",
  "derived/judgment.json",
  "derived/insurer_summary.json",
];

/** Expected constitution paths (primary first, optional/ACTIS fallbacks). Match against normalized names. */
const CONSTITUTION_CANDIDATE_PATHS = [
  "optional/pact/constitution/CONSTITUTION_v1.md",
  "constitution/CONSTITUTION_v1.md",
  "CONSTITUTION_v1.md",
  "don/constitution/PACT_CONSTITUTION_V1.md",
];

/**
 * Normalize a zip entry name for consistent lookup:
 * - \ → /
 * - strip leading ./
 */
function normalizeZipEntryName(name: string): string {
  let n = name.replace(/\\/g, "/");
  n = n.replace(/^\.\/+/, "");
  return n;
}

/**
 * Build a map from normalized entry name to zip file object (excludes directories).
 */
function buildNormalizedFileMap(zip: JSZip): Map<string, JSZip.JSZipObject> {
  const map = new Map<string, JSZip.JSZipObject>();
  zip.forEach((relativePath, file) => {
    if (file.dir) return;
    const normalized = normalizeZipEntryName(relativePath);
    map.set(normalized, file);
  });
  return map;
}

function getFileByNormalizedName(
  map: Map<string, JSZip.JSZipObject>,
  path: string
): JSZip.JSZipObject | undefined {
  return map.get(normalizeZipEntryName(path));
}

/** Get required file by legacy path or optional/pact/ path (ACTIS layout). */
function getRequiredFile(
  map: Map<string, JSZip.JSZipObject>,
  path: string
): JSZip.JSZipObject | undefined {
  return (
    getFileByNormalizedName(map, path) ??
    (path.startsWith("derived/") ? getFileByNormalizedName(map, "optional/pact/" + path) : undefined)
  );
}

/** Get required file and the actual path (key) used in the pack, for mismatch messages. */
function getRequiredFileWithPath(
  map: Map<string, JSZip.JSZipObject>,
  path: string
): { file: JSZip.JSZipObject; path: string } | undefined {
  const file = getFileByNormalizedName(map, path);
  if (file) return { file, path };
  if (path.startsWith("derived/")) {
    const alt = "optional/pact/" + path;
    const altFile = getFileByNormalizedName(map, alt);
    if (altFile) return { file: altFile, path: alt };
  }
  return undefined;
}

/**
 * Validate derived/outcome_events.json when schema_version is pact_outcome_events_pack/1.0.
 * Legacy (e.g. outcome_events/1.0) is not validated. Returns null if valid or skipped, or an error message if invalid.
 */
export function validateOutcomeEventsPack(content: string): string | null {
  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch {
    return "derived/outcome_events.json: invalid JSON";
  }
  if (data == null || typeof data !== "object" || Array.isArray(data)) {
    return "derived/outcome_events.json: root must be an object";
  }
  const obj = data as Record<string, unknown>;
  if (obj.schema_version !== "pact_outcome_events_pack/1.0") {
    return null;
  }
  if (!Array.isArray(obj.events)) {
    return "derived/outcome_events.json: events must be an array";
  }
  for (let i = 0; i < obj.events.length; i++) {
    const e = obj.events[i];
    if (e == null || typeof e !== "object" || Array.isArray(e)) {
      return `derived/outcome_events.json: events[${i}] must be an object`;
    }
    const ev = e as Record<string, unknown>;
    if (typeof ev.event_type !== "string" || ev.event_type.length === 0) {
      return `derived/outcome_events.json: events[${i}].event_type required (non-empty string)`;
    }
    if (typeof ev.timestamp_ms !== "number") {
      return `derived/outcome_events.json: events[${i}].timestamp_ms required (number)`;
    }
    if (typeof ev.ref !== "string") {
      return `derived/outcome_events.json: events[${i}].ref required (string)`;
    }
  }
  return null;
}

function getConstitutionFile(
  map: Map<string, JSZip.JSZipObject>
): JSZip.JSZipObject | undefined {
  for (const candidate of CONSTITUTION_CANDIDATE_PATHS) {
    const normalized = normalizeZipEntryName(candidate);
    const file = map.get(normalized);
    if (file) return file;
  }
  return undefined;
}

/** Exported for use by insurer_summary and other callers that read constitution from a zip. */
export function findConstitutionInZip(zip: JSZip): JSZip.JSZipObject | undefined {
  return getConstitutionFile(buildNormalizedFileMap(zip));
}

/**
 * Build outcome_events for a single transcript from gcView (same logic as auditor_pack). Pure, no I/O.
 */
function buildOutcomeEventsFromGcView(
  transcript: TranscriptV4,
  gcView: { executive_summary?: { status?: string } }
): Record<string, unknown> | null {
  const status = gcView.executive_summary?.status;
  if (status !== "COMPLETED") return null;
  const lastTs = transcript.rounds[transcript.rounds.length - 1]?.timestamp_ms ?? 0;
  if (transcript.intent_type === "art.acquisition") {
    return {
      schema_version: "pact_outcome_events_pack/1.0",
      transcript_id: transcript.transcript_id,
      events: [
        { event_type: "authenticity_confirmed", timestamp_ms: lastTs + 90_000, ref: transcript.transcript_id, subject: "ArtworkX" },
      ],
    };
  }
  if (transcript.intent_type === "api.procurement") {
    return {
      schema_version: "pact_outcome_events_pack/1.0",
      transcript_id: transcript.transcript_id,
      events: [
        { event_type: "delivery_verified", timestamp_ms: lastTs, ref: transcript.transcript_id, subject: "api:weather:nyc" },
      ],
    };
  }
  return null;
}

export interface VerifyReport {
  version: string;
  ok: boolean;
  checksums_ok: boolean;
  recompute_ok: boolean;
  mismatches: string[];
  tool_version: string;
  /** Prophet snapshot (when derived/prophet_snapshot_v1.json present). Always set. */
  prophet_present: boolean;
  prophet_schema_ok?: boolean;
  prophet_hash_ok?: boolean;
  prophet_spotcheck_ok?: boolean;
  /** One-line summary from snapshot (contexts, max_level, drift_warnings). */
  prophet_ok_summary?: string;
  /** Human-readable Prophet verification lines for display. Always set. */
  prophet_lines: string[];
}

export interface VerifyAuditorPackOptions {
  /** Async SHA-256 (string or Uint8Array -> hex). Required for browser/runtime-agnostic. */
  sha256Async: (data: string | Uint8Array) => Promise<string>;
  /** Standard constitution content (canonicalized in-core). Required for recompute. */
  standardConstitutionContent: string;
  allowNonstandard?: boolean;
}

/** Result of verifyAuditorPackFromBytesWithProphet: report plus recomputed Prophet snapshot (when verification reached bundle). */
export interface VerifyReportWithProphet {
  report: VerifyReport;
  /** Recomputed from pack transcript + judgment + outcome_events; null if verification failed before bundle. */
  prophetSnapshot: ProphetSnapshotV1 | null;
  /** Hash of canonical snapshot; null when prophetSnapshot is null. */
  prophetSnapshotHash: string | null;
}

function canonicalizeConstitution(content: string): string {
  return content
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n");
}

/**
 * Internal: verify pack and optionally return recomputed Prophet snapshot.
 * Returns report plus prophetSnapshot/prophetSnapshotHash when verification reached bundle.
 */
async function verifyAuditorPackFromBytesInternal(
  zipBytes: Uint8Array,
  options: VerifyAuditorPackOptions
): Promise<VerifyReportWithProphet> {
  const early = (r: VerifyReport): VerifyReportWithProphet =>
    ({ report: r, prophetSnapshot: null, prophetSnapshotHash: null });
  const report: VerifyReport = {
    version: PACKAGE_VERSION,
    ok: false,
    checksums_ok: false,
    recompute_ok: false,
    mismatches: [],
    tool_version: `@pact/verifier ${VERIFIER_VERSION}`,
    prophet_present: false,
    prophet_lines: ["Prophet: absent"],
  };

  const { sha256Async, standardConstitutionContent, allowNonstandard = false } = options;
  const canonicalConstitution = canonicalizeConstitution(standardConstitutionContent);

  try {
    const zip = await JSZip.loadAsync(zipBytes);
    const fileMap = buildNormalizedFileMap(zip);

    const missingFiles: string[] = [];
    for (const requiredFile of REQUIRED_FILES) {
      if (!getRequiredFile(fileMap, requiredFile)) missingFiles.push(requiredFile);
    }
    const constitutionFile = getConstitutionFile(fileMap);
    if (!constitutionFile) {
      const normalizedNames = Array.from(fileMap.keys());
      const sample = normalizedNames.slice(0, 30);
      report.mismatches.push(
        `Missing constitution in ZIP. Expected (in order): ${CONSTITUTION_CANDIDATE_PATHS.join(", ")}. ZIP entry names (first ${sample.length}): ${sample.join(", ") || "(none)"}`
      );
    }
    if (missingFiles.length > 0) {
      report.mismatches.push(`Missing required files: ${missingFiles.join(", ")}`);
    }
    if (missingFiles.length > 0 || !constitutionFile) {
      return early(report);
    }

    const checksumsFile = getFileByNormalizedName(fileMap, "checksums.sha256")!;
    const checksumsContent = await checksumsFile.async("string");
    const checksumLines = checksumsContent.trim().split("\n");
    const checksumMismatches: string[] = [];
    for (const line of checksumLines) {
      const match = line.match(/^([a-f0-9]{64})\s+(.+)$/);
      if (!match) {
        checksumMismatches.push(`Invalid checksum line: ${line}`);
        continue;
      }
      const [, expectedHash, relativePath] = match;
      const file = getFileByNormalizedName(fileMap, relativePath.trim());
      if (!file) {
        checksumMismatches.push(`File in checksums not found in ZIP: ${relativePath.trim()}`);
        continue;
      }
      const fileContent = await file.async("uint8array");
      const actualHash = await sha256Async(fileContent);
      if (actualHash !== expectedHash) {
        checksumMismatches.push(
          `Checksum mismatch for ${relativePath.trim()}: expected ${expectedHash.substring(0, 16)}..., got ${actualHash.substring(0, 16)}...`
        );
      }
    }
    report.checksums_ok = checksumMismatches.length === 0;
    if (!report.checksums_ok) report.mismatches.push(...checksumMismatches);

    const manifestFile = getFileByNormalizedName(fileMap, "manifest.json")!;
    const manifestContent = await manifestFile.async("string");
    const manifest = JSON.parse(manifestContent);
    if (!manifest.constitution_version) {
      report.mismatches.push("Missing constitution_version in manifest.json");
      return early(report);
    }
    if (!manifest.constitution_hash) {
      report.mismatches.push("Missing constitution_hash in manifest.json");
      return early(report);
    }

    const packConstitutionContent = await constitutionFile.async("string");
    const canonicalPackConstitution = canonicalizeConstitution(packConstitutionContent);
    const computedConstitutionHash = await sha256Async(canonicalPackConstitution);

    const isConstitutionHashAccepted = isAcceptedConstitutionHash(computedConstitutionHash);
    let constitution_ok = isConstitutionHashAccepted;
    if (!isConstitutionHashAccepted) {
      const acceptedHashes = getAcceptedConstitutionHashes();
      const expectedHash = acceptedHashes[0] || "unknown";
      report.mismatches.push(
        `NON_STANDARD_RULES: constitution hash mismatch (got ${computedConstitutionHash}, expected ${expectedHash})`
      );
      if (!allowNonstandard) {
        return early(report);
      }
    }

    const transcriptFile = getFileByNormalizedName(fileMap, "input/transcript.json")!;
    const transcriptContent = await transcriptFile.async("string");
    const transcript: TranscriptV4 = JSON.parse(transcriptContent);

    // When pack contains Prophet snapshot, parse it once so recomputed gc_view and insurer_summary include prophet block (deterministic match).
    const prophetFileForRecompute = getRequiredFile(fileMap, "derived/prophet_snapshot_v1.json");
    let packedProphetSnapshot: ProphetSnapshotV1 | null = null;
    if (prophetFileForRecompute) {
      const prophetContentForRecompute = await prophetFileForRecompute.async("string");
      const parsed = JSON.parse(prophetContentForRecompute) as Record<string, unknown>;
      if (
        parsed?.schema_version === "prophet_snapshot_v1" &&
        Array.isArray(parsed?.contexts)
      ) {
        packedProphetSnapshot = parsed as unknown as ProphetSnapshotV1;
      }
    }

    const sha256AsyncStr: (s: string) => Promise<string> = (s) => sha256Async(s);
    const recomputedGcView = await renderGCView(transcript, {
      constitutionContent: canonicalConstitution,
      sha256Async: sha256AsyncStr,
      prophetSnapshot: packedProphetSnapshot ?? undefined,
    });
    const recomputedJudgment = await resolveBlameV1(transcript, { sha256Async: sha256AsyncStr });

    const recomputeMismatches: string[] = [];
    const manifestConstitutionHash = manifest.constitution_hash;
    const recomputedConstitutionHash = recomputedGcView.constitution.hash;
    if (!allowNonstandard) {
      if (manifestConstitutionHash !== recomputedConstitutionHash) {
        recomputeMismatches.push(
          `Constitution hash mismatch: manifest has ${manifestConstitutionHash.substring(0, 16)}..., recomputed has ${recomputedConstitutionHash.substring(0, 16)}...`
        );
      }
      if (computedConstitutionHash !== recomputedConstitutionHash) {
        recomputeMismatches.push(
          `Constitution hash mismatch: file hash ${computedConstitutionHash.substring(0, 16)}... does not match recomputed hash ${recomputedConstitutionHash.substring(0, 16)}...`
        );
      }
    } else {
      if (manifestConstitutionHash !== computedConstitutionHash) {
        recomputeMismatches.push(
          `Constitution hash mismatch: manifest has ${manifestConstitutionHash.substring(0, 16)}..., file has ${computedConstitutionHash.substring(0, 16)}...`
        );
      }
    }

    const manifestConstitutionVersion = manifest.constitution_version;
    const recomputedConstitutionVersion = recomputedGcView.constitution.version;
    if (manifestConstitutionVersion !== recomputedConstitutionVersion) {
      recomputeMismatches.push(
        `Constitution version mismatch: manifest has ${manifestConstitutionVersion}, recomputed has ${recomputedConstitutionVersion}`
      );
    }

    const gcViewEntry = getRequiredFileWithPath(fileMap, "derived/gc_view.json")!;
    const originalGcViewContent = await gcViewEntry.file.async("string");
    let strippedRecomputedGcView = stripNondeterministic(recomputedGcView as unknown as Record<string, unknown>, "gc_view");
    let strippedOriginalGcView = stripNondeterministic(JSON.parse(originalGcViewContent), "gc_view");
    if (allowNonstandard) {
      if (strippedRecomputedGcView.constitution && typeof strippedRecomputedGcView.constitution === "object") {
        const c = { ...(strippedRecomputedGcView.constitution as Record<string, unknown>) };
        delete c.hash;
        strippedRecomputedGcView = { ...strippedRecomputedGcView, constitution: c };
      }
      if (strippedOriginalGcView.constitution && typeof strippedOriginalGcView.constitution === "object") {
        const c = { ...(strippedOriginalGcView.constitution as Record<string, unknown>) };
        delete c.hash;
        strippedOriginalGcView = { ...strippedOriginalGcView, constitution: c };
      }
    }
    const recomputedGcViewCanonical = stableCanonicalize(strippedRecomputedGcView);
    const originalGcViewCanonical = stableCanonicalize(strippedOriginalGcView);
    const recomputedGcViewHash = await sha256Async(recomputedGcViewCanonical);
    const originalGcViewHash = await sha256Async(originalGcViewCanonical);
    if (recomputedGcViewHash !== originalGcViewHash) {
      recomputeMismatches.push(
        `${gcViewEntry.path} mismatch after canonicalization (recomputed: ${recomputedGcViewHash.substring(0, 16)}..., original: ${originalGcViewHash.substring(0, 16)}...)`
      );
    }

    const judgmentEntry = getRequiredFileWithPath(fileMap, "derived/judgment.json")!;
    const originalJudgmentContent = await judgmentEntry.file.async("string");
    const strippedRecomputedJudgment = stripNondeterministic(
      recomputedJudgment as unknown as Record<string, unknown>,
      "judgment"
    );
    const strippedOriginalJudgment = stripNondeterministic(JSON.parse(originalJudgmentContent), "judgment");
    const recomputedJudgmentCanonical = stableCanonicalize(strippedRecomputedJudgment);
    const originalJudgmentCanonical = stableCanonicalize(strippedOriginalJudgment);
    const recomputedJudgmentHash = await sha256Async(recomputedJudgmentCanonical);
    const originalJudgmentHash = await sha256Async(originalJudgmentCanonical);
    if (recomputedJudgmentHash !== originalJudgmentHash) {
      recomputeMismatches.push(
        `${judgmentEntry.path} mismatch after canonicalization (recomputed: ${recomputedJudgmentHash.substring(0, 16)}..., original: ${originalJudgmentHash.substring(0, 16)}...)`
      );
    }

    const recomputedInsurerSummary = await generateInsurerSummary(
      transcript,
      recomputedGcView,
      recomputedJudgment,
      packedProphetSnapshot ?? undefined
    );
    const insurerSummaryEntry = getRequiredFileWithPath(fileMap, "derived/insurer_summary.json")!;
    const originalInsurerSummaryContent = await insurerSummaryEntry.file.async("string");
    const strippedRecomputedInsurerSummary = stripNondeterministic(
      recomputedInsurerSummary as unknown as Record<string, unknown>,
      "insurer_summary"
    );
    const strippedOriginalInsurerSummary = stripNondeterministic(JSON.parse(originalInsurerSummaryContent), "insurer_summary");
    const recomputedInsurerSummaryCanonical = stableCanonicalize(strippedRecomputedInsurerSummary);
    const originalInsurerSummaryCanonical = stableCanonicalize(strippedOriginalInsurerSummary);
    const recomputedInsurerSummaryHash = await sha256Async(recomputedInsurerSummaryCanonical);
    const originalInsurerSummaryHash = await sha256Async(originalInsurerSummaryCanonical);
    if (recomputedInsurerSummaryHash !== originalInsurerSummaryHash) {
      recomputeMismatches.push(
        `${insurerSummaryEntry.path} mismatch after canonicalization (recomputed: ${recomputedInsurerSummaryHash.substring(0, 16)}..., original: ${originalInsurerSummaryHash.substring(0, 16)}...)`
      );
    }

    let outcomeEventsContent: string | null = null;
    const outcomeEventsFile = getRequiredFile(fileMap, "derived/outcome_events.json");
    if (outcomeEventsFile) {
      outcomeEventsContent = await outcomeEventsFile.async("string");
      const outcomeEventsErr = validateOutcomeEventsPack(outcomeEventsContent);
      if (outcomeEventsErr) {
        recomputeMismatches.push(outcomeEventsErr);
      }
    }

    // Recomputed Prophet snapshot: use input/transcripts/*.json set when present (Pact One verifiable); else single input/transcript.json.
    const inputTranscriptsPrefix = "input/transcripts/";
    const transcriptSetPaths = Array.from(fileMap.keys())
      .filter((k) => k.startsWith(inputTranscriptsPrefix) && k.endsWith(".json"))
      .sort();

    let recomputedSnapshot: ProphetSnapshotV1;
    let recomputedSnapshotHash: string;

    if (transcriptSetPaths.length > 0) {
      const recordArrays: ReturnType<typeof extractNormalizedOutcomesFromTranscriptBundle>[] = [];
      const generatedFrom: string[] = [];
      let firstTranscript: TranscriptV4 | null = null;
      for (const path of transcriptSetPaths) {
        const file = fileMap.get(path)!;
        const content = await file.async("string");
        const t: TranscriptV4 = JSON.parse(content);
        if (firstTranscript === null) firstTranscript = t;
        const gv = await renderGCView(t, {
          constitutionContent: canonicalConstitution,
          sha256Async: sha256AsyncStr,
        });
        const j = await resolveBlameV1(t, { sha256Async: sha256AsyncStr });
        const outcomeEvents = buildOutcomeEventsFromGcView(t, gv);
        const bundle = {
          transcript: t,
          judgment: j,
          outcomeEvents: outcomeEvents ?? null,
          manifest: { constitution_version: manifest.constitution_version },
        };
        recordArrays.push(extractNormalizedOutcomesFromTranscriptBundle(bundle));
        generatedFrom.push(await sha256Async(content));
      }
      const subjectId = getTranscriptSigners(firstTranscript!).sort()[0] ?? "";
      const merged = mergeNormalizedOutcomeRecordsForSubject(recordArrays, subjectId);
      recomputedSnapshot = buildProphetSnapshotV1({
        subject_id: subjectId,
        records: merged,
        generated_from: generatedFrom,
        constitution_version: manifest.constitution_version,
      });
      recomputedSnapshotHash = await sha256Async(canonicalSnapshotString(recomputedSnapshot));
    } else {
      const transcriptHashForProphet = await sha256Async(transcriptContent);
      const bundle = {
        transcript: JSON.parse(transcriptContent),
        judgment: recomputedJudgment,
        outcomeEvents: outcomeEventsContent ?? null,
        manifest: { constitution_version: manifest.constitution_version },
      };
      const records = extractNormalizedOutcomesFromTranscriptBundle(bundle);
      const signers = getTranscriptSigners(transcript).sort();
      const subjectId = signers[0] ?? "";
      recomputedSnapshot = buildProphetSnapshotV1({
        subject_id: subjectId,
        records,
        generated_from: [transcriptHashForProphet],
        constitution_version: manifest.constitution_version,
      });
      recomputedSnapshotHash = await sha256Async(canonicalSnapshotString(recomputedSnapshot));
    }

    const prophetFile = getRequiredFile(fileMap, "derived/prophet_snapshot_v1.json");
    if (prophetFile) {
      report.prophet_present = true;
      try {
        const prophetContent = await prophetFile.async("string");
        const packedSnapshot = JSON.parse(prophetContent) as Record<string, unknown>;

        const schemaOk =
          packedSnapshot?.schema_version === "prophet_snapshot_v1" &&
          typeof packedSnapshot?.prophet_spec_version === "string" &&
          typeof packedSnapshot?.constitution_version === "string" &&
          typeof packedSnapshot?.subject_id === "string" &&
          Array.isArray(packedSnapshot?.generated_from) &&
          Array.isArray(packedSnapshot?.contexts);
        const contexts = (packedSnapshot?.contexts ?? []) as Array<Record<string, unknown>>;
        const contextShapeOk = contexts.every(
          (c) =>
            typeof c?.context_key_used === "string" &&
            typeof c?.sample_size_used === "number" &&
            typeof c?.probability_vector === "object" &&
            c?.probability_vector != null
        );
        report.prophet_schema_ok = Boolean(schemaOk && contextShapeOk);
        if (!report.prophet_schema_ok) {
          recomputeMismatches.push("Prophet snapshot schema invalid (schema_version, required fields, or context shape)");
        }

        // Summary line from snapshot: always set when Prophet is present and schema parses (even if hash/spot-check skipped).
        // max_level_available = max dimensional level present in context keys (L0|... through L4|...).
        // max_level_used = max context_level_used across contexts (level actually used, possibly after backoff).
        const contextCount = contexts.length;
        const parseLevelFromKey = (key: string): number => {
          const m = /^L([0-4])\|/.exec(String(key));
          return m ? Math.min(4, Math.max(0, parseInt(m[1]!, 10))) : 0;
        };
        const maxLevelAvailable =
          contextCount > 0
            ? Math.max(0, ...contexts.map((c) => parseLevelFromKey((c as Record<string, unknown>)?.context_key_used as string)))
            : 0;
        const maxLevelUsed =
          contextCount > 0
            ? Math.max(0, ...contexts.map((c) => Number((c as Record<string, unknown>)?.context_level_used) ?? 0))
            : 0;
        const driftWarnings = contexts.filter((c) => (c as Record<string, unknown>)?.drift_flag === true).length;
        report.prophet_ok_summary = `Prophet ok: contexts=${contextCount}, max_level_available=L${maxLevelAvailable}, max_level_used=L${maxLevelUsed}, drift_warnings=${driftWarnings}`;

        const constitutionVersionOk =
          packedSnapshot?.constitution_version === manifest.constitution_version;
        const prophetSpecOk =
          packedSnapshot?.prophet_spec_version === "prophet_v1";
        if (!constitutionVersionOk) {
          recomputeMismatches.push(
            `Prophet constitution_version mismatch: snapshot has ${packedSnapshot?.constitution_version}, manifest has ${manifest.constitution_version}`
          );
        }
        if (!prophetSpecOk) {
          recomputeMismatches.push(
            `Prophet prophet_spec_version not compatible: got ${packedSnapshot?.prophet_spec_version}, expected prophet_v1`
          );
        }

        const storedHashRaw = manifest.prophet_snapshot_hash;
        if (storedHashRaw != null && typeof storedHashRaw === "string") {
          const storedHash = String(storedHashRaw).trim();
          const hashesMatch = storedHash === recomputedSnapshotHash;
          report.prophet_hash_ok = hashesMatch;
          if (!hashesMatch) {
            recomputeMismatches.push(
              `Prophet snapshot hash mismatch: stored ${storedHash.substring(0, 16)}..., recomputed ${recomputedSnapshotHash.substring(0, 16)}...`
            );
          }

          const keysSorted = contexts.map((c) => c.context_key_used as string).sort();
          const spotCheckIndices: number[] = [];
          if (keysSorted.length >= 3) {
            spotCheckIndices.push(0, Math.floor(keysSorted.length / 2), keysSorted.length - 1);
          } else if (keysSorted.length >= 1) {
            spotCheckIndices.push(0);
          }
          let spotCheckOk = true;
          for (const idx of spotCheckIndices) {
            const key = keysSorted[idx]!;
            const packedCtx = contexts.find((c) => (c.context_key_used as string) === key);
            const recomputedCtx = recomputedSnapshot.contexts.find((c: ProphetContextResult) => c.context_key_used === key);
            if (!packedCtx || !recomputedCtx) {
              spotCheckOk = false;
              break;
            }
            const pvP = packedCtx.probability_vector as Record<string, number>;
            const pvR = recomputedCtx.probability_vector;
            for (const k of ["SUCCESS", "POLICY_ABORT", "TIMEOUT", "DISPUTE", "COUNTERPARTY_FAULT"]) {
              const a = Number(pvP[k]) || 0;
              const b = Number(pvR[k as keyof typeof pvR]) || 0;
              if (Math.abs(a - b) > NUMERIC_TOLERANCE) {
                spotCheckOk = false;
                break;
              }
            }
            if (!spotCheckOk) break;
            if (Number(packedCtx.sample_size_used) !== Number(recomputedCtx.sample_size_used)) {
              spotCheckOk = false;
              break;
            }
          }
          if (spotCheckIndices.length > 0) {
            report.prophet_spotcheck_ok = spotCheckOk;
          } else {
            report.prophet_spotcheck_ok = true;
          }
        }
      } catch (err) {
        report.prophet_schema_ok = false;
        report.prophet_hash_ok = false;
        report.prophet_spotcheck_ok = false;
        recomputeMismatches.push(
          `Prophet verification error: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
    // When Prophet snapshot was detected and parsed, prophet_present is already true and we build full lines
    report.prophet_lines = [
      `Prophet: ${report.prophet_present ? "present" : "absent"}`,
      ...(report.prophet_present === true
        ? [
            ...(report.prophet_ok_summary ? [report.prophet_ok_summary] : []),
            `Prophet: schema ${report.prophet_schema_ok ? "ok" : "FAIL"}`,
            ...(report.prophet_hash_ok !== undefined ? [`Prophet: hash ${report.prophet_hash_ok ? "ok" : "FAIL"}`] : []),
            ...(report.prophet_spotcheck_ok !== undefined ? [`Prophet: recompute spot-check ${report.prophet_spotcheck_ok ? "ok" : "FAIL"}`] : []),
          ]
        : []),
    ];

    report.recompute_ok = recomputeMismatches.length === 0;
    if (!report.recompute_ok) report.mismatches.push(...recomputeMismatches);

    const constitutionCheckPasses = constitution_ok || allowNonstandard;
    report.ok = report.checksums_ok && report.recompute_ok && constitutionCheckPasses;
    return { report, prophetSnapshot: recomputedSnapshot, prophetSnapshotHash: recomputedSnapshotHash };
  } catch (error) {
    report.mismatches.push(`Error: ${error instanceof Error ? error.message : String(error)}`);
    return early(report);
  }
}

/**
 * Verify an auditor pack from raw zip bytes.
 * Produces the same auditor_pack_verify/1.0 result as the CLI.
 */
export async function verifyAuditorPackFromBytes(
  zipBytes: Uint8Array,
  options: VerifyAuditorPackOptions
): Promise<VerifyReport> {
  const out = await verifyAuditorPackFromBytesInternal(zipBytes, options);
  return out.report;
}

/**
 * Verify an auditor pack and return the report plus recomputed Prophet snapshot (and its hash).
 * Same verification semantics as verifyAuditorPackFromBytes; use this when the caller needs the snapshot (e.g. Prophet API).
 */
export async function verifyAuditorPackFromBytesWithProphet(
  zipBytes: Uint8Array,
  options: VerifyAuditorPackOptions
): Promise<VerifyReportWithProphet> {
  return verifyAuditorPackFromBytesInternal(zipBytes, options);
}
