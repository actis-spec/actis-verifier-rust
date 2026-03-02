import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getBundle } from "@/lib/pactApi";
import { ReportRenderer } from "@pact/report-ui";
import { ReportErrorState } from "@/components/ReportErrorState";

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

export default async function BundleReportPage({ params }: PageProps) {
  const { bundleId } = await params;
  const cookie = (await headers()).get("cookie") ?? "";
  const result = await getBundle(bundleId, { headers: { Cookie: cookie } });
  if (!result.ok) {
    if (result.error.status === 404) notFound();
    return <ReportErrorState error={result.error} />;
  }
  const { report_model, report_url, pdf_url } = result.data;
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
