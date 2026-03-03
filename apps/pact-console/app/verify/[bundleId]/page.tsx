import { headers } from "next/headers";
import type { Metadata } from "next";
import { BundleIdInput } from "./BundleIdInput";

export const metadata: Metadata = {
  title: "Verification | pact_ console",
  description: "Public verification status for a Pact bundle.",
};

const DOCS_READINESS_URL =
  process.env.NEXT_PUBLIC_DOCS_READINESS_URL ??
  "https://github.com/pact-project/pact/blob/main/docs/INSTITUTIONAL_READINESS.md";

type VerifyPayload = {
  bundle_id: string;
  actis_status: "ACTIS_COMPATIBLE" | "ACTIS_PARTIAL" | "ACTIS_NONCOMPLIANT";
  actis_version?: string;
  verified_at?: string;
  verifier_version?: string;
  report_schema_version?: string;
  report_content_hash?: string;
  confidence_level?: "HIGH" | "MEDIUM" | "LOW";
  confidence_basis?: Record<string, unknown>;
};

function StatusPill({ status }: { status: VerifyPayload["actis_status"] }) {
  const config =
    status === "ACTIS_COMPATIBLE"
      ? { label: "Verified by Pact", bg: "#22c55e", fg: "#fff" }
      : status === "ACTIS_PARTIAL"
        ? { label: "ACTIS Partial", bg: "#eab308", fg: "#000" }
        : { label: "ACTIS Noncompliant", bg: "#dc2626", fg: "#fff" };
  return (
    <span
      style={{
        display: "inline-block",
        padding: "0.25rem 0.6rem",
        borderRadius: "9999px",
        fontSize: "0.875rem",
        fontWeight: 600,
        color: config.fg,
        backgroundColor: config.bg,
      }}
    >
      {config.label}
    </span>
  );
}

function ProvesBlock() {
  return (
    <section
      style={{
        marginTop: "1.25rem",
        padding: "1rem",
        border: "1px solid var(--border, #e5e7eb)",
        borderRadius: "8px",
        backgroundColor: "var(--bg-subtle, #f9fafb)",
      }}
    >
      <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.5rem" }}>
        What this proves / does not prove
      </h2>
      <ul style={{ fontSize: "0.875rem", margin: "0 0 0.5rem 1.25rem", padding: 0, lineHeight: 1.6 }}>
        <li>Transcript integrity (hash chain and signatures)</li>
        <li>Deterministic evidence from the bundle</li>
        <li>Does not prove real-world truth of statements</li>
        <li>Does not prove legal admissibility or off-chain performance</li>
      </ul>
      <a
        href={DOCS_READINESS_URL}
        target="_blank"
        rel="noopener noreferrer"
        style={{ fontSize: "0.875rem", color: "var(--link, #2563eb)", textDecoration: "underline" }}
      >
        Institutional Readiness — what Pact guarantees and does not guarantee
      </a>
    </section>
  );
}

function TechnicalDetails({ data }: { data: VerifyPayload }) {
  return (
    <section style={{ marginTop: "1.25rem" }}>
      <h2 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.5rem" }}>Technical details</h2>
      <dl
        style={{
          fontSize: "0.875rem",
          display: "grid",
          gridTemplateColumns: "auto 1fr",
          gap: "0.25rem 1.5rem",
          margin: 0,
        }}
      >
        {data.actis_version != null && (
          <>
            <dt style={{ color: "var(--text-muted, #6b7280)" }}>ACTIS version</dt>
            <dd style={{ margin: 0, fontFamily: "monospace" }}>{data.actis_version}</dd>
          </>
        )}
        {data.verified_at != null && (
          <>
            <dt style={{ color: "var(--text-muted, #6b7280)" }}>Verified at</dt>
            <dd style={{ margin: 0, fontFamily: "monospace" }}>{data.verified_at}</dd>
          </>
        )}
        {data.verifier_version != null && (
          <>
            <dt style={{ color: "var(--text-muted, #6b7280)" }}>Verifier version</dt>
            <dd style={{ margin: 0, fontFamily: "monospace" }}>{data.verifier_version}</dd>
          </>
        )}
        {data.report_content_hash != null && (
          <>
            <dt style={{ color: "var(--text-muted, #6b7280)" }}>Report content hash</dt>
            <dd style={{ margin: 0, fontFamily: "monospace", wordBreak: "break-all" }}>{data.report_content_hash}</dd>
          </>
        )}
        {data.confidence_level != null && (
          <>
            <dt style={{ color: "var(--text-muted, #6b7280)" }}>Confidence level</dt>
            <dd style={{ margin: 0 }}>{data.confidence_level}</dd>
          </>
        )}
        {data.confidence_basis != null && typeof data.confidence_basis === "object" && (
          <>
            <dt style={{ color: "var(--text-muted, #6b7280)" }}>Confidence basis</dt>
            <dd style={{ margin: 0 }}>
              <pre
                style={{
                  margin: 0,
                  fontSize: "0.8125rem",
                  fontFamily: "monospace",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                {JSON.stringify(data.confidence_basis, null, 2)}
              </pre>
            </dd>
          </>
        )}
      </dl>
    </section>
  );
}

function NotFoundView({ bundleId }: { bundleId: string }) {
  return (
    <div style={{ padding: "1.5rem", maxWidth: "40rem" }}>
      <h1 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "0.5rem" }}>Bundle not found</h1>
      <p style={{ fontSize: "0.875rem", color: "var(--text-muted, #6b7280)" }}>
        No verification record for <code style={{ fontFamily: "monospace", fontSize: "0.8125rem" }}>{bundleId}</code>.
      </p>
      <BundleIdInput />
    </div>
  );
}

export default async function VerifyPage({
  params,
}: {
  params: Promise<{ bundleId: string }>;
}) {
  const { bundleId } = await params;
  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const proto = headersList.get("x-forwarded-proto") ?? "http";
  const base = `${proto}://${host}`;
  const res = await fetch(`${base}/api/public/verify/${encodeURIComponent(bundleId)}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: 60 },
  });
  const data = (await res.json().catch(() => ({}))) as VerifyPayload & { error?: string; message?: string };

  if (res.status === 404 || res.status === 400) {
    return <NotFoundView bundleId={bundleId} />;
  }

  if (!res.ok) {
    return (
      <div style={{ padding: "1.5rem", maxWidth: "40rem" }}>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "0.5rem" }}>Verification unavailable</h1>
        <p style={{ fontSize: "0.875rem", color: "var(--text-muted, #6b7280)" }}>
          {(data as { message?: string }).message ?? "The verification service could not be reached."}
        </p>
        <BundleIdInput />
      </div>
    );
  }

  return (
    <div style={{ padding: "1.5rem", maxWidth: "40rem" }}>
      <h1 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "0.5rem" }}>Verification</h1>
      <p style={{ fontSize: "0.875rem", color: "var(--text-muted, #6b7280)", marginBottom: "1rem" }}>
        Bundle: <code style={{ fontFamily: "monospace", fontSize: "0.8125rem" }}>{data.bundle_id}</code>
      </p>
      <StatusPill status={data.actis_status} />
      <ProvesBlock />
      <TechnicalDetails data={data} />
    </div>
  );
}
