import { DOC_NAV, type DocSlug } from "./nav";
import { getDocBySlug } from "./mdx";

/** Strip markdown to plain text for searching. */
function toPlainText(raw: string): string {
  let text = raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/#{1,6}\s*/g, " ")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text;
}

/** Build an excerpt around the first match of any query word (max length). */
function excerpt(plain: string, queryWords: string[], maxLen = 160): string {
  const lower = plain.toLowerCase();
  let bestStart = 0;
  let bestEnd = plain.length;
  for (const w of queryWords) {
    const idx = lower.indexOf(w.toLowerCase());
    if (idx === -1) continue;
    const start = Math.max(0, idx - 40);
    const end = Math.min(plain.length, idx + w.length + maxLen - 40);
    if (end - start < bestEnd - bestStart || bestEnd - bestStart > maxLen) {
      bestStart = start;
      bestEnd = Math.min(start + maxLen, plain.length);
    }
  }
  let snippet = plain.slice(bestStart, bestEnd).trim();
  if (bestStart > 0) snippet = "…" + snippet;
  if (bestEnd < plain.length) snippet = snippet + "…";
  return snippet;
}

export interface SearchResult {
  slug: DocSlug;
  title: string;
  excerpt: string;
}

/** Search all docs for the given query (word or phrase). Returns matching pages with excerpts. */
export async function searchDocs(query: string): Promise<SearchResult[]> {
  const q = query.trim();
  if (!q) return [];
  const words = q.split(/\s+/).filter(Boolean).map((w) => w.replace(/[^\w-]/g, ""));
  if (words.length === 0) return [];

  const results: SearchResult[] = [];
  for (const { slug, title } of DOC_NAV) {
    const doc = await getDocBySlug(slug);
    if (!doc) continue;
    const plain = toPlainText(doc.raw);
    const plainLower = plain.toLowerCase();
    const matches = words.some((word) => {
      if (word.length < 2) return plainLower.includes(word);
      return new RegExp(`\\b${escapeRegex(word)}\\b`, "i").test(plain) || plainLower.includes(word.toLowerCase());
    });
    if (matches) {
      results.push({
        slug,
        title,
        excerpt: excerpt(plain, words),
      });
    }
  }
  return results;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
