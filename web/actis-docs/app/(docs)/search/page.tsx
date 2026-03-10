import { Suspense } from "react";
import { searchDocs } from "@/lib/search";
import { SearchForm } from "./SearchForm";

async function SearchResults({ q }: { q: string }) {
  const results = await searchDocs(q);

  if (results.length === 0) {
    return (
      <p className="text-[15px] text-[var(--muted)]">
        No results for &quot;{q}&quot;. Try a different word or check the spelling.
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {results.map(({ slug, title, excerpt: ex }) => {
        const href = slug === "introduction" ? "/" : `/${slug}`;
        return (
          <li key={slug}>
            <a
              href={href}
              className="block rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-4 transition hover:bg-[var(--surface-hover)] hover:border-[var(--muted)]"
            >
              <span className="text-[15px] font-medium text-[var(--foreground)]">{title}</span>
              <p className="mt-1.5 text-[13px] leading-snug text-[var(--muted)]">{ex}</p>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();

  return (
    <>
      <div className="h-2 w-full bg-gradient-to-b from-[var(--surface-subtle)] to-transparent" />
      <div className="max-w-3xl px-4 pt-4 pb-6 sm:px-6 lg:px-8">
        <h1 className="mb-4 text-xl font-semibold text-[var(--foreground)]">Search</h1>
        <SearchForm key={query} initialQuery={query} />
        <div className="mt-6">
          {query ? (
            <Suspense fallback={<p className="text-[15px] text-[var(--muted)]">Searching…</p>}>
              <SearchResults q={query} />
            </Suspense>
          ) : (
            <p className="text-[15px] text-[var(--muted)]">Enter a word or phrase above to search the docs.</p>
          )}
        </div>
      </div>
    </>
  );
}
