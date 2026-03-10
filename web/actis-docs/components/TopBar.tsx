"use client";

import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Github, Moon, Sun } from "lucide-react";
import { DOC_NAV } from "@/lib/nav";

const GITHUB_URL = "https://github.com/actis-spec/actis";

function getBreadcrumb(pathname: string): string {
  if (pathname === "/" || pathname === "/introduction") return "Introduction";
  const slug = pathname.slice(1);
  const found = DOC_NAV.find((n) => n.slug === slug);
  return found?.title ?? slug;
}

export function TopBar() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const label = getBreadcrumb(pathname);
  const isDark = resolvedTheme === "dark";

  return (
    <header className="sticky top-0 z-30 flex h-11 w-full items-center justify-between border-b border-[var(--border)] bg-[var(--background)] px-4">
      <span className="min-w-0 flex-shrink-0 text-left text-[13px] text-[var(--muted)]">{label}</span>
      <div className="flex items-center gap-0.5">
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded p-1.5 text-[var(--muted)] transition hover:text-[var(--foreground)]"
          aria-label="GitHub"
        >
          <Github className="h-4 w-4" />
        </a>
        <button
          type="button"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          className="rounded p-1.5 text-[var(--muted)] transition hover:text-[var(--foreground)]"
          aria-label="Toggle theme"
        >
          <Sun className="h-4 w-4 dark:hidden" />
          <Moon className="hidden h-4 w-4 dark:block" />
        </button>
      </div>
    </header>
  );
}
