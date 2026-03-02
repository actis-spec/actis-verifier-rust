import { notFound } from "next/navigation";
import { getBundle } from "@/lib/pactApi";
import { ReportRenderer } from "@pact/report-ui";

interface PageProps {
  params: Promise<{ bundleId: string }>;
}

export default async function ReportPage({ params }: PageProps) {
  const { bundleId } = await params;
  const result = await getBundle(bundleId);
  if (!result.ok) notFound();
  return (
    <div style={{ width: "100%", maxWidth: "100%", margin: 0, padding: "1rem", boxSizing: "border-box", minWidth: 0, overflowX: "hidden" }}>
      <h1 style={{ fontSize: "1.25rem", marginBottom: "0.5rem" }}>pact_ cloud report</h1>
      <div className="pact-report">
        <ReportRenderer model={result.data.report_model} />
      </div>
    </div>
  );
}
