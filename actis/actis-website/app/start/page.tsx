import Link from "next/link";
import { DocLayout } from "@/components/DocLayout";

export default function StartPage() {
  return (
    <DocLayout
      title="Start Here"
      subtitle={
        <p className="text-[#1a1a1a]">
          ACTIS is a vendor-neutral standard for verifying the cryptographic
          integrity and deterministic replay of transaction evidence bundles.
          This page describes the fastest path to implementing ACTIS.
        </p>
      }
    >
      <h2 id="what-you-need">What you need to implement ACTIS</h2>
      <ul>
        <li>
          <Link href="/spec">The ACTIS specification</Link>
        </li>
        <li>
          <Link href="/schemas">The transcript schema</Link>
        </li>
        <li>
          The bundle format (defined in the specification)
        </li>
        <li>
          <Link href="/vectors">The conformance vector corpus</Link>
        </li>
        <li>
          <Link href="/github">A verifier implementation</Link> (reference and
          tooling in the repository)
        </li>
      </ul>

      <h2 id="implement-in-six-steps">Implement ACTIS in six steps</h2>

      <h3>1. Read the specification</h3>
      <p>
        ACTIS verification rules are defined in ACTIS_STANDARD_v1.md and
        ACTIS_COMPATIBILITY.md. See <Link href="/spec">Spec</Link> for both.
        The specification defines the integrity verification algorithm and the
        canonical verification report.
      </p>

      <h3>2. Implement the transcript schema</h3>
      <p>
        Producers must emit transcripts conforming to actis_transcript_v1.json.
        Download the schema and see usage notes on <Link href="/schemas">Schemas</Link>.
      </p>
      <pre className="bg-[#f5f5f5] border border-[#e5e5e5] p-4 rounded text-sm font-mono text-[#1a1a1a] overflow-x-auto">
        <code>{`{
  "transcript_version": "actis-transcript/1.0",
  "intent_id": "example-intent",
  "rounds": []
}`}</code>
      </pre>

      <h3>3. Emit ACTIS bundles</h3>
      <p>
        Bundle format (ZIP layout, required files, manifest and checksums) is
        defined in the specification. Producers package transcript, optional
        manifest, and checksums.sha256 as specified.
      </p>

      <h3>4. Implement the verifier</h3>
      <p>
        Implement the verification algorithm from the specification: schema
        validation, hash chain, signatures, and checksums. Output the canonical
        verification report (JSON) defined in the spec.
      </p>

      <h3>5. Run the conformance corpus</h3>
      <p>
        Use the <Link href="/vectors">test vectors</Link> (tv-001 through
        tv-008). Run your verifier on each bundle and compare the report to
        expected_results.json. All eight vectors must pass to claim ACTIS
        Verifier Conformance.
      </p>

      <h3>6. Integrate and ship</h3>
      <p>
        Integrate your verifier with your evidence pipeline. Publish your
        conformance claim only after the corpus passes. Keep the specification
        and schema versions in your documentation.
      </p>
    </DocLayout>
  );
}
