/**
 * CSS-free shared report renderer. Semantic HTML only; no inline styles.
 * Usable in Next.js Server Components and Vite React apps. No client-only code.
 */

import type { ReportModel } from "./types.js";

function str(v: unknown): string {
  return v == null ? "" : String(v);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="report-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function DlRow({ term, value }: { term: string; value: React.ReactNode }) {
  return (
    <>
      <dt>{term}</dt>
      <dd>{value}</dd>
    </>
  );
}

export function ReportRenderer({ model }: { model: ReportModel }) {
  const c0 = model.section_0_cover;
  const s1 = model.section_1_executive_summary;
  const s1Limits = model.section_1_proves_limits;
  const s2 = model.section_2_integrity;
  const s3 = model.section_3_transcript_summary;
  const s4 = model.section_4_rounds ?? [];
  const s5 = model.section_5_adjudication;
  const s6 = model.section_6_evidence_index ?? [];
  const s7 = model.section_7_checksums;
  const s8 = model.section_8_manifest;
  const s9 = model.section_9_reproducibility;
  const isShareable = model.section_shareable_banner === true;

  const verifiedDisplay =
    s7?.verified === "SKIPPED" ? "skipped (not run)" : s7?.verified === true ? "yes" : "no";

  return (
    <article className="report">
      {isShareable && (
        <div role="status" className="report-shareable-banner">
          <strong>Shareable view</strong> — This report is a redacted view. Adjudication details and raw artifacts are excluded.
        </div>
      )}

      <Section title="Cover (Section 0)">
        <dl>
          {c0.report_schema_version != null && (
            <DlRow term="Schema" value={<>{str(c0.report_schema_version)} · Verifier: {str(c0.verifier_version)}</>} />
          )}
          <DlRow term="Transcript ID" value={<code>{str(c0.transcript_id)}</code>} />
          {c0.run_id != null && <DlRow term="Run ID" value={<code>{str(c0.run_id)}</code>} />}
          {c0.generated_at != null && <DlRow term="Generated" value={<>{str(c0.generated_at)} (UTC)</>} />}
          {c0.verified_at != null && <DlRow term="Verified at" value={str(c0.verified_at)} />}
          {c0.disclosure_level != null && <DlRow term="Disclosure" value={str(c0.disclosure_level)} />}
          {c0.confidentiality_definition != null && (
            <DlRow term="Confidentiality" value={str(c0.confidentiality_definition)} />
          )}
        </dl>
      </Section>

      <Section title="Executive Summary (Section 1)">
        <dl>
          <DlRow term="Status" value={str(s1.status)} />
          <DlRow term="Outcome" value={str(s1.outcome)} />
          <DlRow term="Narrative" value={str(s1.narrative)} />
        </dl>
      </Section>

      <Section title="What This Report Proves / Does Not Prove (Section 1 Limits)">
        <p><strong>This report proves:</strong></p>
        <ul>
          {Array.isArray(s1Limits?.proves) && s1Limits.proves.map((item, i) => <li key={i}>{item}</li>)}
        </ul>
        <p><strong>This report does not prove:</strong></p>
        <ul>
          {Array.isArray(s1Limits?.does_not_prove) && s1Limits.does_not_prove.map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      </Section>

      <Section title="Integrity (Section 2)">
        <dl>
          <DlRow term="Hash chain" value={str(s2?.hash_chain)} />
          <DlRow term="Signatures" value={<>{str(s2?.signatures_verified)} / {str(s2?.signatures_total)}</>} />
          <DlRow term="Final hash" value={str(s2?.final_hash_validation)} />
          <DlRow term="Recompute OK" value={str(s2?.recompute_ok)} />
        </dl>
        {Array.isArray(s2?.notes) && s2.notes.length > 0 && (
          <>
            <p><strong>Notes:</strong></p>
            <ul>{s2.notes.map((note, i) => <li key={i}>{str(note)}</li>)}</ul>
          </>
        )}
      </Section>

      <Section title="Transcript Summary (Section 3)">
        <dl>
          <DlRow term="Rounds" value={str(s3?.round_count)} />
          <DlRow term="Intent ID" value={<code>{str(s3?.intent_id ?? "—")}</code>} />
          <DlRow term="Protocol version" value={str(s3?.protocol_version ?? "—")} />
        </dl>
      </Section>

      <Section title="Rounds (Section 4)">
        <table className="report-table">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Type</th>
              <th scope="col">Timestamp</th>
              <th scope="col">Signer</th>
            </tr>
          </thead>
          <tbody>
            {s4.map((r, i) => (
              <tr key={i}>
                <td>{r.round_number}</td>
                <td>{str(r.round_type)}</td>
                <td>{str(r.timestamp)}</td>
                <td><code>{str(r.signer)}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      {s5 != null && (
        <Section title="Adjudication (Section 5)">
          <dl>
            <DlRow term="Determination" value={str(s5.dbl_determination)} />
            <DlRow term="Required next actor" value={str(s5.required_next_actor)} />
            <DlRow term="Required action" value={str(s5.required_action)} />
            <DlRow term="Terminal" value={str(s5.terminal)} />
            <DlRow term="Confidence level" value={str(s5.confidence_level)} />
            {s5.confidence_basis != null && (
              <DlRow
                term="Confidence basis"
                value={
                  typeof s5.confidence_basis === "object"
                    ? <pre>{JSON.stringify(s5.confidence_basis, null, 2)}</pre>
                    : str(s5.confidence_basis)
                }
              />
            )}
          </dl>
        </Section>
      )}

      {model.section_failure_event != null && (
        <Section title="Failure Event (Section Failure)">
          <dl>
            <DlRow term="Code" value={str(model.section_failure_event.code)} />
            <DlRow term="Stage" value={str(model.section_failure_event.stage)} />
            <DlRow term="Fault domain" value={str(model.section_failure_event.fault_domain)} />
            <DlRow term="Terminality" value={str(model.section_failure_event.terminality)} />
            <DlRow term="Timestamp" value={str(model.section_failure_event.timestamp)} />
            <DlRow term="Transcript hash (claimed)" value={<code>{str(model.section_failure_event.transcript_hash)}</code>} />
          </dl>
        </Section>
      )}

      <Section title="Evidence Index (Section 6)">
        <ul>
          {s6.map((path, i) => (
            <li key={i}><code>{path}</code></li>
          ))}
        </ul>
      </Section>

      <Section title="Checksums (Section 7)">
        <dl>
          <DlRow term="Verified" value={verifiedDisplay} />
        </dl>
        {Array.isArray(s7?.mismatches) && s7.mismatches.length > 0 && (
          <>
            <p><strong>Checksum mismatches:</strong></p>
            <table className="report-table">
              <thead>
                <tr>
                  <th scope="col">Path</th>
                  <th scope="col">Expected (SHA-256)</th>
                  <th scope="col">Actual (SHA-256)</th>
                  <th scope="col">Bytes</th>
                </tr>
              </thead>
              <tbody>
                {s7.mismatches.map((m, i) => (
                  <tr key={i}>
                    <td><code>{str(m.path)}</code></td>
                    <td><code>{str(m.expected_sha256)}</code></td>
                    <td><code>{str(m.actual_sha256)}</code></td>
                    <td>{m.bytes ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {Array.isArray(s7?.missing) && s7.missing.length > 0 && (
          <>
            <p><strong>Files listed in checksums but missing from bundle:</strong></p>
            <ul>{s7.missing.map((path, i) => <li key={i}><code>{path}</code></li>)}</ul>
          </>
        )}
      </Section>

      <Section title="Manifest (Section 8)">
        <pre>{typeof s8 === "string" ? s8 : JSON.stringify(s8 ?? {}, null, 2)}</pre>
      </Section>

      <Section title="Reproducibility (Section 9)">
        <dl>
          <DlRow term="Bundle digest (SHA-256)" value={<code>{str(s9?.bundle_digest_sha256)}</code>} />
          <DlRow term="Transcript final hash" value={<code>{str(s9?.transcript_final_hash)}</code>} />
          <DlRow term="ACTIS version" value={str(s9?.actis_version ?? (s9 as { pas_version?: string })?.pas_version)} />
          <DlRow term="Verifier version" value={str(s9?.verifier_version)} />
          <DlRow term="Report schema version" value={str(s9?.report_schema_version)} />
          <DlRow term="Report content hash" value={<code>{str(s9?.report_content_hash)}</code>} />
          <DlRow term="Statement" value={str(s9?.statement)} />
        </dl>
      </Section>
    </article>
  );
}
