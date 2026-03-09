import type { ReactNode } from "react";

const docPageWrapper = "max-w-[65ch] mx-auto px-6 py-12";
const docTitleClass =
  "text-2xl font-semibold text-[#1a1a1a] mb-2 mt-0";
const docSubtitleClass = "text-sm text-[#666] mb-6";
const docProseClass =
  "prose prose-neutral max-w-none prose-headings:font-semibold prose-headings:text-[#1a1a1a] prose-p:text-[#1a1a1a] prose-a:text-[#1a1a1a] prose-a:underline prose-li:text-[#1a1a1a] prose-blockquote:border-l-[#e5e5e5] prose-blockquote:border-l-4 prose-blockquote:pl-4 prose-blockquote:not-italic prose-pre:bg-[#f5f5f5] prose-pre:border prose-pre:border-[#e5e5e5] prose-pre:text-sm prose-table:border-collapse prose-th:border prose-th:border-[#e5e5e5] prose-th:bg-[#fafafa] prose-th:px-3 prose-th:py-2 prose-td:border prose-td:border-[#e5e5e5] prose-td:px-3 prose-td:py-2";

export type DocLayoutProps = {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
};

/**
 * Single visible H1 per page. Use for all doc, schemas, and vectors pages
 * so title sizing and spacing are consistent.
 */
export function DocLayout({ title, subtitle, children }: DocLayoutProps) {
  return (
    <article className={docPageWrapper}>
      <h1 className={docTitleClass}>{title}</h1>
      {subtitle != null && <div className={docSubtitleClass}>{subtitle}</div>}
      {children && (
        <div className={docProseClass + " prose-headings:mt-6 prose-headings:mb-3 first:prose-headings:mt-0"}>
          {children}
        </div>
      )}
    </article>
  );
}

export { docPageWrapper, docTitleClass, docSubtitleClass, docProseClass };
