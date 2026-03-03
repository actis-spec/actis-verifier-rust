import Link from "next/link";
import Script from "next/script";

const DEMO_BUNDLE_ID =
  process.env.NEXT_PUBLIC_DEMO_BUNDLE_ID ??
  "bundle_98eaa90a3ca191feefa76126336bd980ccd0980f638dc59cf0670b3dbeb43c19";

const DOCS_READINESS_URL =
  process.env.NEXT_PUBLIC_DOCS_READINESS_URL ??
  "https://github.com/pact-project/pact/blob/main/docs/INSTITUTIONAL_READINESS.md";

const sectionTitle = { fontSize: "1.125rem", fontWeight: 600, marginBottom: "0.5rem", marginTop: "1.5rem" };
const list = { margin: 0, paddingLeft: "1.25rem", fontSize: "0.9375rem", lineHeight: 1.6, color: "var(--text-1, #374151)" };
const linkStyle = { color: "var(--accent-blue, #2563eb)", textDecoration: "underline", fontSize: "0.9375rem" };

export default function HomePage() {
  return (
    <div style={{ maxWidth: 560, margin: "0 auto", padding: "2rem 1.5rem" }}>
      {/* 1) Hero */}
      <h1 style={{ fontSize: "1.75rem", fontWeight: 600, marginTop: 0, marginBottom: "0.5rem", lineHeight: 1.3 }}>
        Deterministic evidence. Offline verification. Defensible accountability.
      </h1>
      <p style={{ fontSize: "1rem", color: "var(--text-1, #374151)", marginBottom: 0 }}>
        Pact is the trust layer for autonomous agent transactions.
      </p>

      {/* 2) Limits — before features */}
      <section style={{ marginTop: "2rem" }}>
        <h2 style={sectionTitle}>What Pact does not prove</h2>
        <ul style={list}>
          <li>Truth of statements</li>
          <li>Absence of collusion</li>
          <li>Legal admissibility by default</li>
          <li>Regulatory compliance</li>
        </ul>
        <p style={{ fontSize: "0.9375rem", marginTop: "0.5rem", marginBottom: 0 }}>
          <Link href={`/verify/${encodeURIComponent(DEMO_BUNDLE_ID)}`} style={linkStyle}>
            View demo verification
          </Link>
          {" · "}
          <a href={DOCS_READINESS_URL} target="_blank" rel="noopener noreferrer" style={linkStyle}>
            Institutional Readiness
          </a>
        </p>
      </section>

      {/* 3) What you get */}
      <section style={{ marginTop: "2rem" }}>
        <h2 style={sectionTitle}>What you get</h2>
        <ul style={list}>
          <li>PAS status badge (Compatible / Partial / Noncompliant)</li>
          <li>Deterministic report + PDF</li>
          <li>Shareable view strips adjudication</li>
          <li>Offline enriched pack works in Evidence Viewer</li>
        </ul>
      </section>

      {/* 4) Live trust surface */}
      <section style={{ marginTop: "2rem" }}>
        <h2 style={sectionTitle}>Live trust surface</h2>
        <p style={{ fontSize: "0.9375rem", color: "var(--text-1)", marginBottom: "0.75rem" }}>
          Verification badge for a known demo bundle:
        </p>
        <div style={{ marginBottom: "0.5rem" }}>
          <Script
            src="/badge.js"
            data-bundle={DEMO_BUNDLE_ID}
            data-theme="dark"
            data-size="md"
            strategy="afterInteractive"
          />
        </div>
        <Link href={`/verify/${encodeURIComponent(DEMO_BUNDLE_ID)}`} style={linkStyle}>
          View verification page
        </Link>
      </section>

      {/* CTAs */}
      <section style={{ marginTop: "2.5rem", display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
        <Link
          href="/upload"
          style={{
            display: "inline-block",
            padding: "0.625rem 1.25rem",
            background: "var(--accent-blue, #2563eb)",
            color: "#fff",
            borderRadius: 6,
            textDecoration: "none",
            fontSize: "0.9375rem",
            fontWeight: 500,
          }}
        >
          Upload bundle
        </Link>
        <Link
          href={`/verify/${encodeURIComponent(DEMO_BUNDLE_ID)}`}
          style={{
            display: "inline-block",
            padding: "0.625rem 1.25rem",
            border: "1px solid var(--border-subtle, #d1d5db)",
            borderRadius: 6,
            color: "var(--accent-blue, #2563eb)",
            textDecoration: "none",
            fontSize: "0.9375rem",
            fontWeight: 500,
          }}
        >
          View demo verification
        </Link>
      </section>
    </div>
  );
}
