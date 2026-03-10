"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CodeBlockProps {
  code: string;
  language?: string;
}

export function CodeBlock({ code, language = "" }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group relative my-5 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface-subtle)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-2.5 py-1.5">
        {language ? (
          <span className="font-mono text-[11px] text-[var(--muted)]">{language}</span>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={copyToClipboard}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] text-[var(--muted)] transition hover:text-[var(--foreground)]"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3" /> Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" /> Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto px-3 py-2.5 font-mono text-[13px] leading-snug text-[var(--muted)]">
        <code>{code}</code>
      </pre>
    </div>
  );
}
