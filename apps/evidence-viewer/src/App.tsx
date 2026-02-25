import { useState, useEffect, useRef, useCallback } from 'react';
import FileUpload from './components/FileUpload';
import DemoCards from './components/DemoCards';
import ExecutionSummaryPanel from './components/ExecutionSummaryPanel';
import RoundsTimeline from './components/RoundsTimeline';
import OutcomePanel from './components/OutcomePanel';
import ExpertOpinionsPanel from './components/ExpertOpinionsPanel';
import IntegrityPanel from './components/IntegrityPanel';
import WarningsAndExceptionsPanel from './components/WarningsAndExceptionsPanel';
import ResponsibilityPanel from './components/ResponsibilityPanel';
import ProphetPanel from './components/ProphetPanel';
import InsurancePanel from './components/InsurancePanel';
import EvidenceFilesPanel from './components/EvidenceFilesPanel';
import VerifyBlock from './components/VerifyBlock';
import ExportPDFButton from './components/ExportPDFButton';
import ExportInsurerPDFButton from './components/ExportInsurerPDFButton';
import SendToProphetModal from './components/SendToProphetModal';
import EvidenceProphetResultPanel from './components/EvidenceProphetResultPanel';
import ClaimsAndFollowUpSection from './components/ClaimsAndFollowUpSection';
import SummaryPanel from './components/SummaryPanel';
import RecentPacks, { getRecentPacks, addToRecentPacks, type RecentPackEntry } from './components/RecentPacks';
import type { AttachmentEntry } from './components/AttachmentsDropZone';
import PartyModal from './components/PartyModal';
import { loadPackFromFile, PackLoadError } from './lib/loadPack';
import { loadPassportSnapshotFromFile, PassportSnapshotLoadError } from './lib/loadPassportSnapshot';
import { getIntegrityVerdict } from './lib/integrityVerdict';
import { runProphet, getStoredProphetSettings, hasStoredProphetSettings } from './lib/prophetApi';
import type { ProphetFromPackResponse, ProphetMetering } from './lib/prophetApi';
import { fetchEntitlements, type Entitlements } from './lib/billingApi';
import type { AuditorPackData, PackVerifyResultView, ReplayVerifyResultView } from './types';
import type { PassportSnapshotView } from './types';
import './App.css';

export const SNAPSHOT_LOADER_BUTTON_ID = 'snapshot-loader-btn';

/** SessionStorage keys for last-loaded pack (for quick compare after refresh). Name stored so restored pack is not masked as "last-pack.zip". */
const LAST_PACK_KEY = 'evidence-viewer-last-pack';
const LAST_PACK_NAME_KEY = 'evidence-viewer-last-pack-name';
const MAX_LAST_PACK_BYTES = 1024 * 1024; // 1MB (same as RecentPacks blob storage)

/** LocalStorage key for landing tab (Upload vs Demos). Persisted so returning users keep their last tab. */
const LANDING_TAB_KEY = 'evidence-viewer-landing-tab';
type LandingTab = 'upload' | 'demos';

function getInitialLandingTab(): LandingTab {
  try {
    const stored = localStorage.getItem(LANDING_TAB_KEY);
    if (stored === 'upload' || stored === 'demos') return stored;
  } catch {
    /* ignore */
  }
  return 'upload';
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(binary);
}

function base64ToBlob(b64: string): Blob {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: 'application/zip' });
}

const VIEWER_TABS = [
  { id: 'summary', label: 'Summary' },
  { id: 'execution', label: 'Execution' },
  { id: 'technical-verification', label: 'Verification' },
  { id: 'explanation-responsibility', label: 'Outcome' },
  { id: 'insurance-claims', label: 'Claims' },
  { id: 'evidence', label: 'Evidence' },
] as const;

function truncateFilename(name: string, len: number): string {
  if (name.length <= len) return name;
  return name.slice(0, 8) + '…' + name.slice(-Math.min(len - 9, 12));
}

/** Map demo zip filename to demo id (e.g. auditor_pack_success.zip -> success). */
function demoZipNameToId(zipName: string): string {
  const map: Record<string, string> = {
    'auditor_pack_success.zip': 'success',
    'auditor_pack_101.zip': '101',
    'auditor_pack_timeout.zip': 'timeout',
    'auditor_pack_semantic_tampered.zip': 'tamper',
  };
  return map[zipName] ?? zipName.replace(/\.zip$/, '');
}

function App() {
  const [packData, setPackData] = useState<AuditorPackData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentEntry[]>([]);
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [partyModalPubkey, setPartyModalPubkey] = useState<string | null>(null);
  const [globalPassportSnapshot, setGlobalPassportSnapshot] = useState<PassportSnapshotView | null>(null);
  const [globalPassportSnapshotFileName, setGlobalPassportSnapshotFileName] = useState<string | null>(null);
  const [snapshotLoadError, setSnapshotLoadError] = useState<string | null>(null);
  const [activeViewerTab, setActiveViewerTab] = useState<string>('summary');
  const [recentPacks, setRecentPacks] = useState<RecentPackEntry[]>(() => getRecentPacks());
  const [landingTab, setLandingTab] = useState<LandingTab>(getInitialLandingTab);
  const [demoStale, setDemoStale] = useState(false);
  const [lastLoadedDemoId, setLastLoadedDemoId] = useState<string | null>(null);
  const [lastLoadedDemoFingerprint, setLastLoadedDemoFingerprint] = useState<{
    zip: string;
    constitution: string;
    transcript: string;
  } | null>(null);
  const snapshotFileInputRef = useRef<HTMLInputElement>(null);
  const exportDropdownRef = useRef<HTMLDetailsElement>(null);
  const [kebabOpen, setKebabOpen] = useState(false);
  const [prophetSendModalOpen, setProphetSendModalOpen] = useState(false);
  const [inlineProphetResult, setInlineProphetResult] = useState<ProphetFromPackResponse | null>(null);
  const [inlineProphetLoading, setInlineProphetLoading] = useState(false);
  const [inlineProphetError, setInlineProphetError] = useState<{ message: string; status?: number } | null>(null);
  const [prophetMetering, setProphetMetering] = useState<ProphetMetering | null>(null);
  const [entitlements, setEntitlements] = useState<Entitlements | null>(null);
  const [upgradeModal, setUpgradeModal] = useState<{ message: string; upgrade_url: string } | null>(null);
  const openProphetModalFromEvidenceTabRef = useRef(false);
  const kebabMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!kebabOpen) return;
    const handle = (e: MouseEvent) => {
      if (kebabMenuRef.current?.contains(e.target as Node)) return;
      if ((e.target as Element)?.closest('.viewer-toolbar-kebab-wrap')) return;
      setKebabOpen(false);
    };
    document.addEventListener('click', handle);
    return () => document.removeEventListener('click', handle);
  }, [kebabOpen]);

  useEffect(() => {
    if (!packData) return;
    const { apiKey } = getStoredProphetSettings();
    if (!apiKey?.trim()) return;
    fetchEntitlements(apiKey).then(setEntitlements).catch(() => setEntitlements(null));
  }, [packData]);

  const setLandingTabPersisted = useCallback((tab: LandingTab) => {
    setLandingTab(tab);
    try {
      localStorage.setItem(LANDING_TAB_KEY, tab);
    } catch {
      /* ignore */
    }
  }, []);

  const openParty = (pubkey: string) => {
    setPartyModalPubkey(pubkey);
    setPartyModalOpen(true);
  };
  const closeParty = () => {
    setPartyModalOpen(false);
    setPartyModalPubkey(null);
  };

  const effectiveSnapshot: PassportSnapshotView | null | undefined =
    globalPassportSnapshot ?? packData?.boxerSnapshot ?? null;

  const handlePassportSnapshotFile = useCallback(async (file: File) => {
    setSnapshotLoadError(null);
    try {
      const snapshot = await loadPassportSnapshotFromFile(file);
      setGlobalPassportSnapshot(snapshot);
      setGlobalPassportSnapshotFileName(file.name);
    } catch (e) {
      setSnapshotLoadError(e instanceof PassportSnapshotLoadError ? e.message : 'Failed to load snapshot');
      setGlobalPassportSnapshot(null);
      setGlobalPassportSnapshotFileName(null);
    }
  }, []);

  const clearPassportSnapshot = useCallback(() => {
    setGlobalPassportSnapshot(null);
    setGlobalPassportSnapshotFileName(null);
    setSnapshotLoadError(null);
    if (snapshotFileInputRef.current) snapshotFileInputRef.current.value = '';
  }, []);

  const runProphetFromEvidenceTab = useCallback(() => {
    if (!packData?.rawZipBytes) return;
    const filename = packData.fileName || packData.zipFile?.name || 'auditor_pack.zip';
    if (hasStoredProphetSettings()) {
      setInlineProphetError(null);
      setInlineProphetLoading(true);
      const { baseUrl, apiKey } = getStoredProphetSettings();
      runProphet(packData.rawZipBytes, filename, baseUrl, apiKey || undefined)
        .then((data) => {
          setInlineProphetResult(data);
          setInlineProphetError(null);
          if (data.metering) setProphetMetering(data.metering);
        })
        .catch((err: unknown) => {
          const apiErr = err as { status?: number; message?: string; body?: { error?: string; upgrade_url?: string; message?: string } };
          const msg = apiErr?.message ?? String(err);
          setInlineProphetError({ message: msg, status: apiErr?.status });
          setInlineProphetResult(null);
          if (apiErr?.status === 429 || apiErr?.status === 403) {
            const upgradeUrl = apiErr?.body?.upgrade_url ?? 'https://pactprotocol.com/pricing';
            const hint = apiErr?.status === 429
              ? 'Prophet run quota exceeded for this period.'
              : 'This feature is not included in your plan.';
            setUpgradeModal({ message: hint, upgrade_url: upgradeUrl });
          }
        })
        .finally(() => setInlineProphetLoading(false));
    } else {
      setProphetSendModalOpen(true);
    }
  }, [packData]);

  const handleFileSelect = async (file: File, verifyPath?: string) => {
    if (verifyPath != null) {
      setPackData(null);
      setAttachments([]);
      setError(null);
      setDemoStale(false);
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await loadPackFromFile(file);
      setInlineProphetResult(null);
      setInlineProphetError(null);
      setPackData(
        verifyPath != null
          ? { ...data, source: 'demo_public', demoPublicPath: verifyPath }
          : data
      );
      if (verifyPath?.startsWith('demo-packs/')) {
        const zipName = verifyPath.replace('demo-packs/', '');
        setLastLoadedDemoId(demoZipNameToId(zipName));
        const pv = data.packVerifyResult as { mismatches?: string[] } | undefined;
        const mismatches = pv?.mismatches ?? [];
        const hasConstitutionMismatch = mismatches.some((m) => /Constitution|manifest|Missing constitution|NON_STANDARD/i.test(m));
        if (hasConstitutionMismatch) setDemoStale(true);
        const zipPrefix = (data.zipSha256 ?? '').slice(0, 8) || '—';
        const constitutionHash = data.manifest?.constitution_hash ?? data.gcView?.constitution?.hash ?? '';
        const constitutionPrefix = constitutionHash.slice(0, 8) || '—';
        const tid = data.manifest?.transcript_id ?? '';
        const transcriptPrefix = tid.startsWith('transcript-') ? tid.slice(11, 19) : tid.slice(0, 8) || '—';
        setLastLoadedDemoFingerprint({ zip: zipPrefix, constitution: constitutionPrefix, transcript: transcriptPrefix });
      } else {
        setLastLoadedDemoId(null);
        setLastLoadedDemoFingerprint(null);
      }
      if (file.size <= MAX_LAST_PACK_BYTES) {
        try {
          const buf = await file.arrayBuffer();
          const b64 = arrayBufferToBase64(buf);
          sessionStorage.setItem(LAST_PACK_KEY, b64);
          sessionStorage.setItem(LAST_PACK_NAME_KEY, file.name);
          const next = addToRecentPacks(file.name, b64, getRecentPacks());
          setRecentPacks(next);
        } catch {
          sessionStorage.removeItem(LAST_PACK_KEY);
          sessionStorage.removeItem(LAST_PACK_NAME_KEY);
          const next = addToRecentPacks(file.name, null, getRecentPacks());
          setRecentPacks(next);
        }
      } else {
        sessionStorage.removeItem(LAST_PACK_KEY);
        sessionStorage.removeItem(LAST_PACK_NAME_KEY);
        const next = addToRecentPacks(file.name, null, getRecentPacks());
        setRecentPacks(next);
      }
    } catch (err) {
      if (err instanceof PackLoadError) {
        const found = err.foundPaths.length > 0
          ? `\n\nFound paths in ZIP:\n${err.foundPaths.map((p) => `  • ${p}`).join('\n')}`
          : '\n\nZIP appears empty or has no recognized entries.';
        setError(`Invalid auditor pack. Missing: ${err.missing.join(', ')}.${found}`);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to parse auditor pack');
      }
      setPackData(null);
      setInlineProphetResult(null);
      setInlineProphetError(null);
      setAttachments([]);
    } finally {
      setIsLoading(false);
    }
  };

  /** Apply preloaded demo pack data (from loadDemoPack). Avoids double parse. */
  const handleDemoLoaded = useCallback(
    (data: AuditorPackData, demoId: string) => {
      setError(null);
      setPackData(data);
      setLastLoadedDemoId(demoId);
      const pv = data.packVerifyResult as { mismatches?: string[] } | undefined;
      const mismatches = pv?.mismatches ?? [];
      const hasConstitutionMismatch = mismatches.some((m) => /Constitution|manifest|Missing constitution|NON_STANDARD/i.test(m));
      if (hasConstitutionMismatch) setDemoStale(true);
      const zipPrefix = (data.zipSha256 ?? '').slice(0, 8) || '—';
      const constitutionHash = data.manifest?.constitution_hash ?? data.gcView?.constitution?.hash ?? '';
      const constitutionPrefix = constitutionHash.slice(0, 8) || '—';
      const tid = data.manifest?.transcript_id ?? '';
      const transcriptPrefix = tid.startsWith('transcript-') ? tid.slice(11, 19) : tid.slice(0, 8) || '—';
      setLastLoadedDemoFingerprint({ zip: zipPrefix, constitution: constitutionPrefix, transcript: transcriptPrefix });
      const fileName = data.fileName ?? data.zipFile?.name ?? 'demo.zip';
      if (data.zipFile && data.zipFile.size <= MAX_LAST_PACK_BYTES) {
        data.zipFile.arrayBuffer().then(
          (buf) => {
            const b64 = arrayBufferToBase64(buf);
            sessionStorage.setItem(LAST_PACK_KEY, b64);
            sessionStorage.setItem(LAST_PACK_NAME_KEY, fileName);
            setRecentPacks((prev) => addToRecentPacks(fileName, b64, prev));
          },
          () => {
            sessionStorage.removeItem(LAST_PACK_KEY);
            sessionStorage.removeItem(LAST_PACK_NAME_KEY);
            setRecentPacks((prev) => addToRecentPacks(fileName, null, prev));
          }
        );
      } else {
        sessionStorage.removeItem(LAST_PACK_KEY);
        sessionStorage.removeItem(LAST_PACK_NAME_KEY);
        setRecentPacks((prev) => addToRecentPacks(fileName, null, prev));
      }
    },
    []
  );

  // Restore last-loaded pack from sessionStorage (for quick compare after refresh). Use stored name so real upload is not masked as "last-pack.zip".
  // In dev mode, skip restoration so the opening window is always the home (Upload/Demos).
  useEffect(() => {
    if (import.meta.env.DEV) return;
    const stored = sessionStorage.getItem(LAST_PACK_KEY);
    if (!stored) return;
    (async () => {
      try {
        const blob = base64ToBlob(stored);
        const name = sessionStorage.getItem(LAST_PACK_NAME_KEY);
        const file = new File([blob], name ?? 'last-pack.zip', { type: 'application/zip' });
        const data = await loadPackFromFile(file);
        setInlineProphetResult(null);
        setInlineProphetError(null);
        setPackData(data);
      } catch {
        sessionStorage.removeItem(LAST_PACK_KEY);
        sessionStorage.removeItem(LAST_PACK_NAME_KEY);
      }
    })();
  }, []);

  const handleRecentSelect = useCallback(async (entry: RecentPackEntry) => {
    if (entry.blobBase64) {
      setIsLoading(true);
      setError(null);
      try {
        const blob = base64ToBlob(entry.blobBase64);
        const file = new File([blob], entry.name, { type: 'application/zip' });
        const data = await loadPackFromFile(file);
        setInlineProphetResult(null);
        setInlineProphetError(null);
        setPackData(data);
        setAttachments([]);
      } catch (err) {
        setError(err instanceof PackLoadError ? err.message : 'Failed to load pack');
        setPackData(null);
        setInlineProphetResult(null);
        setInlineProphetError(null);
      } finally {
        setIsLoading(false);
      }
    } else {
      setError(`Pack "${entry.name}" was not stored (file too large). Load the file again.`);
    }
  }, []);

  // Listen for demo pack load events
  const openEvidenceTabToProphet = useCallback(() => {
    setActiveViewerTab('evidence');
    setTimeout(() => document.getElementById('evidence-prophet-section')?.scrollIntoView({ behavior: 'smooth' }), 100);
  }, []);

  // Listen for demo pack load events
  useEffect(() => {
    const handleDemoPack = (event: CustomEvent<{ file: File }>) => {
      handleFileSelect(event.detail.file);
    };
    window.addEventListener('loadDemoPack', handleDemoPack as EventListener);
    return () => {
      window.removeEventListener('loadDemoPack', handleDemoPack as EventListener);
    };
  }, []);

  // Listen for expand-section: switch to the tab with that id (support legacy ids)
  useEffect(() => {
    const handler = (e: CustomEvent<{ id: string }>) => {
      const id = e.detail?.id;
      if (!id) return;
      if (VIEWER_TABS.some((t) => t.id === id)) {
        setActiveViewerTab(id);
        return;
      }
      if (id === 'explanation' || id === 'responsibility' || id === 'trust-signals') setActiveViewerTab('explanation-responsibility');
      if (id === 'claims-followup' || id === 'insurance') setActiveViewerTab('insurance-claims');
    };
    window.addEventListener('expand-section', handler as EventListener);
    return () => window.removeEventListener('expand-section', handler as EventListener);
  }, []);

  return (
    <div className="app">
      {/* Single compact header: Home (Upload/Demos) or Loaded (Back) */}
      <header className="viewer-compact-header" role="banner">
        <div className="viewer-compact-brand-wrap">
          <div className="viewer-compact-brand">
            <span className="viewer-compact-wordmark">pact<span className="app-title-underscore">_</span></span>
            <span className="viewer-compact-title">Evidence Viewer</span>
          </div>
          <p className="viewer-compact-disclaimer">Read-only evidence viewer for Auditor Packs.</p>
        </div>
        {!packData && (
          <nav className="console-tabs" role="tablist" aria-label="Home">
            <button
              id="landing-tab-upload"
              type="button"
              role="tab"
              aria-selected={landingTab === 'upload'}
              className={`console-tab ${landingTab === 'upload' ? 'console-tab--active' : ''}`}
              onClick={() => setLandingTabPersisted('upload')}
            >
              Upload
            </button>
            <button
              id="landing-tab-demos"
              type="button"
              role="tab"
              aria-selected={landingTab === 'demos'}
              className={`console-tab ${landingTab === 'demos' ? 'console-tab--active' : ''}`}
              onClick={() => setLandingTabPersisted('demos')}
            >
              Demos
            </button>
          </nav>
        )}
      </header>

      {!packData ? (
        <main className="app-main console-main-wrap">
            <div className="console-page container">
              <div className="console-grid">
                <aside className="console-rail">
                  <div className="console-rail-card">
                    {recentPacks.length > 0 ? (
                      <RecentPacks recent={recentPacks} onSelect={handleRecentSelect} isLoading={isLoading} />
                    ) : (
                      <>
                        <span className="recent-packs-label">Recent Packs</span>
                        <p className="console-rail-empty">No recent packs</p>
                      </>
                    )}
                  </div>
                  <div className="console-rail-card">
                    <VerifyBlock packData={null} />
                  </div>
                  <div className="console-rail-card console-rail-tip">
                    <p className="console-tip-text">Tip: Run from repo root to verify a loaded pack.</p>
                  </div>
                </aside>
                <div className="console-main" role="main">
                  {landingTab === 'upload' && (
                    <div className="console-upload-panel" role="tabpanel" aria-labelledby="landing-tab-upload">
                      <div className="console-dropzone-wrap">
                        <FileUpload
                          onFileSelect={handleFileSelect}
                          onError={(msg) => setError(msg || null)}
                          isLoading={isLoading}
                        />
                      </div>
                      <p className="console-upload-hint">Or pick from Recent Packs</p>
                    </div>
                  )}

                  {landingTab === 'demos' && (
                    <div className="console-demos-panel" role="tabpanel" aria-labelledby="landing-tab-demos">
                      <DemoCards
                        onDemoLoaded={handleDemoLoaded}
                        onLoadStart={() => { setIsLoading(true); setError(null); }}
                        onLoadEnd={() => setIsLoading(false)}
                        isLoading={isLoading}
                        onError={(msg: string) => setError(msg)}
                        demoStale={demoStale}
                        loadedDemoFingerprint={lastLoadedDemoFingerprint}
                        loadedDemoId={lastLoadedDemoId}
                      />
                    </div>
                  )}

                  {error && (
                    <div className="error-message console-error" role="alert">
                      <strong>Error:</strong> {error}
                    </div>
                  )}
                </div>
              </div>
            </div>
        </main>
      ) : (
        <>
          {/* Loaded-pack: toolbar + sticky tabs (header is shared above) */}
          <div className="viewer-compact-shell">
            <div className="viewer-toolbar">
              <button
                type="button"
                className="viewer-back-link"
                onClick={() => {
                  setPackData(null);
                  setInlineProphetResult(null);
                  setInlineProphetError(null);
                  setAttachments([]);
                }}
                aria-label="Back"
              >
                ←
              </button>
              <div className="viewer-toolbar-right">
                <div className="viewer-status-bar" role="status" aria-label="Load status">
                  <span className="viewer-status-item viewer-status-loaded">
                    <span className="viewer-status-dot" aria-hidden>●</span>
                    Pack: LOADED
                  </span>
                  <span className={effectiveSnapshot != null ? 'viewer-status-item viewer-status-loaded' : 'viewer-status-item viewer-status-not-loaded'}>
                    <span className="viewer-status-dot" aria-hidden>●</span>
                    Snapshot: {effectiveSnapshot != null ? 'LOADED' : 'NOT LOADED'}
                    {effectiveSnapshot != null && (
                      <>
                        {effectiveSnapshot.version != null && ` (${effectiveSnapshot.version})`}
                        {globalPassportSnapshotFileName && (
                          <span className="viewer-status-filename" title={globalPassportSnapshotFileName}>
                            {' '}{truncateFilename(globalPassportSnapshotFileName, 24)}
                          </span>
                        )}
                        {globalPassportSnapshot != null && (
                          <button
                            type="button"
                            className="viewer-status-clear-btn"
                            onClick={clearPassportSnapshot}
                            aria-label="Clear passport snapshot"
                          >
                            Clear
                          </button>
                        )}
                      </>
                    )}
                  </span>
                </div>
                {(prophetMetering != null && getStoredProphetSettings().apiKey) && (
                  <span className="viewer-prophet-runs-remaining" role="status">
                    Prophet runs: {prophetMetering.used}/{prophetMetering.limit}
                  </span>
                )}
                <div className="viewer-toolbar-actions">
                {effectiveSnapshot == null && (
                  <>
                    <input
                      ref={snapshotFileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="viewer-snapshot-input-hidden"
                      aria-hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handlePassportSnapshotFile(f);
                        e.target.value = '';
                      }}
                    />
                    <button
                      id={SNAPSHOT_LOADER_BUTTON_ID}
                      type="button"
                      className="viewer-toolbar-btn"
                      onClick={() => snapshotFileInputRef.current?.click()}
                      aria-label="Load passport snapshot (JSON file)"
                    >
                      Load Passport Snapshot
                    </button>
                  </>
                )}
                {snapshotLoadError && (
                  <span className="viewer-snapshot-error" role="alert">
                    {snapshotLoadError}
                  </span>
                )}
                {packData?.rawZipBytes && (() => {
                  const quotaExhausted = prophetMetering != null && prophetMetering.used >= prophetMetering.limit;
                  return (
                  <button
                    type="button"
                    className="viewer-toolbar-btn viewer-toolbar-btn-accent"
                    onClick={() => quotaExhausted ? setUpgradeModal({ message: 'Quota exceeded. Upgrade to Builder.', upgrade_url: entitlements?.upgrade_url ?? 'https://pactprotocol.com/pricing' }) : setProphetSendModalOpen(true)}
                    disabled={quotaExhausted}
                    aria-label="Run Prophet API"
                    title={quotaExhausted ? 'Quota exceeded. Upgrade to Builder.' : 'Run Prophet API'}
                  >
                    <span className="viewer-prophet-send-icon" aria-hidden>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </span>
                    Run Prophet API
                  </button>
                  );
                })()}
                <details className="viewer-export-dropdown" ref={exportDropdownRef}>
                  <summary className="viewer-export-trigger">Export ▾</summary>
                  <div className="viewer-export-menu viewer-popover-surface" onClick={() => exportDropdownRef.current?.removeAttribute('open')}>
                    <ExportPDFButton
                      packData={packData}
                      disabled={entitlements != null && !entitlements.export_pdf}
                      title={entitlements != null && !entitlements.export_pdf ? 'PDF export requires Builder plan.' : undefined}
                    />
                    <ExportInsurerPDFButton
                      packData={packData}
                      disabled={entitlements != null && !entitlements.export_pdf}
                      title={entitlements != null && !entitlements.export_pdf ? 'PDF export requires Builder plan.' : undefined}
                    />
                  </div>
                </details>
                </div>
              </div>
              <div className="viewer-toolbar-kebab-wrap">
                <button
                  type="button"
                  className="viewer-toolbar-kebab"
                  aria-label="Actions"
                  aria-expanded={kebabOpen}
                  onClick={() => setKebabOpen((o) => !o)}
                >
                  ⋮
                </button>
                {kebabOpen && (
                  <div className="viewer-toolbar-kebab-menu" ref={kebabMenuRef} onClick={() => setKebabOpen(false)}>
                    {effectiveSnapshot == null && (
                      <button
                        type="button"
                        className="viewer-kebab-item"
                        onClick={() => { snapshotFileInputRef.current?.click(); }}
                      >
                        Load Passport Snapshot
                      </button>
                    )}
                    <button
                      type="button"
                      className="viewer-kebab-item"
                      onClick={() => { setKebabOpen(false); setProphetSendModalOpen(true); }}
                      disabled={!packData?.rawZipBytes}
                      title={packData?.rawZipBytes ? 'Run Prophet API' : 'Pack bytes not available'}
                    >
                      Run Prophet API
                    </button>
                    <div className="viewer-kebab-export viewer-popover-surface">
                      <span className="viewer-kebab-label">Export</span>
                      <ExportPDFButton
                        packData={packData}
                        disabled={entitlements != null && !entitlements.export_pdf}
                        title={entitlements != null && !entitlements.export_pdf ? 'PDF export requires Builder plan.' : undefined}
                      />
                      <ExportInsurerPDFButton
                        packData={packData}
                        disabled={entitlements != null && !entitlements.export_pdf}
                        title={entitlements != null && !entitlements.export_pdf ? 'PDF export requires Builder plan.' : undefined}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="viewer-tabs-sticky">
              {(() => {
                const visibleTabs = VIEWER_TABS.filter(
                  (t) => !('optional' in t && t.optional) || effectiveSnapshot != null
                );
                return (
                  <nav className="viewer-tab-list viewer-tab-list-compact" role="tablist" aria-label="Viewer sections">
                    {visibleTabs.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        id={`viewer-tab-${tab.id}`}
                        aria-selected={activeViewerTab === tab.id}
                        aria-controls={`viewer-tabpanel-${tab.id}`}
                        className="viewer-tab"
                        onClick={() => setActiveViewerTab(tab.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                            e.preventDefault();
                            const i = visibleTabs.findIndex((t) => t.id === activeViewerTab);
                            const next = e.key === 'ArrowRight' ? i + 1 : i - 1;
                            const idx = next < 0 ? visibleTabs.length - 1 : next % visibleTabs.length;
                            setActiveViewerTab(visibleTabs[idx].id);
                          }
                        }}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </nav>
                );
              })()}
            </div>
          </div>

          <main className="app-main">
          <div className="container viewer-section viewer-section-compact">
            {packData.source === 'demo_public' &&
              !packData.demoPublicPath?.includes('semantic_tampered') &&
              (() => {
                const pv = packData.packVerifyResult as { recompute_ok?: boolean; mismatches?: string[] } | undefined;
                if (pv?.recompute_ok !== false) return null;
                const mismatches = pv.mismatches ?? [];
                const hasConstitutionOrManifestMismatch = mismatches.some(
                  (m) => /Constitution|manifest|Missing constitution/i.test(m)
                );
                const notes = packData.gcView?.integrity?.notes ?? [];
                const hasTranscriptClaimMismatch = notes.some(
                  (n) =>
                    typeof n === 'string' &&
                    /transcript_hash did not match|Claimed failure-event transcript_hash/i.test(n)
                );
                if (hasConstitutionOrManifestMismatch) {
                  return (
                    <div className="demo-out-of-sync-banner" role="alert">
                      This demo pack is out of sync with the current verifier. Regenerate required.
                    </div>
                  );
                }
                if (hasTranscriptClaimMismatch) {
                  return (
                    <div className="demo-out-of-sync-banner" role="alert">
                      Transcript integrity claim mismatch: stored transcript_hash does not match recomputed hash.
                    </div>
                  );
                }
                return null;
              })()}

            {/* Revocation warning (warn-only): evidence remains valid */}
            {effectiveSnapshot?.entities?.some((e) => e.anchors?.some((a) => a.revoked === true)) && (
              <div className="viewer-revocation-banner" role="alert">
                Warning: One or more identity attestations have been revoked. Evidence remains verified; trust signals may be downgraded.
              </div>
            )}

            {/* Tab panels */}
            <div
              role="tabpanel"
              id="viewer-tabpanel-summary"
              aria-labelledby="viewer-tab-summary"
              className="viewer-tab-panel"
              hidden={activeViewerTab !== 'summary'}
            >
              <SummaryPanel
                packData={packData}
                boxerSnapshot={effectiveSnapshot ?? null}
                onOpenParty={openParty}
                prophetResult={inlineProphetResult}
                onOpenEvidenceTab={openEvidenceTabToProphet}
              />
            </div>

            <div
              role="tabpanel"
              id="viewer-tabpanel-explanation-responsibility"
              aria-labelledby="viewer-tab-explanation-responsibility"
              className="viewer-tab-panel"
              hidden={activeViewerTab !== 'explanation-responsibility'}
            >
              <OutcomePanel gcView={packData.gcView} integrityVerdict={getIntegrityVerdict(packData).verdict} />
              <ExpertOpinionsPanel
                packData={packData}
                boxerSnapshot={effectiveSnapshot ?? null}
                onOpenParty={openParty}
              />
              <WarningsAndExceptionsPanel packData={packData} />
              <ResponsibilityPanel
                judgment={packData.judgment}
                gcView={packData.gcView}
                integrityVerdict={getIntegrityVerdict(packData).verdict}
                onOpenParty={openParty}
              />
            </div>

            <div
              role="tabpanel"
              id="viewer-tabpanel-evidence"
              aria-labelledby="viewer-tab-evidence"
              className="viewer-tab-panel"
              hidden={activeViewerTab !== 'evidence'}
            >
              {packData && (
                <>
                  <div id="evidence-prophet-section" className="evidence-prophet-section-header">
                    <h3 className="evidence-prophet-section-title">Prophet (Derived Intelligence)</h3>
                    <p className="evidence-prophet-section-subtitle">Verifier-backed recompute from this auditor pack.</p>
                    {effectiveSnapshot != null && (
                      <p className="evidence-passport-prophet-line">Passport loaded • Prophet available</p>
                    )}
                  </div>
                  <div className="evidence-prophet-action-row">
                    {(() => {
                      const prophetQuotaExhausted = prophetMetering != null && prophetMetering.used >= prophetMetering.limit;
                      return (
                    <button
                      type="button"
                      className="viewer-toolbar-btn viewer-toolbar-btn-accent"
                      onClick={() => { if (prophetQuotaExhausted) setUpgradeModal({ message: 'Quota exceeded. Upgrade to Builder.', upgrade_url: entitlements?.upgrade_url ?? 'https://pactprotocol.com/pricing' }); else runProphetFromEvidenceTab(); }}
                      disabled={inlineProphetLoading || prophetQuotaExhausted}
                      title={prophetQuotaExhausted ? 'Quota exceeded. Upgrade to Builder.' : 'Recomputes Prophet from this auditor pack and verifies the snapshot hash against embedded evidence.'}
                    >
                      <span className="evidence-prophet-lock-icon" aria-hidden>
                        {inlineProphetResult != null ? (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                            <path d="M3 3v5h5" />
                            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                            <path d="M16 21h5v-5" />
                          </svg>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                        )}
                      </span>
                      Run Prophet API
                    </button>
                      );
                    })()}
                    <p className="evidence-prophet-action-desc">
                      Runs verifier-backed Prophet on this pack and shows underwriter summary.
                    </p>
                  </div>
                </>
              )}
              {(inlineProphetResult != null || inlineProphetError != null || inlineProphetLoading) && packData && (
                <EvidenceProphetResultPanel
                  result={inlineProphetResult}
                  loading={inlineProphetLoading}
                  error={inlineProphetError?.message ?? null}
                  errorStatus={inlineProphetError?.status}
                  onRerun={runProphetFromEvidenceTab}
                  onEditKey={() => setProphetSendModalOpen(true)}
                  onClear={() => {
                    setInlineProphetResult(null);
                    setInlineProphetError(null);
                  }}
                />
              )}
              {packData && <EvidenceFilesPanel packData={packData} />}
            </div>

            <div
              role="tabpanel"
              id="viewer-tabpanel-execution"
              aria-labelledby="viewer-tab-execution"
              className="viewer-tab-panel"
              hidden={activeViewerTab !== 'execution'}
            >
              <ExecutionSummaryPanel
                gcView={packData.gcView}
                judgment={packData.judgment}
                integrityVerdict={getIntegrityVerdict(packData).verdict}
                transcriptJson={packData.transcript}
                replayVerifyResult={packData.replayVerifyResult as { errors?: Array<{ round_number?: number; message?: string }> } | null | undefined}
              />
              <ProphetPanel
                prophetSnapshot={packData.prophetSnapshot ?? null}
                prophetArtifact={packData.prophetArtifact ?? null}
              />
            </div>

            <div
              role="tabpanel"
              id="viewer-tabpanel-technical-verification"
              aria-labelledby="viewer-tab-technical-verification"
              className="viewer-tab-panel"
              hidden={activeViewerTab !== 'technical-verification'}
            >
              <IntegrityPanel
                gcView={packData.gcView}
                packFileName={packData.zipFile?.name}
                merkleDigest={packData.merkleDigest}
                packData={packData}
                onOpenParty={openParty}
              />
              <RoundsTimeline
                transcriptJson={packData.transcript}
                packData={packData}
                boxerSnapshot={effectiveSnapshot ?? null}
                onOpenParty={openParty}
                replayVerifyResult={packData.replayVerifyResult as ReplayVerifyResultView | null | undefined}
                packVerifyResult={packData.packVerifyResult as PackVerifyResultView | null | undefined}
              />
              <VerifyBlock packData={packData} />
            </div>

            <div
              role="tabpanel"
              id="viewer-tabpanel-insurance-claims"
              aria-labelledby="viewer-tab-insurance-claims"
              className="viewer-tab-panel"
              hidden={activeViewerTab !== 'insurance-claims'}
            >
              <InsurancePanel insurerSummary={packData.insurerSummary} />
              <ClaimsAndFollowUpSection
                packData={packData}
                attachments={attachments}
                onAttachmentsChange={setAttachments}
              />
            </div>
          </div>
          </main>
        </>
      )}

      {packData && (
        <PartyModal
          isOpen={partyModalOpen}
          onClose={closeParty}
          pubkey={partyModalPubkey ?? ''}
          loadedPack={packData}
          boxerSnapshot={effectiveSnapshot ?? null}
          integrityVerdict={getIntegrityVerdict(packData)}
        />
      )}
      {prophetSendModalOpen && packData?.rawZipBytes && (
        <SendToProphetModal
          open={prophetSendModalOpen}
          onClose={() => setProphetSendModalOpen(false)}
          rawZipBytes={packData.rawZipBytes}
          filename={packData.fileName || packData.zipFile?.name || 'auditor_pack.zip'}
          metering={prophetMetering}
          onSuccess={(result) => {
            setInlineProphetResult(result);
            if (result.metering) setProphetMetering(result.metering);
            setProphetSendModalOpen(false);
          }}
        />
      )}
      {upgradeModal && (
        <div className="viewer-upgrade-overlay" role="dialog" aria-labelledby="upgrade-modal-title" aria-modal="true">
          <div className="viewer-upgrade-modal">
            <h2 id="upgrade-modal-title">Upgrade</h2>
            <p>{upgradeModal.message}</p>
            <div className="viewer-upgrade-modal-actions">
              <a href={upgradeModal.upgrade_url} target="_blank" rel="noopener noreferrer" className="viewer-toolbar-btn viewer-toolbar-btn-accent">
                Upgrade
              </a>
              <button type="button" className="viewer-toolbar-btn" onClick={() => setUpgradeModal(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
