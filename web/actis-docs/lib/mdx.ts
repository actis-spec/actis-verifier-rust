import fs from "node:fs";
import path from "node:path";
import { type DocSlug } from "./nav";

export { DOC_SLUGS, DOC_NAV, type DocSlug, type DocMeta } from "./nav";

const CONTENT_DIR = path.join(process.cwd(), "content");

/** Canonical spec for /spec. Load this file so the site and spec do not drift. */
const SPEC_CANONICAL_FILE = "actis-spec-v1.mdx";
/** Fallback so deploys that only have spec.mdx still show the full spec. */
const SPEC_FALLBACK_FILE = "spec.mdx";

export async function getDocBySlug(slug: DocSlug) {
  let fullPath: string;
  if (slug === "spec") {
    const canonical = path.join(CONTENT_DIR, SPEC_CANONICAL_FILE);
    const fallback = path.join(CONTENT_DIR, SPEC_FALLBACK_FILE);
    fullPath = fs.existsSync(canonical) ? canonical : fallback;
  } else {
    fullPath = path.join(CONTENT_DIR, `${slug}.mdx`);
  }
  if (!fs.existsSync(fullPath)) return null;
  const raw = fs.readFileSync(fullPath, "utf-8");
  return { raw };
}

export function extractHeadings(source: string): { id: string; text: string; level: number }[] {
  const headingRegex = /^(#{2,3})\s+(.+)$/gm;
  const headings: { id: string; text: string; level: number }[] = [];
  let match;
  while ((match = headingRegex.exec(source)) !== null) {
    const level = match[1].length;
    const text = match[2].replace(/#+\s*$/, "").trim();
    const id = text
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "-");
    headings.push({ id, text, level });
  }
  return headings;
}
