"use client";

import { MDXRemote, MDXRemoteSerializeResult } from "next-mdx-remote";
import type { MDXComponents } from "mdx/types";
import { CodeBlock } from "./CodeBlock";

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
      className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-sm"
      {...props}
    >
      {children}
    </code>
  ),
  h1: ({ children, ...props }) => (
    <h1
      className="mb-4 mt-8 text-3xl font-semibold text-white first:mt-0"
      {...props}
    >
      {children}
    </h1>
  ),
  h2: ({ children, id, ...props }) => (
    <h2
      id={id}
      className="mb-3 mt-8 scroll-mt-24 border-b border-white/10 pb-2 text-xl font-semibold text-white"
      {...props}
    >
      {children}
    </h2>
  ),
  h3: ({ children, id, ...props }) => (
    <h3
      id={id}
      className="mb-2 mt-6 scroll-mt-24 text-lg font-medium text-white"
      {...props}
    >
      {children}
    </h3>
  ),
  p: ({ children, ...props }) => (
    <p className="mb-4 leading-relaxed text-[var(--muted)]" {...props}>
      {children}
    </p>
  ),
  ul: ({ children, ...props }) => (
    <ul className="mb-4 list-disc space-y-1 pl-6 text-[var(--muted)]" {...props}>
      {children}
    </ul>
  ),
  ol: ({ children, ...props }) => (
    <ol className="mb-4 list-decimal space-y-1 pl-6 text-[var(--muted)]" {...props}>
      {children}
    </ol>
  ),
  a: ({ href, children, ...props }) => (
    <a
      href={href}
      className="text-[var(--accent)] underline underline-offset-2 hover:opacity-90"
      {...props}
    >
      {children}
    </a>
  ),
};

interface MdxRendererProps {
  source: MDXRemoteSerializeResult;
}

export function MdxRenderer({ source }: MdxRendererProps) {
  return <MDXRemote {...source} components={components} />;
}
