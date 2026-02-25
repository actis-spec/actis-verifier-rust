/**
 * Compact Prophet API result panel for the Evidence tab (inline, not modal).
 * Same fields as SendToProphetModal result; includes Re-run and Clear.
 */
import type { ProphetFromPackResponse } from '../lib/prophetApi';
import ProphetHashMatchBlock from './ProphetHashMatchBlock';

interface EvidenceProphetResultPanelProps {
  result: ProphetFromPackResponse | null;
  loading: boolean;
  error: string | null;
  errorStatus?: number | null;
  onRerun: () => void;
  onClear: () => void;
  /** Opens SendToProphetModal to edit base URL / API key. */
  onEditKey?: () => void;
}

export default function EvidenceProphetResultPanel({
  result,
  loading,
  error,
  errorStatus,
  onRerun,
  onClear,
  onEditKey,
}: EvidenceProphetResultPanelProps) {
  const summary = result?.prophet_summary;
  const vs = result?.verifier_summary;
  return (
    <div className="evidence-prophet-result panel">
      <div className="evidence-prophet-result-header">
        <h3>Prophet Results</h3>
        <div className="evidence-prophet-result-actions">
          <button type="button" className="evidence-prophet-rerun" onClick={onRerun} disabled={loading}>
            {loading ? 'Running…' : 'Re-run'}
          </button>
          {onEditKey && (
            <button type="button" className="evidence-prophet-rerun" onClick={onEditKey} disabled={loading}>
              Edit key
            </button>
          )}
          <button type="button" className="evidence-prophet-clear" onClick={onClear} disabled={loading}>
            Clear
          </button>
        </div>
      </div>
      {loading && <p className="evidence-prophet-loading">Running Prophet…</p>}
      {error && !loading && (
        <div className="evidence-prophet-error" role="alert">
          {error}
        </div>
      )}
      {result && !loading && !error && (
        <div className="evidence-prophet-result-body">
          <ProphetHashMatchBlock
            hashMatch={result.prophet_snapshot_hash_match}
            recomputedHash={result.prophet_snapshot_recomputed_hash}
          />
          {summary && (
            <>
              <div className="evidence-prophet-row">
                <span className="prophet-send-meta-label">snapshot_quality</span>
                <span>{summary.snapshot_quality ?? '—'}</span>
              </div>
              {summary.context_quality != null && (
                <div className="evidence-prophet-row">
                  <span className="prophet-send-meta-label">context_quality</span>
                  <span>{summary.context_quality}</span>
                </div>
              )}
              {summary.quality_gate && (
                <div className="evidence-prophet-row">
                  <span className="prophet-send-meta-label">quality_gate</span>
                  <span>
                    passed: [{summary.quality_gate.passed?.join(', ') ?? ''}]; failed: [{summary.quality_gate.failed?.join(', ') ?? ''}]
                  </span>
                </div>
              )}
              {vs != null && (
                <div className="evidence-prophet-row">
                  <span className="prophet-send-meta-label">Verifier</span>
                  <span className={vs.ok ? 'prophet-send-verifier-ok' : 'prophet-send-verifier-fail'}>{vs.ok ? 'OK' : 'FAIL'}</span>
                </div>
              )}
              {summary.warnings && summary.warnings.length > 0 && (
                <div className="evidence-prophet-row">
                  <span className="prophet-send-meta-label">warnings</span>
                  <ul className="prophet-send-list">
                    {summary.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
              {summary.explanation && (
                <div className="evidence-prophet-row evidence-prophet-explanation">
                  <span className="prophet-send-meta-label">explanation</span>
                  <p>{summary.explanation}</p>
                </div>
              )}
              {summary.top_contexts && summary.top_contexts.length > 0 && (
                <div className="evidence-prophet-top-contexts">
                  <span className="prophet-send-meta-label">top_contexts</span>
                  <div className="prophet-send-table-wrap">
                    <table className="prophet-send-table">
                      <thead>
                        <tr>
                          <th>context_key_used</th>
                          <th>n</th>
                          <th>confidence</th>
                          <th>level</th>
                          <th>stability</th>
                          <th>data_sufficiency</th>
                          <th>context_quality</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summary.top_contexts.map((c, i) => (
                          <tr key={i}>
                            <td>
                              <code>{c.context_key_used ?? '—'}</code>
                            </td>
                            <td>{c.sample_size_used ?? '—'}</td>
                            <td>{c.confidence != null ? Number(c.confidence) : '—'}</td>
                            <td>{c.context_level_used ?? '—'}</td>
                            <td>{c.stability_score ?? '—'}</td>
                            <td>{c.data_sufficiency ?? '—'}</td>
                            <td>{c.context_quality ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
