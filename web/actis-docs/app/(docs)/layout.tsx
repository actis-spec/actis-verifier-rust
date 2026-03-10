"use client";

import { useState, useCallback, useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { SearchModal } from "@/components/SearchModal";
import { Menu } from "lucide-react";

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <Sidebar
        onSearchClick={openSearch}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      {/* Mobile menu button: only when sidebar is collapsed */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="fixed left-3 top-3 z-30 rounded-md border border-[var(--border)] bg-[var(--sidebar)] p-2 text-[var(--foreground)] md:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-4 w-4" />
      </button>

      <div className="md:pl-56 flex flex-col min-h-screen">
        <TopBar />
        <main className="min-h-[calc(100vh-2.75rem)] flex-1">{children}</main>
        <footer className="border-t border-[var(--border)] py-3 px-4 md:px-6 text-center text-[11px] text-[var(--muted)]">
          ACTIS v1.0 · Autonomous Coordination & Transaction Integrity Standard ·{" "}
          <a href="mailto:info@actis.world" className="hover:text-[var(--foreground)] transition">Contact: info@actis.world</a>
          {" · "}
          <a href="https://github.com/actis-spec/actis" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--foreground)] transition">Specification: github.com/actis-spec/actis</a>
        </footer>
      </div>

      <SearchModal open={searchOpen} onClose={closeSearch} />
    </div>
  );
}
