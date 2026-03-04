import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getBundle, getVerifySummary } from "@/lib/pactApi";
import { ReportRenderer } from "@pact/report-ui";
import { ReportErrorState } from "@/components/ReportErrorState";
import type { VerifySummaryResponse } from "@/lib/types";

interface PageProps {
  params: Promise<{ bundleId: string }>;
}

const buttonStyle = {
  display: "inline-block",
  padding: "0.375rem 0.75rem",
  borderRadius: 6,
  backgroundColor: "var(--card-bg)",
  border: "1px solid var(--border-subtle)",
  color: "var(--accent-blue)",
  textDecoration: "none",
  fontSize: "0.875rem",
} as const;

function VerifySummaryOnlyView({ summary, bundleId }: { summary: VerifySummaryResponse; bundleId: string }) {
  const statusLabel =
    summary.actis_status === "ACTIS_VERIFIED"
      ? "ACTIS Verified"
      : summary.actis_status === "ACTIS_PARTIAL"
        ? "ACTIS Partial"
        : "ACTIS Noncompliant";
  return (
    <div style={{ maxWidth: "40rem", padding: "1.5rem" }}>
      <h1 style={{ fontSize: "1.25rem", margin: 0, marginBottom: "0.5rem" }}>Verification summary</h1>
      <p style={{ fontSize: "0.875rem", color: "var(--text-muted, #6b7280)", marginBottom: "1rem" }}>
        Bundle: <code style={{ fontFamily: "monospace", fontSize: "0.8125rem" }}>{bundleId}</code>
      </p>
      <span
        style={{
          display: "inline-block",
          padding: "0.25rem 0.6rem",
          borderRadius: "9999px",
          fontSize: "0.875rem",
          fontWeight: 600,
          backgroundColor:
            summary.actis_status === "ACTIS_VERIFIED"
              ? "#22c55e"
              : summary.actis_status === "ACTIS_PARTIAL"
                ? "#eab308"
                : "#dc2626",
          color: summary.actis_status === "ACTIS_PARTIAL" ? "#000" : "#fff",
        }}
      >
        {statusLabel}
      </span>
      <p style={{ fontSize: "0.875rem", marginTop: "1rem", color: "var(--text-muted, #6b7280)" }}>
        Full report is not available for this bundle. You can view the public verification summary on the verify page.
      </p>
      <Link href={`/verify/${encodeURIComponent(bundleId)}`} style={{ ...buttonStyle, marginTop: "0.5rem" }}>
        View verification page
      </Link>
    </div>
  );
}

export default async function BundleReportPage({ params }: PageProps) {
  const { bundleId } = await params;
  const cookie = (await headers()).get("cookie") ?? "";

  const verifyResult = await getVerifySummary(bundleId);
  if (!verifyResult.ok) {
    if (verifyResult.error.status === 404) notFound();
    return <ReportErrorState error={verifyResult.error} />;
  }

  const bundleResult = await getBundle(bundleId, { headers: { Cookie: cookie } });
  if (!bundleResult.ok) {
    if (bundleResult.error.status === 404) {
      return <VerifySummaryOnlyView summary={verifyResult.data} bundleId={bundleId} />;
    }
    return <ReportErrorState error={bundleResult.error} />;
  }

  const { report_model, report_url, pdf_url } = bundleResult.data;
  return (
    <div style={{ width: "100%", maxWidth: "100%", margin: 0, padding: "1rem", boxSizing: "border-box", minWidth: 0, overflowX: "hidden" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "0.5rem" }}>
        <h1 style={{ fontSize: "1.25rem", margin: 0 }}>pact_ cloud report</h1>
        <nav style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <a href={report_url} style={buttonStyle}>Open HTML report</a>
          <a href={pdf_url} style={buttonStyle}>Download PDF</a>
          <a href={`/share/${bundleId}`} style={buttonStyle}>Open share link</a>
          <a href={`/api/bundles/${encodeURIComponent(bundleId)}/report-model`} style={buttonStyle} download="report_model.json">Download report_model.json</a>
        </nav>
      </header>
      <div className="pact-report">
        <ReportRenderer model={report_model} />
      </div>
    </div>
  );
}
