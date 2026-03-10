import { MDXRemote } from "next-mdx-remote/rsc";
import rehypeSlug from "rehype-slug";
import type { MDXComponents } from "mdx/types";
import { CodeBlock } from "./CodeBlock";

const options = {
  parseFrontmatter: true,
  mdxOptions: { rehypePlugins: [rehypeSlug] },
};

const components: MDXComponents = {
  pre: ({ children, ...props }: React.HTMLAttributes<HTMLPreElement>) => {
    const child = children as React.ReactElement;
    const code = child?.props?.children;
    const lang = child?.props?.className?.replace("language-", "") ?? "";
    return (
      <CodeBlock
        code={typeof code === "string" ? code : String(code ?? "")}
        language={lang}
      />
    );
  },
  code: ({ children, ...props }) => (
    <code
      className="rounded bg-[var(--surface-subtle)] px-1 py-0.5 font-mono text-[13px] text-[var(--muted)]"
      {...props}
    >
      {children}
    </code>
  ),
  h1: ({ children, ...props }) => (
    <h1
      className="mb-6 mt-0 text-2xl font-semibold tracking-tight text-[var(--foreground)]"
      {...props}
    >
      {children}
    </h1>
  ),
  h2: ({ children, id, ...props }) => (
    <h2
      id={id}
      className="mb-3 mt-8 scroll-mt-20 border-b border-[var(--border)] pb-1.5 text-lg font-medium text-[var(--foreground)]"
      {...props}
    >
      {children}
    </h2>
  ),
  h3: ({ children, id, ...props }) => (
    <h3
      id={id}
      className="mb-2 mt-6 scroll-mt-20 text-base font-medium text-[var(--foreground)]"
      {...props}
    >
      {children}
    </h3>
  ),
  p: ({ children, ...props }) => (
    <p className="mb-4 text-[15px] leading-[1.6] text-[var(--muted)]" {...props}>
      {children}
    </p>
  ),
  ul: ({ children, ...props }) => (
    <ul className="mb-4 list-disc space-y-1 pl-5 text-[15px] leading-[1.6] text-[var(--muted)]" {...props}>
      {children}
    </ul>
  ),
  ol: ({ children, ...props }) => (
    <ol className="mb-4 list-decimal space-y-1 pl-5 text-[15px] leading-[1.6] text-[var(--muted)]" {...props}>
      {children}
    </ol>
  ),
  a: ({ href, children, ...props }) => (
    <a
      href={href}
      className="text-[var(--accent)] underline underline-offset-2 hover:text-[var(--accent)]/90"
      {...props}
    >
      {children}
    </a>
  ),
};

interface MdxContentProps {
  source: string;
}

export async function MdxContent({ source }: MdxContentProps) {
  return (
    <MDXRemote
      source={source}
      options={options}
      components={components}
    />
  );
}
