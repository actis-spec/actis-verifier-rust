/**
 * Prominent hash match status + recomputed hash with copy button.
 * Used in SendToProphetModal and EvidenceProphetResultPanel.
 */
import { useState, useCallback } from 'react';

interface ProphetHashMatchBlockProps {
  hashMatch: boolean | null | undefined;
  recomputedHash: string | null | undefined;
}

export default function ProphetHashMatchBlock({ hashMatch, recomputedHash }: ProphetHashMatchBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    if (recomputedHash == null) return;
    navigator.clipboard.writeText(recomputedHash).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      () => {}
    );
  }, [recomputedHash]);

  const statusLine =
    hashMatch === true
      ? '🟢 Prophet snapshot matches embedded pack (verified)'
      : hashMatch === false
        ? '🔴 Prophet snapshot does NOT match embedded pack'
        : '⚪ Prophet snapshot match unknown';

  return (
    <div className="prophet-hash-match-block">
      <div
        className={
          hashMatch === true
            ? 'prophet-send-hash-status prophet-send-hash-status-ok'
            : hashMatch === false
              ? 'prophet-send-hash-status prophet-send-hash-status-fail'
              : 'prophet-send-hash-status prophet-send-hash-status-unknown'
        }
        role="status"
      >
        {statusLine}
      </div>
      {recomputedHash != null && (
        <div className="prophet-hash-copy-row">
          <code className="prophet-send-code prophet-hash-value">{recomputedHash}</code>
          <button type="button" className="prophet-hash-copy-btn" onClick={handleCopy} title="Copy hash">
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}
    </div>
  );
}
