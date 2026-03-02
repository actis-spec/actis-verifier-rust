import Link from "next/link";

/**
 * Standard top bar for all pages. Logo: pact + blue underscore + " console".
 * Pact protocol colors (dark bg, white text, blue accent).
 */
export function TopBar() {
  return (
    <header
      style={{
        borderBottom: "1px solid var(--border-subtle)",
        padding: "0.75rem 1rem",
        backgroundColor: "var(--bg-0)",
        display: "flex",
        alignItems: "center",
        gap: "1.5rem",
      }}
    >
      <Link
        href="/"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0,
          color: "white",
          textDecoration: "none",
          fontWeight: 600,
          fontSize: "1.25rem",
          letterSpacing: "-0.02em",
        }}
      >
        <span>pact</span>
        <span style={{ color: "var(--accent-blue)" }}>_</span>
        <span style={{ marginLeft: "0.35em", fontWeight: 500 }}>console</span>
      </Link>
      <Link
        href="/"
        style={{ color: "var(--text-1)", textDecoration: "none", fontSize: "0.9375rem" }}
      >
        Home
      </Link>
      <Link
        href="/bundles/upload"
        style={{
          color: "var(--accent-blue)",
          textDecoration: "none",
          fontSize: "0.9375rem",
        }}
      >
        Upload
      </Link>
    </header>
  );
}
