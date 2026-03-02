import Link from "next/link";

export default function NotFound() {
  return (
    <div
      style={{
        maxWidth: 420,
        margin: "4rem auto",
        padding: "1.5rem",
      }}
    >
      <h1 style={{ fontSize: "1.25rem", marginTop: 0 }}>Report not found</h1>
      <p style={{ color: "var(--text-1)", marginBottom: "1rem" }}>
        The bundle or report you’re looking for doesn’t exist or is no longer available.
      </p>
      <Link href="/bundles/upload" style={{ color: "var(--accent-blue)", textDecoration: "none" }}>
        Back to Upload
      </Link>
    </div>
  );
}
