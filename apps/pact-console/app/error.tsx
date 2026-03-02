"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const requestId = error.digest;

  return (
    <div
      style={{
        maxWidth: 420,
        margin: "4rem auto",
        padding: "1.5rem",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <h1 style={{ fontSize: "1.25rem", marginTop: 0 }}>Something went wrong</h1>
      <p style={{ color: "#64748b", marginBottom: "1.5rem" }}>
        An unexpected error occurred. Please try again or return to the console.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        <a
          href="/bundles/upload"
          style={{ color: "#2563eb", textDecoration: "none" }}
        >
          Back to Upload
        </a>
        <button
          type="button"
          onClick={() => reset()}
          style={{
            padding: "0.5rem 1rem",
            background: "#f1f5f9",
            border: "1px solid #e2e8f0",
            borderRadius: 4,
            cursor: "pointer",
            fontSize: "0.875rem",
          }}
        >
          Try again
        </button>
      </div>
      {requestId && (
        <p
          style={{
            marginTop: "1.5rem",
            fontSize: "0.75rem",
            color: "#94a3b8",
          }}
        >
          Request ID: {requestId}
        </p>
      )}
    </div>
  );
}
