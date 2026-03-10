"use client";

import { useEffect, useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { DOC_NAV } from "@/lib/nav";

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const runSearch = useCallback(() => {
    const q = query.trim();
    if (q) {
      router.push(`/search?q=${encodeURIComponent(q)}`);
      onClose();
    }
  }, [query, router, onClose]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        onClose();
      }
    },
    [onClose]
  );

  useEffect(() => {
    if (open) {
      setQuery("");
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, handleKeyDown]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-[var(--overlay)] pt-[12vh]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search documentation"
    >
      <div
        className="w-full max-w-md rounded-md border border-[var(--border)] bg-[var(--sidebar)]"
        onClick={(e) => e.stopPropagation()}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2"
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search docs by word or phrase..."
            className="min-w-0 flex-1 bg-transparent text-[15px] text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
            }}
            aria-label="Search documentation"
          />
          <kbd className="hidden text-[11px] text-[var(--muted)] sm:inline">Esc</kbd>
        </form>
        <p className="px-3 py-1 text-[11px] text-[var(--muted)]">Press Enter to open search results</p>
        <div className="max-h-48 overflow-y-auto py-1.5">
          <p className="px-3 py-1.5 text-[11px] text-[var(--muted)]">Pages</p>
          {DOC_NAV.map(({ slug, title }) => {
            const href = slug === "introduction" ? "/" : `/${slug}`;
            return (
              <button
                key={slug}
                type="button"
                onClick={() => {
                  router.push(href);
                  onClose();
                }}
                className="flex w-full items-center px-3 py-1.5 text-left text-[13px] text-[var(--muted)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
              >
                {title}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
