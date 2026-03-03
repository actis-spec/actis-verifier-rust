/**
 * Pure shareable transform. No I/O, no env, no Date.now.
 * Input: ReportModel (internal). Output: ShareableReportModel.
 */

import { createHash } from "node:crypto";
import type { ReportModel, ShareableReportModel } from "./types";

const ELLIPSIS = "\u2026";
const MIN_KEY_PREFIX_LEN = 10;

/** Base58 alphabet (no 0,I,L,O). Truncated display may end with ellipsis. */
const B58_ISH_REGEX = /^[1-9A-HJ-NP-Za-km-z]+$/;
/** Already shareable: key_fp:<8 hex>. */
const KEY_FP_REGEX = /^key_fp:[a-f0-9]{8}$/;
/** Hex fingerprint (8 or 16 chars). */
const HEX_FINGERPRINT_REGEX = /^[a-f0-9]{8}$|^[a-f0-9]{16}$/;

function sha256Hex(str: string): string {
  return createHash("sha256").update(str, "utf8").digest("hex");
}

function keyFingerprint(keyString: string): string {
  return sha256Hex(keyString).slice(0, 8);
}

/**
 * Conservative signer rule (only treat as key material when clearly key-like):
 * - If signer already starts with key_fp: or looks like hex fingerprint → leave.
 * - If signer contains ellipsis and prefix is base58-ish and length > N → replace with key_fp:<8hex>.
 * - Explicit signer_public_key_b58 / public_key_b58 (adversarial) → key_fp.
 * - Else → redact (avoid hashing arbitrary human strings).
 */
function redactSigner(round: Record<string, unknown>): string {
  const explicit =
    (round.signer_public_key_b58 as string) ?? (round.public_key_b58 as string) ?? null;
  if (explicit) return "key_fp:" + keyFingerprint(explicit);

  const signer = round.signer;
  if (typeof signer !== "string") return "redacted";
  if (signer.startsWith("key_fp:") && KEY_FP_REGEX.test(signer)) return signer;
  if (HEX_FINGERPRINT_REGEX.test(signer)) return signer;

  if (signer.includes(ELLIPSIS)) {
    const prefix = signer.replace(/\u2026$/, "");
    if (prefix.length >= MIN_KEY_PREFIX_LEN && B58_ISH_REGEX.test(prefix)) {
      return "key_fp:" + keyFingerprint(prefix);
    }
  }

  return "redacted";
}

function redactRound(round: Record<string, unknown>): Record<string, unknown> {
  const out = { ...round };
  delete out.signer_public_key_b58;
  delete out.public_key_b58;
  delete out.signature_b58;
  out.signer = redactSigner(round);
  return out;
}

const DOWNLOAD_REF_KEYS = ["report_url", "pdf_url", "bundle_url", "download_url"];

function stripAttachmentDownloadRefs(attachments: unknown): unknown {
  if (attachments == null || typeof attachments !== "object") return attachments;
  if (Array.isArray(attachments)) {
    return attachments.map((item) =>
      typeof item === "object" && item !== null
        ? stripAttachmentDownloadRefs(item)
        : item
    );
  }
  const obj = attachments as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (DOWNLOAD_REF_KEYS.includes(k.toLowerCase())) continue;
    out[k] = typeof v === "object" && v !== null ? stripAttachmentDownloadRefs(v) : v;
  }
  return out;
}

export function makeShareableReportModel(internal: ReportModel): ShareableReportModel {
  if (internal == null || internal.section_0_cover == null) {
    throw new Error(
      "Report model must have section_0_cover (invalid or missing fixture). " +
        "Generate real fixtures with ./apps/pact-console/scripts/generate-real-fixtures.sh while Pact Cloud is running."
    );
  }
  const out = { ...internal } as Record<string, unknown>;
  delete out.section_5_adjudication;

  const cover = {
    ...(internal.section_0_cover as Record<string, unknown>),
    disclosure_level: "shareable" as const,
    confidentiality_definition:
      "Redacted shareable view: integrity verification details omitted, signers as fingerprints only; not for raw artifact download.",
  };
  out.section_0_cover = cover;

  out.section_shareable_banner = true;

  if (Array.isArray(internal.section_4_rounds)) {
    out.section_4_rounds = internal.section_4_rounds.map((r) =>
      redactRound(typeof r === "object" && r !== null ? (r as Record<string, unknown>) : {})
    );
  }

  if (out.section_8_attachments != null) {
    out.section_8_attachments = stripAttachmentDownloadRefs(out.section_8_attachments);
  }

  return out as ShareableReportModel;
}
