import Database from "better-sqlite3";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
// Store DB in the root of the pact-cloud service directory
const dbPath = join(__dirname, "..", "pact_cloud.db");

const db = new Database(dbPath);

// Initialize tables
db.exec(`
  CREATE TABLE IF NOT EXISTS bundles (
    bundle_id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    org_id TEXT,
    pas_status TEXT
  );

  CREATE TABLE IF NOT EXISTS report_models (
    bundle_id TEXT PRIMARY KEY,
    report_json TEXT NOT NULL,
    FOREIGN KEY(bundle_id) REFERENCES bundles(bundle_id)
  );
`);

/**
 * Save a report model and its metadata.
 */
export function saveReportModel(
  bundleId: string,
  reportModel: Record<string, unknown>,
  orgId?: string
): void {
  const createdAt = new Date().toISOString();
  // Extract PAS status from report model: section_1_executive_summary.status
  const pasStatus =
    (reportModel?.section_1_executive_summary as { status?: string })?.status ?? "UNKNOWN";

  const insertBundle = db.prepare(`
    INSERT OR REPLACE INTO bundles (bundle_id, created_at, org_id, pas_status)
    VALUES (?, ?, ?, ?)
  `);

  const insertReport = db.prepare(`
    INSERT OR REPLACE INTO report_models (bundle_id, report_json)
    VALUES (?, ?)
  `);

  const transaction = db.transaction(() => {
    insertBundle.run(bundleId, createdAt, orgId || null, pasStatus);
    insertReport.run(bundleId, JSON.stringify(reportModel));
  });

  transaction();
}

/**
 * Get a report model by bundle_id.
 */
export function getReportModel(bundleId: string): Record<string, unknown> | null {
  const row = db.prepare("SELECT report_json FROM report_models WHERE bundle_id = ?").get(bundleId) as
    | { report_json: string }
    | undefined;

  if (!row) return null;
  try {
    return JSON.parse(row.report_json) as Record<string, unknown>;
  } catch {
    return null;
  }
}
