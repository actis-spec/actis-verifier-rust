import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getShareable } from "@/lib/pactApi";
import { makeShareableReportModel } from "@/lib/makeShareableReportModel";
import { ReportRenderer, type ReportModel } from "@pact/report-ui";
import { ReportErrorState } from "@/components/ReportErrorState";

interface PageProps {
  params: Promise<{ bundleId: string }>;
}

export default async function ShareReportPage({ params }: PageProps) {
  const { bundleId } = await params;
  const cookie = (await headers()).get("cookie") ?? "";
  const result = await getShareable(bundleId, { headers: { Cookie: cookie } });
  if (!result.ok) {
    if (result.error.status === 404) notFound();
    return <ReportErrorState error={result.error} />;
  }
  let shareableModel;
  try {
    shareableModel = makeShareableReportModel(result.data.bundle.report_model);
  } catch (err) {
    return (
      <ReportErrorState
        error={{
          kind: "INVALID_REPORT",
          message: err instanceof Error ? err.message : "Failed to build shareable report.",
        }}
      />
    );
  }
  return (
    <div style={{ width: "100%", maxWidth: "100%", margin: 0, padding: "1rem", boxSizing: "border-box", minWidth: 0, overflowX: "hidden" }}>
      <h1 style={{ fontSize: "1.25rem", marginBottom: "0.5rem" }}>pact_ cloud report</h1>
      <div className="pact-report">
        <ReportRenderer model={shareableModel as ReportModel} />
      </div>
    </div>
  );
}
