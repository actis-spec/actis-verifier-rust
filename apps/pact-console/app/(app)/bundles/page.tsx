import Link from "next/link";

export default function BundlesPage() {
  return (
    <div style={{ maxWidth: 600, margin: "0 auto", padding: "2rem" }}>
      <h1>Bundles</h1>
      <p>Upload an ACTIS bundle or view a report by bundle ID.</p>
      <ul style={{ listStyle: "none", padding: 0 }}>
        <li style={{ marginBottom: "0.5rem" }}>
          <Link href="/bundles/upload" style={{ color: "#2563eb" }}>Upload bundle</Link>
        </li>
      </ul>
      <p style={{ color: "#64748b", fontSize: "0.875rem" }}>
        View a report at <code>/bundles/[bundleId]</code> or <code>/reports/[bundleId]</code> after uploading.
      </p>
    </div>
  );
}
