"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Github } from "lucide-react";
import { DOC_NAV } from "@/lib/nav";

const GITHUB_URL = "https://github.com/actis-spec/actis";

interface SidebarProps {
  onSearchClick?: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({ onSearchClick, mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Backdrop for mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[var(--overlay)] md:hidden"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`
          fixed left-0 top-0 z-50 flex h-full w-56 flex-col border-r border-[var(--border)] bg-[var(--sidebar)]
          md:translate-x-0
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
          transition-transform duration-200 ease-out md:transition-none
        `}
      >
        <div className="flex flex-1 flex-col overflow-y-auto px-3 py-3">
          <Link
            href="/"
            className="mb-4 text-base font-medium text-[var(--foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            ACTIS
          </Link>

          <button
            type="button"
            onClick={onSearchClick}
            className="mb-3 flex w-full items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-left text-[13px] text-[var(--muted)] transition hover:bg-[var(--surface-hover)]"
          >
            <Search className="h-3.5 w-3.5 shrink-0 opacity-70" />
            <span>Search docs</span>
            <kbd className="ml-auto hidden text-[11px] text-[var(--muted)]/80 sm:inline">⌘K</kbd>
          </button>

          <nav className="flex-1 space-y-px pt-1" aria-label="Documentation">
            {DOC_NAV.map(({ slug, title }) => {
              const href = slug === "introduction" ? "/" : `/${slug}`;
              const isActive =
                pathname === href || (pathname === "/" && slug === "introduction");
              return (
                <Link
                  key={slug}
                  href={href}
                  onClick={onMobileClose}
                  className={`
                    block rounded-md border-l-2 py-1.5 pl-3 pr-2.5 text-[13px] transition
                    ${isActive
                      ? "-ml-px border-[var(--accent)] bg-[var(--surface-hover)] font-medium text-[var(--foreground)]"
                      : "border-transparent text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--foreground)]"
                    }
                  `}
                >
                  {title}
                </Link>
              );
            })}
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-[var(--muted)] transition hover:bg-[var(--surface-subtle)] hover:text-[var(--foreground)]"
            >
              <Github className="h-3.5 w-3.5" />
              GitHub
            </a>
          </nav>

          <p className="mt-auto pt-3 text-[11px] text-[var(--muted)]/80">ACTIS v1.0</p>
        </div>
      </aside>
    </>
  );
}
