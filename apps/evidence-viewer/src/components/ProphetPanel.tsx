/**
 * Prophet panel: actuarial snapshot (prophet_snapshot_v1) or legacy artifact.
 * Renders when pack contains derived/prophet_snapshot_v1.json (preferred) or derived/prophet_artifact.json.
 * UI is deterministic and purely derived from the loaded snapshot.
 */

import { useCallback, useMemo, useState } from 'react';
import type { ProphetArtifact, ProphetContextResultView, ProphetSnapshotV1View } from '../types';

/** Threshold below which we show limited-data interpretation (aligns with Appendix P MIN_SAMPLES_LEVEL_1). Presentation only. */
const MIN_SAMPLES_LEVEL_1 = 10;
/** Sample-size thresholds for deriving Data sufficiency label when not in snapshot. Presentation only. */
const SUFFICIENCY_HIGH_THRESHOLD = 30;
function dataSufficiencyFromN(n: number, fromSnapshot?: 'LOW' | 'MEDIUM' | 'HIGH'): 'Low' | 'Medium' | 'High' {
  if (fromSnapshot != null) return fromSnapshot.charAt(0) + fromSnapshot.slice(1).toLowerCase() as 'Low' | 'Medium' | 'High';
  if (n < MIN_SAMPLES_LEVEL_1) return 'Low';
  if (n < SUFFICIENCY_HIGH_THRESHOLD) return 'Medium';
  return 'High';
}
function confidenceLabel(pct: number): 'Low' | 'Medium' | 'High' {
  if (pct < 40) return 'Low';
  if (pct < 70) return 'Medium';
  return 'High';
}

const OUTCOME_LABELS: Record<keyof ProphetContextResultView['probability_vector'], string> = {
  SUCCESS: 'Success',
  POLICY_ABORT: 'Policy abort',
  TIMEOUT: 'Timeout',
  DISPUTE: 'Dispute',
  COUNTERPARTY_FAULT: 'Counterparty fault',
};

interface ProphetPanelProps {
  prophetSnapshot: ProphetSnapshotV1View | null | undefined;
  prophetArtifact: ProphetArtifact | null | undefined;
}

function formatPct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

export default function ProphetPanel({ prophetSnapshot, prophetArtifact: _prophetArtifact }: ProphetPanelProps) {
  const l4Options = useMemo(() => {
    if (!prophetSnapshot?.contexts?.length) return [];
    const keys = new Set<string>();
    for (const c of prophetSnapshot.contexts) {
      if (c.context_key_used.startsWith('L4|')) keys.add(c.context_key_used);
    }
    return Array.from(keys).sort();
  }, [prophetSnapshot]);

  const defaultKey = useMemo(
    () => l4Options[0] ?? prophetSnapshot?.contexts?.[0]?.context_key_used ?? '',
    [l4Options, prophetSnapshot]
  );
  const [selectedKey, setSelectedKey] = useState<string>(defaultKey);
  const effectiveKey =
    selectedKey && prophetSnapshot?.contexts?.some((c) => c.context_key_used === selectedKey)
      ? selectedKey
      : defaultKey;

  const selectedResult = useMemo((): ProphetContextResultView | null => {
    if (!prophetSnapshot?.contexts || !effectiveKey) return null;
    return prophetSnapshot.contexts.find((c) => c.context_key_used === effectiveKey) ?? null;
  }, [prophetSnapshot, effectiveKey]);

  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [subjectCopied, setSubjectCopied] = useState(false);
  const handleCopySubject = useCallback(async () => {
    if (!prophetSnapshot) return;
    try {
      await navigator.clipboard.writeText(prophetSnapshot.subject_id);
      setSubjectCopied(true);
      setTimeout(() => setSubjectCopied(false), 2000);
    } catch {
      // ignore
    }
  }, [prophetSnapshot]);
  const handleCopyContext = useCallback(async () => {
    if (!selectedResult) return;
    const json = JSON.stringify(selectedResult, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      setCopyToast('Copied to clipboard');
      setTimeout(() => setCopyToast(null), 2500);
    } catch {
      setCopyToast('Copy failed');
    }
  }, [selectedResult]);

  const handleDownloadSnapshot = useCallback(() => {
    if (!prophetSnapshot) return;
    const json = JSON.stringify(prophetSnapshot, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prophet_snapshot_v1.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [prophetSnapshot]);

  if (prophetSnapshot) {
    const result = selectedResult ?? prophetSnapshot.contexts[0] ?? null;
    const hasMultipleContexts = l4Options.length > 1;
    const showBackoff = result?.explanation?.backoff_reason != null;

    return (
      <div className="prophet-panel panel">
        <div className="prophet-panel-header">
          <h2 className="prophet-panel-title">Prophet Score</h2>
          <p className="prophet-panel-subtitle">Derived from transcript evidence. Deterministic. Offline-verifiable.</p>
          <p className="prophet-what-this-is">Statistical summary of this agent’s historical outcomes in similar transactions.</p>
        </div>
        <dl className="prophet-meta">
          <dt>Subject</dt>
          <dd>
            <span className="integrity-copy-row">
              <code className="prophet-code" title={prophetSnapshot.subject_id}>
                {prophetSnapshot.subject_id.length > 24
                  ? `${prophetSnapshot.subject_id.slice(0, 24)}…`
                  : prophetSnapshot.subject_id}
              </code>
              <button
                type="button"
                className="copy-btn-inline"
                onClick={handleCopySubject}
                title="Copy subject ID"
                aria-label="Copy subject ID"
              >
                {subjectCopied ? 'Copied' : 'Copy'}
              </button>
            </span>
          </dd>
          <dt>Spec</dt>
          <dd><code className="prophet-code">{prophetSnapshot.prophet_spec_version}</code></dd>
        </dl>

        {hasMultipleContexts && (
          <div className="prophet-context-selector">
            <label htmlFor="prophet-context">Context (Level 4)</label>
            <select
              id="prophet-context"
              value={effectiveKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="prophet-select"
            >
              {l4Options.map((key) => (
                <option key={key} value={key}>
                  {key.replace(/^L4\|/, '').replace(/\|/g, ' · ')}
                </option>
              ))}
            </select>
          </div>
        )}

        {result && (
          <>
            {showBackoff && (
              <div className="prophet-backoff prophet-notice" role="status">
                Modeled at Level {result.context_level_used} due to insufficient sample at Level 4. {result.explanation.backoff_reason ?? ''}
              </div>
            )}

            <div className="prophet-disclaimers">
              {result.sample_size_used < MIN_SAMPLES_LEVEL_1 && (
                <p className="prophet-limited-data prophet-muted" role="status">
                  Limited data. Probabilities are prior-weighted and not yet statistically strong.
                </p>
              )}
              {result.sample_size_used === 1 && (
                <p className="prophet-n1-drift prophet-muted" role="note">
                  Drift is not meaningful with one observation.
                </p>
              )}
            </div>

            <div className="prophet-data-section">
              <h4 className="prophet-section-heading">Data</h4>
              <dl className="prophet-data-dl">
                <dt>Observations in this context</dt>
                <dd>{result.sample_size_used}</dd>
                <dt>Data sufficiency</dt>
                <dd>{dataSufficiencyFromN(result.sample_size_used, result.data_sufficiency)}</dd>
                <dt>Confidence</dt>
                <dd>
                  {formatPct(result.confidence)} <span className="prophet-meta-label">({confidenceLabel(result.confidence * 100)})</span>
                </dd>
                <dt>
                  Stability (drift)
                  <span className="prophet-tooltip" title="How much outcome rates have shifted over time; high drift may indicate changing behavior or context.">ⓘ</span>
                </dt>
                <dd>{formatPct(result.stability_score)}</dd>
              </dl>
            </div>

            {result.drift_flag && (
              <div className="prophet-drift prophet-warning" role="alert">
                Drift detected (magnitude {formatPct(result.drift_magnitude)}). Recent window outcome rates differ from baseline.
              </div>
            )}

            <div className="prophet-probabilities">
              <h4 className="prophet-subtitle">Modeled outcome distribution</h4>
              <ul className="prophet-outcome-list" aria-label="Outcome probability vector">
                {(Object.keys(result.probability_vector) as (keyof typeof result.probability_vector)[]).map((k) => (
                  <li key={k} className="prophet-outcome-row">
                    <span className="prophet-outcome-label">{OUTCOME_LABELS[k] ?? k}</span>
                    <span className="prophet-outcome-pct">{formatPct(result.probability_vector[k])}</span>
                    <div className="prophet-outcome-bar-wrap">
                      <div
                        className="prophet-outcome-bar"
                        style={{ width: formatPct(result.probability_vector[k]) }}
                        role="presentation"
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="prophet-distribution-helper prophet-muted">
                Percentages reflect historical distribution within this context.
              </p>
            </div>

            <div className="prophet-export prophet-export-footer">
              <button
                type="button"
                className="prophet-export-btn"
                onClick={handleCopyContext}
                disabled={!selectedResult}
                title="Copy the selected context result as JSON"
              >
                Copy context JSON
              </button>
              <button
                type="button"
                className="prophet-export-btn"
                onClick={handleDownloadSnapshot}
                title="Download full prophet_snapshot_v1.json"
              >
                Download snapshot JSON
              </button>
              {copyToast && (
                <span className="prophet-export-toast" role="status" aria-live="polite">
                  {copyToast}
                </span>
              )}
            </div>
          </>
        )}

        {!result && prophetSnapshot.contexts.length === 0 && (
          <p className="prophet-muted">No context results in this snapshot.</p>
        )}
      </div>
    );
  }

  /* Only show panel when prophet_snapshot_v1 is present; legacy artifact alone is not shown. */
  return null;
}
