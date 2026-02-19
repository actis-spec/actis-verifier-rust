/**
 * Demos tab: 4 demo cards loading from /demo-packs/*.zip (single canonical place).
 * Shows stale-demo banner when loaded pack has constitution mismatch; no verification logic changes.
 * Treats non-200 or text/html response as missing demo packs; shows banner and per-card READY/MISSING status.
 */

import { useCallback, useEffect, useState } from 'react';
import { badgeToneToCssClass, getOutcomeBadgeStyle } from '../lib/badgeSemantics';
import { checkDemoPackAvailable, DEMO_PACKS, loadDemoPack, type LoadDemoPackResult } from '../lib/demoPacks';
import type { AuditorPackData } from '../types';

const REFRESH_CMD = 'pnpm evidence-viewer:demo-packs';
const DEMO_PACKS_MISSING_MSG = 'Demo packs not found. Run: pnpm evidence-viewer:demo-packs';

type PackAvailability = 'pending' | 'ready' | 'missing';

type CardLoadStatus = 'idle' | 'loaded' | 'stale' | 'missing' | 'error';

interface DemoCardsProps {
  onDemoLoaded: (data: AuditorPackData, demoId: string) => void;
  onLoadStart: () => void;
  onLoadEnd: () => void;
  isLoading: boolean;
  onError?: (message: string) => void;
  demoStale: boolean;
  loadedDemoFingerprint?: { zip: string; constitution: string; transcript: string } | null;
  loadedDemoId?: string | null;
}

function getCardStatus(
  cardId: string,
  loadedDemoId: string | null | undefined,
  demoStale: boolean,
  cardError: Record<string, { reason: 'missing' | 'error'; message?: string }>
): CardLoadStatus {
  const err = cardError[cardId];
  if (err?.reason === 'missing') return 'missing';
  if (err?.reason === 'error') return 'error';
  if (loadedDemoId === cardId) return demoStale ? 'stale' : 'loaded';
  return 'idle';
}

export default function DemoCards({
  onDemoLoaded,
  onLoadStart,
  onLoadEnd,
  isLoading,
  onError,
  demoStale,
  loadedDemoFingerprint,
  loadedDemoId,
}: DemoCardsProps) {
  const [loadingCardId, setLoadingCardId] = useState<string | null>(null);
  const [cardError, setCardError] = useState<Record<string, { reason: 'missing' | 'error'; message?: string }>>({});
  const [demoPacksMissing, setDemoPacksMissing] = useState(false);
  const [packStatus, setPackStatus] = useState<Record<string, PackAvailability>>({});

  const baseUrl = (import.meta.env.BASE_URL || '/').replace(/\/$/, '') || '';

  useEffect(() => {
    let cancelled = false;
    DEMO_PACKS.forEach((meta) => {
      checkDemoPackAvailable(meta.urlPath, baseUrl).then((ok) => {
        if (!cancelled) {
          setPackStatus((prev) => ({ ...prev, [meta.id]: ok ? 'ready' : 'missing' }));
        }
      });
    });
    return () => {
      cancelled = true;
    };
  }, [baseUrl]);

  const clearCardError = useCallback((demoId: string) => {
    setCardError((prev) => {
      const next = { ...prev };
      delete next[demoId];
      return next;
    });
  }, []);
  const [copiedRefreshCmd, setCopiedRefreshCmd] = useState(false);

  const loadDemo = useCallback(
    async (demoId: string) => {
      if (demoStale || isLoading) return;
      clearCardError(demoId);
      setLoadingCardId(demoId);
      onLoadStart();
      let result: LoadDemoPackResult;
      try {
        result = await loadDemoPack(demoId, baseUrl);
      } finally {
        setLoadingCardId(null);
        onLoadEnd();
      }
      if (result.ok) {
        onDemoLoaded(result.data, demoId);
        return;
      }
      if (result.reason === 'missing') {
        setDemoPacksMissing(true);
        setCardError((prev) => ({ ...prev, [demoId]: { reason: 'missing' } }));
        return;
      }
      setCardError((prev) => ({ ...prev, [demoId]: { reason: 'error', message: result.message } }));
      onError?.(result.message);
    },
    [baseUrl, demoStale, isLoading, onDemoLoaded, onLoadStart, onLoadEnd, onError, clearCardError]
  );

  const copyRefreshCmd = useCallback(() => {
    navigator.clipboard.writeText(REFRESH_CMD).then(
      () => {
        setCopiedRefreshCmd(true);
        setTimeout(() => setCopiedRefreshCmd(false), 2000);
      },
      () => onError?.('Failed to copy')
    );
  }, [onError]);

  return (
    <div className="demo-cards-wrap">
      {demoStale && (
        <div className="demo-cards-stale-banner" role="alert">
          Stale demo pack. Regenerate demos.
        </div>
      )}
      {demoPacksMissing && (
        <div className="demo-cards-missing-banner" role="alert">
          {DEMO_PACKS_MISSING_MSG}
        </div>
      )}

      <h2 className="demo-cards-header">Demos</h2>
      <p className="demo-cards-note">
        Loads packs from /demo-packs.
      </p>

      <div className="demo-cards-grid">
        {DEMO_PACKS.map((meta) => {
          const status = getCardStatus(meta.id, loadedDemoId, demoStale, cardError);
          const isThisLoading = loadingCardId === meta.id;
          const err = cardError[meta.id];
          const isLoaded = loadedDemoId === meta.id;
          const fingerprint = isLoaded ? loadedDemoFingerprint : null;

          return (
            <div key={meta.id} className="demo-card">
              <div className="demo-card-header">
                <h4 className="demo-card-title">{meta.title}</h4>
                <span className={`demo-card-outcome ${badgeToneToCssClass(getOutcomeBadgeStyle(meta.expectedOutcome))}`}>
                  {meta.expectedOutcome}
                </span>
              </div>
              <p className="demo-card-desc">{meta.description}</p>
              <p className="demo-card-source" title={meta.urlPath}>
                Source: {meta.urlPath}
              </p>
              <p className="demo-card-availability">
                Status: {packStatus[meta.id] === 'ready' ? 'READY' : packStatus[meta.id] === 'missing' ? 'MISSING' : '…'}
              </p>
              <div className="demo-card-actions">
                <button
                  type="button"
                  className="demo-card-load-btn"
                  onClick={() => (demoPacksMissing ? copyRefreshCmd() : loadDemo(meta.id))}
                  disabled={isLoading || demoStale || isThisLoading}
                >
                  {isThisLoading ? (
                    <>
                      <span className="demo-card-spinner" aria-hidden />
                      Loading…
                    </>
                  ) : demoPacksMissing ? (
                    'Copy refresh command'
                  ) : (
                    'Load demo'
                  )}
                </button>
              </div>
              {/* Status line after load attempt */}
              {status === 'loaded' && (
                <p className="demo-card-status demo-card-status--loaded">Loaded</p>
              )}
              {status === 'stale' && (
                <p className="demo-card-status demo-card-status--stale">Stale: regenerate demos</p>
              )}
              {status === 'missing' && (
                <p className="demo-card-status demo-card-status--missing">Missing</p>
              )}
              {status === 'error' && err?.reason === 'error' && (
                <div className="demo-card-status-wrap">
                  <p className="demo-card-status demo-card-status--error" title={err.message}>
                    Error{err.message ? `: ${err.message}` : ''}
                  </p>
                  <button type="button" className="demo-card-try-again" onClick={() => loadDemo(meta.id)}>
                    Try again
                  </button>
                </div>
              )}
              {fingerprint && (
                <p className="demo-card-fingerprint" title="Evidence fingerprint">
                  zip={fingerprint.zip} · constitution={fingerprint.constitution} · transcript={fingerprint.transcript}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="demo-cards-refresh-footer">
        <span>Refresh demos: {REFRESH_CMD}</span>
        <button type="button" className="demo-cards-refresh-copy" onClick={copyRefreshCmd}>
          {copiedRefreshCmd ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}
