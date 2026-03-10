"use client";

import { useEffect, useState } from "react";

interface Heading {
  id: string;
  text: string;
  level: number;
}

interface TableOfContentsProps {
  headings: Heading[];
}

export function TableOfContents({ headings }: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: "-80px 0% -80% 0%", threshold: 0 }
    );

    headings.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [headings]);

  if (headings.length === 0) return null;

  return (
    <nav
      className="sticky top-14 hidden w-44 shrink-0 lg:block"
      aria-label="On this page"
    >
      <p className="mb-2 text-[11px] text-[var(--muted)]">On this page</p>
      <ul className="space-y-0.5 border-l border-[var(--border)] pl-3">
        {headings.map(({ id, text, level }) => (
          <li
            key={id}
            style={{ paddingLeft: level === 3 ? "0.5rem" : 0 }}
            className={`border-l-[1.5px] -ml-px transition-colors ${
              activeId === id ? "border-[var(--accent)]" : "border-transparent"
            }`}
          >
            <a
              href={`#${id}`}
              className={`block py-0.5 text-[12px] leading-snug transition-colors ${
                activeId === id ? "text-[var(--foreground)]" : "text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              {text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
