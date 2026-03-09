"use client";

import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";

const proseClass =
  "prose prose-neutral max-w-none prose-headings:font-semibold prose-headings:text-[#1a1a1a] prose-p:text-[#1a1a1a] prose-a:text-[#1a1a1a] prose-a:underline prose-li:text-[#1a1a1a] prose-blockquote:border-l-[#e5e5e5] prose-blockquote:border-l-4 prose-blockquote:pl-4 prose-blockquote:not-italic prose-pre:bg-[#f5f5f5] prose-pre:border prose-pre:border-[#e5e5e5] prose-pre:text-sm prose-table:border-collapse prose-th:border prose-th:border-[#e5e5e5] prose-th:bg-[#fafafa] prose-th:px-3 prose-th:py-2 prose-td:border prose-td:border-[#e5e5e5] prose-td:px-3 prose-td:py-2 prose-headings:mt-6 prose-headings:mb-3 first:prose-headings:mt-0";

export type DocMarkdownProps = {
  source: string;
  /** When true, render markdown h1 as h2, h2 as h3, etc. so the page has only one visible H1 (the route-level title). */
  shiftHeadings?: boolean;
};

export function DocMarkdown({ source, shiftHeadings = false }: DocMarkdownProps) {
  const components: Components = shiftHeadings
    ? {
        h1: ({ children, node: _n1, ...props }) => <h2 {...props}>{children}</h2>,
        h2: ({ children, node: _n2, ...props }) => <h3 {...props}>{children}</h3>,
        h3: ({ children, node: _n3, ...props }) => <h4 {...props}>{children}</h4>,
        h4: ({ children, node: _n4, ...props }) => <h5 {...props}>{children}</h5>,
        h5: ({ children, node: _n5, ...props }) => <h6 {...props}>{children}</h6>,
        h6: ({ children, node: _n6, ...props }) => (
          <p className="font-semibold text-[#1a1a1a] mt-4 mb-2" {...props}>{children}</p>
        ),
      }
    : {};

  return (
    <div className={proseClass}>
      <ReactMarkdown components={components}>{source}</ReactMarkdown>
    </div>
  );
}
