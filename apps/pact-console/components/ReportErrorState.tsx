/**
 * SSR-safe error display for API failures. No "use client", no browser APIs.
 */

import Link from "next/link";

interface ApiError {
  kind: string;
  message: string;
  status?: number;
}

interface ReportErrorStateProps {
  error: ApiError;
  title?: string;
}

export function ReportErrorState({ error, title }: ReportErrorStateProps) {
  const is404 = error.status === 404;
  const displayTitle = title ?? (is404 ? "Bundle not found" : "Something went wrong");
  const displayMessage = is404 ? "The bundle or report you’re looking for doesn’t exist or is no longer available." : (error.message || "An error occurred.");

  return (
    <div
      style={{
        maxWidth: 420,
        margin: "2rem auto",
        padding: "1.5rem",
      }}
    >
      <h1 style={{ fontSize: "1.25rem", marginTop: 0 }}>{displayTitle}</h1>
      <p style={{ color: "var(--text-1)", marginBottom: "1rem" }}>{displayMessage}</p>
      <Link href="/bundles/upload" style={{ color: "var(--accent-blue)", textDecoration: "none" }}>
        Back to Upload
      </Link>
    </div>
  );
}
