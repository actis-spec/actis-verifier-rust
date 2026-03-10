"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

export function SearchForm({ initialQuery = "" }: { initialQuery?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = value.trim();
    if (q) {
      router.push(`/search?q=${encodeURIComponent(q)}`);
    }
  };

  return (
    <form onSubmit={submit} className="flex gap-2">
      <div className="flex flex-1 items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 focus-within:ring-2 focus-within:ring-[var(--accent)]/30">
        <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" />
        <input
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Search docs by word or phrase..."
          className="min-w-0 flex-1 bg-transparent text-[15px] text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none"
          aria-label="Search documentation"
        />
      </div>
      <button
        type="submit"
        className="rounded-md border border-[var(--border)] bg-[var(--accent)] px-4 py-2 text-[13px] font-medium text-white transition hover:opacity-90"
      >
        Search
      </button>
    </form>
  );
}
