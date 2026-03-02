import Link from "next/link";

const DEMO_BUNDLE_ID = process.env.NEXT_PUBLIC_DEMO_BUNDLE_ID ?? "";

export default function HomePage() {
  return (
    <div style={{ maxWidth: 480, margin: "4rem auto", padding: "2rem" }}>
      <h1 style={{ fontSize: "1.5rem", marginTop: 0 }}>pact_ console</h1>
      <p style={{ color: "var(--text-1)", marginBottom: "1.5rem" }}>
        Upload a PAS bundle or view a report.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        <Link
          href="/bundles/upload"
          style={{
            display: "inline-block",
            padding: "0.75rem 1.25rem",
            background: "var(--accent-blue)",
            color: "#fff",
            borderRadius: 6,
            textDecoration: "none",
            textAlign: "center",
          }}
        >
          Upload bundle
        </Link>
        {DEMO_BUNDLE_ID && (
          <Link
            href={`/bundles/${DEMO_BUNDLE_ID}`}
            style={{
              display: "inline-block",
              padding: "0.75rem 1.25rem",
              border: "1px solid var(--border-subtle)",
              borderRadius: 6,
              color: "var(--accent-blue)",
              textDecoration: "none",
              textAlign: "center",
            }}
          >
            View demo bundle
          </Link>
        )}
      </div>
    </div>
  );
}
