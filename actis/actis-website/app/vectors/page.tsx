import Link from "next/link";
import { docPageWrapper, docTitleClass } from "@/components/DocLayout";

const vectors = [
  { id: "tv-001", result: "ACTIS_COMPATIBLE", resultClass: "text-emerald-800 bg-emerald-50", desc: "Minimal valid bundle, all checks pass", zip: "tv-001-compatible-minimal.zip" },
  { id: "tv-002", result: "ACTIS_PARTIAL", resultClass: "text-amber-800 bg-amber-50", desc: "Invalid signature on one round", zip: "tv-002-partial-invalid-signature.zip" },
  { id: "tv-003", result: "ACTIS_NONCOMPLIANT", resultClass: "text-red-800 bg-red-50", desc: "Wrong transcript_version", zip: "tv-003-noncompliant-schema-fail.zip" },
  { id: "tv-004", result: "ACTIS_NONCOMPLIANT", resultClass: "text-red-800 bg-red-50", desc: "Hash chain break at round 1", zip: "tv-004-noncompliant-hash-chain-break.zip" },
  { id: "tv-005", result: "ACTIS_NONCOMPLIANT", resultClass: "text-red-800 bg-red-50", desc: "Checksum tampered post-generation", zip: "tv-005-noncompliant-checksum-tamper.zip" },
  { id: "tv-006", result: "ACTIS_NONCOMPLIANT", resultClass: "text-red-800 bg-red-50", desc: "Missing manifest.json", zip: "tv-006-noncompliant-missing-manifest.zip" },
  { id: "tv-007", result: "ACTIS_COMPATIBLE", resultClass: "text-emerald-800 bg-emerald-50", desc: "Valid bundle with failure_event", zip: "tv-007-compatible-with-failure-event.zip" },
  { id: "tv-008", result: "ACTIS_PARTIAL", resultClass: "text-amber-800 bg-amber-50", desc: "Zero valid signatures", zip: "tv-008-partial-zero-signatures.zip" },
];

export default function VectorsPage() {
  return (
    <div className={docPageWrapper}>
      <h1 className={docTitleClass + " mb-6"}>Test Vectors</h1>
      <p className="text-[#1a1a1a] mb-10">
        The ACTIS v1.0 conformance test vector corpus provides eight reference
        bundles covering all conformance levels and failure modes. ACTIS
        verifier implementations MUST produce the expected result for all eight
        vectors to claim ACTIS Verifier Conformance.
      </p>
      <div className="overflow-x-auto mb-10">
        <table className="w-full border-collapse border border-[#e5e5e5]">
          <thead>
            <tr className="bg-[#fafafa]">
              <th scope="col" className="border border-[#e5e5e5] px-3 py-2 text-left font-semibold text-[#1a1a1a]">
                Vector ID
              </th>
              <th scope="col" className="border border-[#e5e5e5] px-3 py-2 text-left font-semibold text-[#1a1a1a]">
                Expected Result
              </th>
              <th scope="col" className="border border-[#e5e5e5] px-3 py-2 text-left font-semibold text-[#1a1a1a]">
                Description
              </th>
              <th scope="col" className="border border-[#e5e5e5] px-3 py-2 text-left font-semibold text-[#1a1a1a]">
                Download
              </th>
            </tr>
          </thead>
          <tbody>
            {vectors.map((v) => (
              <tr key={v.id} className="border-b border-[#e5e5e5]">
                <td className="border border-[#e5e5e5] px-3 py-2 font-mono text-sm text-[#1a1a1a]">
                  {v.id}
                </td>
                <td className="border border-[#e5e5e5] px-3 py-2">
                  <span className={`inline-block px-2 py-0.5 rounded text-sm font-mono ${v.resultClass}`}>
                    {v.result}
                  </span>
                </td>
                <td className="border border-[#e5e5e5] px-3 py-2 text-[#1a1a1a]">
                  {v.desc}
                </td>
                <td className="border border-[#e5e5e5] px-3 py-2">
                  <Link
                    href={`/vectors/v1/${v.zip}`}
                    className="text-sm underline text-[#1a1a1a]"
                    download
                  >
                    Download
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="font-semibold text-[#1a1a1a] mb-3">Corpus artifacts</p>
      <ul className="space-y-2 text-sm text-[#1a1a1a]">
        <li>
          expected_results.json{" "}
          <Link href="/vectors/v1/expected_results.json" className="underline" download>
            [Download]
          </Link>
        </li>
        <li>
          MANIFEST.sha256{" "}
          <Link href="/vectors/v1/MANIFEST.sha256" className="underline" download>
            [Download]
          </Link>
        </li>
        <li>
          VECTORS_VERSION{" "}
          <Link href="/vectors/v1/VECTORS_VERSION" className="underline" download>
            [Download]
          </Link>
        </li>
      </ul>
    </div>
  );
}
