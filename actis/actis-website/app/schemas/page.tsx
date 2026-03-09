import Link from "next/link";
import { docPageWrapper, docTitleClass, docSubtitleClass } from "@/components/DocLayout";

const SCHEMA_SHA256 = "0eedee86a4b5a0ffaab06598f0cdb65eedd50811140a3cfac190070f8b491061";

export default function SchemasPage() {
  return (
    <div className={docPageWrapper}>
      <h1 className={docTitleClass}>ACTIS Transcript Schema</h1>
      <p className={docSubtitleClass}>Version: actis.transcript.v1</p>
      <p className="text-[#1a1a1a] mb-8">
        ACTIS v1.0 implementations validate transcripts against this schema. The
        schema is the canonical machine-readable definition of the
        actis-transcript/1.0 format.
      </p>
      <pre className="bg-[#f5f5f5] border border-[#e5e5e5] p-4 rounded text-sm font-mono text-[#1a1a1a] mb-8">
        &quot;$id&quot;: &quot;actis-transcript/1.0/schema.json&quot;
      </pre>
      <p className="mb-2">
        <Link
          href="/schemas/actis_transcript_v1.json"
          className="text-[#1a1a1a] underline hover:no-underline"
          download
        >
          Download actis_transcript_v1.json →
        </Link>
      </p>
      <p className="text-sm text-[#666]">
        SHA-256: {SCHEMA_SHA256}
      </p>
    </div>
  );
}
