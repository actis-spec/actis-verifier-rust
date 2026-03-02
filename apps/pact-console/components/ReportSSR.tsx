/**
 * @deprecated Use ReportRenderer from @pact/report-ui instead.
 * This file re-exports for backward compatibility only.
 */
import { ReportRenderer } from "@pact/report-ui";
import type { ReportModel } from "@pact/report-ui";

interface ReportSSRProps {
  reportModel: ReportModel;
  showShareableBanner?: boolean;
  hideTitle?: boolean;
}

export function ReportSSR({ reportModel, hideTitle, ..._rest }: ReportSSRProps) {
  return (
    <div style={{ width: "100%", maxWidth: "100%", margin: 0, padding: "1rem", boxSizing: "border-box", minWidth: 0, overflowX: "hidden" }}>
      {!hideTitle && <h1 style={{ fontSize: "1.25rem", marginBottom: "0.5rem" }}>pact_ cloud report</h1>}
      <ReportRenderer model={reportModel} />
    </div>
  );
}
