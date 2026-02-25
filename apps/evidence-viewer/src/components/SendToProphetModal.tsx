/**
 * Modal: Send pack (raw zip bytes) to Prophet API (POST /v1/prophet/from-auditor-pack).
 * Optional; viewer remains offline-first.
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { runProphet, PROPHET_STORAGE_BASE_URL, PROPHET_STORAGE_API_KEY, PROPHET_STORAGE_ORG_ID, PROPHET_STORAGE_PLAN_ID } from '../lib/prophetApi';
import type { ProphetFromPackResponse } from '../lib/prophetApi';
import { verifyKeyForModal, fetchEntitlements } from '../lib/billingApi';
import ProphetHashMatchBlock from './ProphetHashMatchBlock';

const DEFAULT_BASE_URL = 'http://localhost:4004';
const DEFAULT_UPGRADE_URL = 'https://pactprotocol.com/pricing';

interface SendToProphetModalProps {
  open: boolean;
  onClose: () => void;
  rawZipBytes: Uint8Array;
  filename: string;
  /** When provided, called on successful run (e.g. to show result in Evidence tab and close). */
  onSuccess?: (result: ProphetFromPackResponse) => void;
  /** Metering from most recent Prophet run (used/limit/period_end) for runs-remaining badge. */
  metering?: { used: number; limit: number; period_end: string } | null;
}

type ProphetResponse = ProphetFromPackResponse;

function getStoredBaseUrl(): string {
  try {
    const s = localStorage.getItem(PROPHET_STORAGE_BASE_URL);
    if (s && s.trim()) return s.trim();
  } catch {
    /* ignore */
  }
  return DEFAULT_BASE_URL;
}

function getStoredApiKey(): string {
  try {
    const s = localStorage.getItem(PROPHET_STORAGE_API_KEY);
    return s ?? '';
  } catch {
    return '';
  }
}

export default function SendToProphetModal({ open, onClose, rawZipBytes, filename, onSuccess, metering }: SendToProphetModalProps) {
  const [baseUrl, setBaseUrl] = useState(getStoredBaseUrl);
  const [apiKey, setApiKey] = useState(getStoredApiKey);
  const [showKey, setShowKey] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<{ valid: true; org_id: string; plan_id: string } | { valid: false; error: string } | null>(null);
  const [entitlements, setEntitlements] = useState<{ limit: number; upgrade_url: string } | null>(null);
  const [result, setResult] = useState<ProphetResponse | null>(null);
  const [error, setError] = useState<{ status: number; text: string; isCors?: boolean; upgradeUrl?: string } | null>(null);
  const openRef = useRef(false);

  useEffect(() => {
    if (!open) {
      openRef.current = false;
      return;
    }
    setBaseUrl(getStoredBaseUrl());
    setApiKey(getStoredApiKey());
    const hadRemember = Boolean(localStorage.getItem(PROPHET_STORAGE_BASE_URL)) || Boolean(localStorage.getItem(PROPHET_STORAGE_API_KEY)?.trim());
    setRemember(hadRemember);
    setResult(null);
    setError(null);
    setEntitlements(null);
    const key = getStoredApiKey().trim();
    if (key) {
      setVerifyLoading(true);
      setVerifyStatus(null);
      openRef.current = true;
      verifyKeyForModal(key)
        .then((out) => {
          if (!openRef.current) return;
          setVerifyStatus(out);
          if (out.valid) {
            if (hadRemember) {
              try {
                localStorage.setItem(PROPHET_STORAGE_API_KEY, key);
                localStorage.setItem(PROPHET_STORAGE_ORG_ID, out.org_id);
                localStorage.setItem(PROPHET_STORAGE_PLAN_ID, out.plan_id);
              } catch {
                /* ignore */
              }
            }
            fetchEntitlements(key).then((ent) => {
              if (!openRef.current) return;
              setEntitlements(ent ? { limit: ent.prophet_runs_per_period ?? 0, upgrade_url: ent.upgrade_url ?? DEFAULT_UPGRADE_URL } : null);
            }).catch(() => {});
          }
        })
        .finally(() => {
          if (openRef.current) setVerifyLoading(false);
        });
    } else {
      setVerifyStatus(null);
    }
  }, [open]);

  const handleVerifyKey = useCallback(async () => {
    const key = apiKey.trim();
    if (!key) {
      setVerifyStatus({ valid: false, error: 'missing_api_key' });
      return;
    }
    setVerifyLoading(true);
    setVerifyStatus(null);
    setEntitlements(null);
    try {
      const out = await verifyKeyForModal(key);
      setVerifyStatus(out);
      if (out.valid) {
        if (remember) {
          try {
            localStorage.setItem(PROPHET_STORAGE_API_KEY, key);
            localStorage.setItem(PROPHET_STORAGE_ORG_ID, out.org_id);
            localStorage.setItem(PROPHET_STORAGE_PLAN_ID, out.plan_id);
          } catch {
            /* ignore */
          }
        }
        fetchEntitlements(key).then((ent) => {
          setEntitlements(ent ? { limit: ent.prophet_runs_per_period ?? 0, upgrade_url: ent.upgrade_url ?? DEFAULT_UPGRADE_URL } : null);
        }).catch(() => {});
      }
    } catch {
      setVerifyStatus({ valid: false, error: 'invalid_api_key' });
    } finally {
      setVerifyLoading(false);
    }
  }, [apiKey, remember]);

  const handleSend = useCallback(async () => {
    if (!apiKey || apiKey.trim().length === 0) {
      setError({ status: 0, text: 'missing_api_key' });
      return;
    }

    setLoading(true);
    setResult(null);
    setError(null);
    const url = (baseUrl.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');
    const key = apiKey.trim();

    if (remember) {
      try {
        localStorage.setItem(PROPHET_STORAGE_BASE_URL, url || DEFAULT_BASE_URL);
        localStorage.setItem(PROPHET_STORAGE_API_KEY, key);
      } catch {
        /* ignore */
      }
    } else {
      try {
        localStorage.removeItem(PROPHET_STORAGE_BASE_URL);
        localStorage.removeItem(PROPHET_STORAGE_API_KEY);
      } catch {
        /* ignore */
      }
    }

    try {
      const data = await runProphet(rawZipBytes, filename || 'auditor_pack.zip', url || DEFAULT_BASE_URL, key);
      setResult(data);
      onSuccess?.(data);
    } catch (err: unknown) {
      const isApiError = err && typeof err === 'object' && 'status' in err && 'message' in err;
      const apiErr = err as { status?: number; message?: string; body?: { upgrade_url?: string } };
      const status = isApiError ? apiErr.status : 0;
      const msg = isApiError ? (apiErr.message as string) : err instanceof Error ? err.message : String(err);
      const isCors = msg === 'Failed to fetch' || (typeof msg === 'string' && msg.toLowerCase().includes('cors'));
      const upgradeUrl = apiErr?.body?.upgrade_url ?? DEFAULT_UPGRADE_URL;
      setError({ status, text: msg, isCors, upgradeUrl: status === 429 ? upgradeUrl : undefined });
    } finally {
      setLoading(false);
    }
  }, [baseUrl, apiKey, remember, rawZipBytes, filename, onSuccess]);

  const handleClose = useCallback(() => {
    setResult(null);
    setError(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, handleClose]);

  if (!open) return null;

  const summary = result?.prophet_summary;
  const vs = result?.verifier_summary;

  return (
    <div className="party-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="send-prophet-modal-title">
      <div className="party-modal prophet-send-modal" style={{ maxWidth: '560px' }}>
        <div className="party-modal-header">
          <div className="party-modal-title-wrap">
            <h2 id="send-prophet-modal-title" className="party-modal-title">
              Run Prophet API
            </h2>
          </div>
          <button type="button" className="party-modal-close" onClick={handleClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="party-modal-body">
          {!result && !error && (
            <div className="prophet-send-form">
              <label className="prophet-send-label">
                Base URL
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={DEFAULT_BASE_URL}
                  className="prophet-send-input"
                  disabled={loading}
                />
              </label>
              <label className="prophet-send-label">
                API key (x-api-key)
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Optional"
                  className="prophet-send-input"
                  disabled={loading}
                  autoComplete="off"
                />
              </label>
              <label className="prophet-send-remember">
                <input type="checkbox" checked={showKey} onChange={(e) => setShowKey(e.target.checked)} disabled={loading} />
                Show key
              </label>
              <label className="prophet-send-remember">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} disabled={loading} />
                Remember
              </label>
              {(!apiKey.trim() || (verifyStatus !== null && !verifyStatus.valid)) && (
                <p className="prophet-send-helper" style={{ margin: '0 0 0.5rem 0', fontSize: 'var(--font-size-sm)', color: 'var(--muted)' }}>
                  Paste a billing API key and click Verify key.
                </p>
              )}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className="prophet-send-btn"
                  onClick={handleVerifyKey}
                  disabled={loading || verifyLoading}
                  title="Billing must have ENABLE_CORS=true for Verify key from browser."
                >
                  {verifyLoading ? 'Verifying…' : 'Verify key'}
                </button>
                <button
                  type="button"
                  className="prophet-send-btn"
                  onClick={handleSend}
                  disabled={loading || verifyLoading || !apiKey.trim() || (verifyStatus !== null && !verifyStatus.valid)}
                >
                  {loading ? 'Sending…' : 'Send'}
                </button>
                {verifyStatus && (
                  <span className="prophet-verify-inline" role="status">
                    {verifyStatus.valid ? (
                      <>
                        ✅ valid ({verifyStatus.plan_id})
                        {' • '}
                        Prophet runs: {metering?.used ?? '—'}/{metering?.limit ?? entitlements?.limit ?? '—'}
                        {(metering?.period_end ?? '').length > 0 && ` • resets ${metering.period_end}`}
                        {verifyStatus.plan_id === 'free' && entitlements?.upgrade_url && (
                          <>
                            {' • '}
                            <a href={entitlements.upgrade_url} target="_blank" rel="noopener noreferrer" className="prophet-upgrade-link">
                              Upgrade
                            </a>
                          </>
                        )}
                      </>
                    ) : (
                      <>❌ {verifyStatus.error}</>
                    )}
                  </span>
                )}
              </div>
            </div>
          )}
          {loading && (
            <div className="prophet-send-loading" aria-live="polite">
              Sending pack…
            </div>
          )}
          {error && !loading && (
            <div className="prophet-send-error">
              <p>
                <strong>Error</strong> ({error.status || 'network'})
              </p>
              <p>
                {error.status === 401 || error.text === 'missing_api_key'
                  ? 'This key is not valid on the current billing database. Create a new key or verify your key.'
                  : error.status === 429
                    ? 'Prophet run quota exceeded for this period.'
                    : error.text}
              </p>
              {error.status === 429 && error.upgradeUrl && (
                <div className="prophet-send-upgrade-panel" style={{ marginTop: '0.75rem', padding: 'var(--s2)', background: 'var(--bg-2)', borderRadius: 'var(--radius-btn)', border: '1px solid var(--border-subtle)' }}>
                  <p style={{ margin: '0 0 0.5rem 0', fontSize: 'var(--font-size-sm)' }}>Upgrade for more Prophet runs.</p>
                  <a href={error.upgradeUrl} target="_blank" rel="noopener noreferrer" className="viewer-toolbar-btn viewer-toolbar-btn-accent" style={{ display: 'inline-block' }}>
                    Upgrade
                  </a>
                </div>
              )}
              {(error.status === 401 || error.text === 'missing_api_key') && (
                <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="prophet-send-btn prophet-send-back"
                    onClick={handleVerifyKey}
                    disabled={verifyLoading}
                    title="Billing must have ENABLE_CORS=true for Verify key from browser."
                  >
                    {verifyLoading ? 'Verifying…' : 'Verify key'}
                  </button>
                  {verifyStatus && (
                    <span className="prophet-verify-inline" role="status">
                      {verifyStatus.valid ? (
                        <>✅ valid ({verifyStatus.plan_id})</>
                      ) : (
                        <>❌ {verifyStatus.error}</>
                      )}
                    </span>
                  )}
                </div>
              )}
              {error.isCors && (
                <p className="prophet-send-cors-note">
                  If you see CORS errors, enable CORS in prophet-api (Fastify CORS allowlist for localhost).
                </p>
              )}
              <button type="button" className="prophet-send-back" onClick={() => { setError(null); setVerifyStatus(null); }}>
                Back
              </button>
            </div>
          )}
          {result && !loading && !error && (
            <div className="prophet-send-result">
              <ProphetHashMatchBlock
                hashMatch={result.prophet_snapshot_hash_match}
                recomputedHash={result.prophet_snapshot_recomputed_hash}
              />
              {summary && (
                <>
                  <div className="prophet-send-row">
                    <span className="prophet-send-meta-label">snapshot_quality</span>
                    <span>{summary.snapshot_quality ?? '—'}</span>
                  </div>
                  {summary.context_quality != null && (
                    <div className="prophet-send-row">
                      <span className="prophet-send-meta-label">context_quality</span>
                      <span>{summary.context_quality}</span>
                    </div>
                  )}
                  {summary.quality_gate && (
                    <div className="prophet-send-row">
                      <span className="prophet-send-meta-label">quality_gate</span>
                      <span>
                        passed: [{summary.quality_gate.passed?.join(', ') ?? ''}]; failed: [{summary.quality_gate.failed?.join(', ') ?? ''}]
                      </span>
                    </div>
                  )}
                  {vs != null && (
                    <div className="prophet-send-row">
                      <span className="prophet-send-meta-label">Verifier</span>
                      <span className={vs.ok ? 'prophet-send-verifier-ok' : 'prophet-send-verifier-fail'}>{vs.ok ? 'OK' : 'FAIL'}</span>
                      <span className="prophet-send-meta-muted">
                        checksums_ok={String(vs.checksums_ok)} recompute_ok={String(vs.recompute_ok)} prophet_present={String(vs.prophet_present)}
                      </span>
                    </div>
                  )}
                  {summary.warnings && summary.warnings.length > 0 && (
                    <div className="prophet-send-row">
                      <span className="prophet-send-meta-label">warnings</span>
                      <ul className="prophet-send-list">
                        {summary.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {summary.explanation && (
                    <div className="prophet-send-row prophet-send-explanation">
                      <span className="prophet-send-meta-label">explanation</span>
                      <p>{summary.explanation}</p>
                    </div>
                  )}
                  {summary.top_contexts && summary.top_contexts.length > 0 && (
                    <div className="prophet-send-top-contexts">
                      <span className="prophet-send-meta-label">top_contexts</span>
                      <div className="prophet-send-table-wrap">
                        <table className="prophet-send-table">
                          <thead>
                            <tr>
                              <th>context_key_used</th>
                              <th>sample_size_used</th>
                              <th>confidence</th>
                              <th>context_level_used</th>
                              <th>stability_score</th>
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
              {!summary && result.message && <p>{result.message}</p>}
              <div className="evidence-prophet-result-actions" style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="button" className="evidence-prophet-rerun" onClick={() => { setResult(null); setError(null); }} disabled={loading}>
                  Edit key
                </button>
                <button type="button" className="evidence-prophet-rerun" onClick={handleSend} disabled={loading}>
                  {loading ? 'Sending…' : 'Re-run'}
                </button>
                <button type="button" className="prophet-send-back" onClick={handleClose}>
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
