import { useState, useCallback, useMemo } from 'react';
import type { AuditorPackData, PassportSnapshotView } from '../types';
import type { ProphetFromPackResponse } from '../lib/prophetApi';
import {
  getTranscriptId,
  getTimestamp,
  getTransactionPurpose,
  getBuyerPubkey,
  getProviderOfRecordPubkey,
  getStatusForDisplay,
  getSettlementAttemptedForDisplay,
  getJudgment,
  getConfidence,
  getIntegritySummary,
  getEconomicDetailsForDisplay,
  getEconomicFootnote,
  getTransactionHash,
  getAttempts,
  getOutcomeInputFromPack,
  summaryTruncate,
} from '../lib/summaryExtract';
import { getMoneyMovedDisplay, MONEY_MOVED_UNTRUSTED_NOTE } from '../lib/moneyMovedDisplay';
import { buildPartyIndex, buildPartiesView } from '../lib/partyIndex';
import PartyCard from './PartyCard';
import { getIntegrityVerdict, getIntegrityVerdictLabel } from '../lib/integrityVerdict';
import {
  classifyOutcome,
  deriveSummaryState,
  getCanonicalExplanation,
  getIntegrityBadge,
  getOutcomeBadge,
  getSummaryReasonLine,
  isSummaryBlocked,
  isIndeterminate as isIndeterminateState,
} from '../lib/summaryState';
import {
  badgeToneToCssClass,
  getIntegrityBadgeStyle,
  getIntegrityBadgeIcon,
  getIntegrityBadgeModifier,
  getOutcomeBadgeStyle,
  getResponsibilityBadgeStyle,
  getSubcheckStyle,
} from '../lib/badgeSemantics';
import PartyChip from './PartyChip';
import BadgeLegend from './BadgeLegend';

interface SummaryPanelProps {
  packData: AuditorPackData;
  boxerSnapshot?: PassportSnapshotView | null;
  onOpenParty?: (pubkey: string) => void;
  prophetResult?: ProphetFromPackResponse | null;
  onOpenEvidenceTab?: () => void;
}

function CopyChip({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = useCallback(async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }, [text]);
  return (
    <span className="summary-chip">
      <code title={text}>{label ?? summaryTruncate(text, 16)}</code>
      <button type="button" className="summary-copy-btn" onClick={handleCopy} title="Copy">
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  );
}

export default function SummaryPanel({ packData, boxerSnapshot, onOpenParty, prophetResult, onOpenEvidenceTab }: SummaryPanelProps) {
  const verdict = getIntegrityVerdict(packData);
  const outcomeInput = getOutcomeInputFromPack(packData);
  const classifiedOutcome = classifyOutcome(outcomeInput);
  const summaryState = deriveSummaryState({
    integrityVerdict: verdict.verdict,
    ...outcomeInput,
  });
  const integrityBadge = getIntegrityBadge(summaryState);
  const outcomeBadgeInfo = getOutcomeBadge(summaryState, classifiedOutcome);
  const canonicalExplanation = getCanonicalExplanation(summaryState, classifiedOutcome, verdict.verdict);
  const reasonLine = getSummaryReasonLine(outcomeInput, classifiedOutcome);
  const blocked = isSummaryBlocked(summaryState);
  const isIndeterminate = isIndeterminateState(summaryState);

  const partyIndex = useMemo(() => buildPartyIndex(packData, boxerSnapshot ?? null), [packData, boxerSnapshot]);
  const partiesView = useMemo(
    () => buildPartiesView(partyIndex, packData, boxerSnapshot ?? null),
    [partyIndex, packData, boxerSnapshot]
  );
  const [operationalExpanded, setOperationalExpanded] = useState(false);
  const transcriptId = getTranscriptId(packData);
  const timestamp = getTimestamp(packData);
  const purpose = getTransactionPurpose(packData);
  const buyerPk = getBuyerPubkey(packData);
  const providerPk = getProviderOfRecordPubkey(packData);
  const status = getStatusForDisplay(packData.gcView, verdict.verdict);
  const moneyMovedDisplay = getMoneyMovedDisplay(verdict.verdict, packData.gcView?.executive_summary?.money_moved);
  const moneyMoved = moneyMovedDisplay.value;
  const settlementAttempted = getSettlementAttemptedForDisplay(packData.gcView, verdict.verdict);
  const rawJudgment = getJudgment(packData.judgment, packData.gcView);
  const rawConfidence = getConfidence(packData.judgment, packData.gcView);
  const integrity = getIntegritySummary(packData);
  const economic = getEconomicDetailsForDisplay(packData, verdict.verdict);
  const economicFootnote = getEconomicFootnote(packData, verdict.verdict);
  const txHash = getTransactionHash(packData);
  const attempts = getAttempts(packData);

  const confidence = rawConfidence;

  const handleSeeTechnicalVerification = () => {
    const el = document.getElementById('technical-verification');
    el?.scrollIntoView({ behavior: 'smooth' });
    window.dispatchEvent(new CustomEvent('expand-section', { detail: { id: 'technical-verification' } }));
  };
  const statusClass = badgeToneToCssClass(getOutcomeBadgeStyle(status));
  const moneyMovedClass =
    moneyMoved === 'YES' ? 'status-good' : moneyMoved === 'NO' ? 'status-bad' : 'status-warn';
  const settlementClass =
    settlementAttempted === 'YES' ? 'status-good' : settlementAttempted === 'NO' ? 'status-bad' : 'status-warn';
  const integrityClass = badgeToneToCssClass(getIntegrityBadgeStyle(verdict.verdict));
  const judgmentClass = badgeToneToCssClass(getResponsibilityBadgeStyle(rawJudgment ?? null));

  const [transcriptCopied, setTranscriptCopied] = useState(false);
  const copyTranscript = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(transcriptId);
      setTranscriptCopied(true);
      setTimeout(() => setTranscriptCopied(false), 2000);
    } catch {
      // ignore
    }
  }, [transcriptId]);

  const zipFileName = packData.fileName ?? packData.zipFile?.name ?? packData.demoPublicPath ?? '—';

  return (
    <section className="summary-panel panel" aria-label="Transaction summary">
      <div className="summary-panel-header">
        <h2 className="summary-panel-title">Summary</h2>
        <BadgeLegend />
        <p className="summary-loaded-file" role="status" aria-label="Loaded pack file">
          Loaded file: <code className="summary-loaded-file-name">{zipFileName}</code>
        </p>
        <div className="summary-header-badges">
          <div
            className={`summary-integrity-banner ${badgeToneToCssClass(getIntegrityBadgeStyle(verdict.verdict))}${getIntegrityBadgeModifier(verdict.verdict) ? ' summary-integrity-banner-tampered' : ''}`}
            role="status"
            aria-label={`Integrity: ${integrityBadge.label}`}
          >
            <span className={`summary-integrity-icon summary-integrity-icon-${getIntegrityBadgeIcon(verdict.verdict)}`} aria-hidden />
            {integrityBadge.label}
          </div>
          <div
            className={`summary-outcome-badge summary-outcome-badge-secondary ${badgeToneToCssClass(getOutcomeBadgeStyle(outcomeBadgeInfo.label))}`}
            role="status"
            aria-label={`Outcome: ${outcomeBadgeInfo.label}`}
          >
            {outcomeBadgeInfo.label}
          </div>
        </div>
      </div>
      <div className="summary-meta-grid summary-meta-grid-two-col" role="status" aria-label="Evidence header">
        <span className="summary-meta-label">Transcript ID</span>
        <div className="summary-meta-value summary-meta-value-copy">
          <code title={transcriptId}>{summaryTruncate(transcriptId, 32)}</code>
          <button type="button" className="summary-copy-btn" onClick={copyTranscript} title="Copy Transcript ID">
            {transcriptCopied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <span className="summary-meta-label">Parties</span>
        <span className="summary-meta-value">
          {packData.gcView?.integrity?.signatures_verified != null
            ? `${packData.gcView.integrity.signatures_verified.verified ?? '—'}/${packData.gcView.integrity.signatures_verified.total ?? '—'} signed`
            : '—'}
        </span>
        <span className="summary-meta-label">Outcome</span>
        <span className={`summary-meta-value summary-evidence-outcome ${badgeToneToCssClass(getOutcomeBadgeStyle(outcomeBadgeInfo.label))}`}>
          {outcomeBadgeInfo.label}
        </span>
        <span className="summary-meta-label">Reason</span>
        <span className="summary-meta-value">{reasonLine}</span>
      </div>

      <div className="summary-narrative" role="status" aria-label="Canonical explanation">
        <p className="summary-narrative-p">{canonicalExplanation.paragraph1}</p>
        <p className="summary-narrative-p">{canonicalExplanation.paragraph2}</p>
      </div>

      {blocked && (
        <div className="summary-warning-banner summary-warning-integrity" role="alert">
          <p>Blocked due to untrusted evidence. Outcome and responsibility are not trustworthy.</p>
          <button type="button" className="summary-see-verification-btn" onClick={handleSeeTechnicalVerification}>
            See Technical Verification
          </button>
        </div>
      )}
      {isIndeterminate && (
        <div className="summary-indeterminate-banner" role="status">
          Integrity indeterminate; conclusions may be incomplete.
        </div>
      )}

      <div className="summary-sections">
        {/* Transaction Identity: row 1 = Transcript ID + Timestamp, row 2 = Purpose, row 3 = Transaction Hash */}
        <div className="summary-section-card">
          <h3 className="summary-section-title">Transaction Identity</h3>
          <div className="summary-identity-layout">
            <div className="summary-section-grid summary-section-cols-2">
              <div className="summary-field">
                <span className="summary-field-label">Transcript ID</span>
                <span className="summary-field-value summary-field-copyable">
                  <code title={transcriptId}>{summaryTruncate(transcriptId, 32)}</code>
                  <button type="button" className="summary-copy-btn" onClick={copyTranscript} title="Copy">
                    {transcriptCopied ? 'Copied' : 'Copy'}
                  </button>
                </span>
              </div>
              <div className="summary-field">
                <span className="summary-field-label">Timestamp</span>
                <span className="summary-field-value">{timestamp}</span>
              </div>
            </div>
            {txHash.hash && (
              <div className="summary-section-grid summary-identity-row2">
                <div className="summary-field">
                  <span className="summary-field-label">Transaction Hash</span>
                  <span className="summary-field-value summary-field-copyable" title="Stable identifier for this transaction record.">
                    <CopyChip text={txHash.hash} label={summaryTruncate(txHash.hash, 24)} />
                    {txHash.isFallback && <span className="summary-fallback-label">(fallback)</span>}
                  </span>
                </div>
              </div>
            )}
            <div className="summary-section-grid summary-identity-row2">
              <div className="summary-field">
                <span className="summary-field-label">Transaction purpose</span>
                <span className="summary-field-value">{purpose}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Prophet Summary card: shown when prophetResult exists (toolbar Send or Evidence Run Prophet).
            Manual test: Load pack -> Run Prophet in Evidence tab -> switch to Summary tab -> card visible -> click View details → goes to Evidence tab. */}
        {prophetResult != null && (
          <div className="summary-section-card summary-prophet-card">
            <h3 className="summary-section-title">Prophet Summary</h3>
            <div className="summary-prophet-compact">
              <div
                className={
                  prophetResult.prophet_snapshot_hash_match === true
                    ? 'prophet-send-hash-status prophet-send-hash-status-ok'
                    : prophetResult.prophet_snapshot_hash_match === false
                      ? 'prophet-send-hash-status prophet-send-hash-status-fail'
                      : 'prophet-send-hash-status prophet-send-hash-status-unknown'
                }
                role="status"
              >
                {prophetResult.prophet_snapshot_hash_match === true
                  ? '🟢 Prophet snapshot matches embedded pack (verified)'
                  : prophetResult.prophet_snapshot_hash_match === false
                    ? '🔴 Prophet snapshot does NOT match embedded pack'
                    : '⚪ Prophet snapshot match unknown'}
              </div>
              <div className="summary-prophet-row">
                <span className="summary-field-label">snapshot_quality</span>
                <span>{prophetResult.prophet_summary?.snapshot_quality ?? '—'}</span>
              </div>
              {prophetResult.prophet_summary?.context_quality != null && (
                <div className="summary-prophet-row">
                  <span className="summary-field-label">context_quality</span>
                  <span>{prophetResult.prophet_summary.context_quality}</span>
                </div>
              )}
              {prophetResult.prophet_summary?.quality_gate && (
                <div className="summary-prophet-row">
                  <span className="summary-field-label">quality_gate</span>
                  <span>
                    passed: [{prophetResult.prophet_summary.quality_gate.passed?.join(', ') ?? ''}]; failed: [{prophetResult.prophet_summary.quality_gate.failed?.join(', ') ?? ''}]
                  </span>
                </div>
              )}
              {onOpenEvidenceTab && (
                <div className="summary-prophet-view-details-wrap">
                  <button type="button" className="viewer-toolbar-btn" onClick={onOpenEvidenceTab}>
                    View details →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Parties: unified cards — Buyer, Provider, Experts, Operational Agents (no duplicates) */}
        <div className="summary-section-card">
          <h3 className="summary-section-title">Parties</h3>
          <div className="summary-parties-unified">
            {/* Primary: Buyer and Provider as cards */}
            <div className="summary-parties-primary">
              {partiesView.primary[0] && (
                <div className="summary-parties-primary-card">
                  <h4 className="contributors-section-title">Buyer</h4>
                  <PartyCard viewModel={partiesView.primary[0].viewModel} onOpenParty={onOpenParty} />
                </div>
              )}
              {partiesView.primary[1] && (
                <div className="summary-parties-primary-card">
                  <h4 className="contributors-section-title">Provider</h4>
                  <PartyCard viewModel={partiesView.primary[1].viewModel} onOpenParty={onOpenParty} />
                </div>
              )}
              {!partiesView.primary[0] && !partiesView.primary[1] && (
                <p className="summary-unknown">Not present in this pack</p>
              )}
            </div>
            {/* Experts */}
            {partiesView.experts.length > 0 && (
              <>
                <h4 className="contributors-section-title">Experts</h4>
                <div className="contributors-cards contributors-cards-experts">
                  {partiesView.experts.map((vm) => (
                    <PartyCard key={vm.pubkey} viewModel={vm} onOpenParty={onOpenParty} />
                  ))}
                </div>
              </>
            )}
            {/* Operational Agents */}
            {partiesView.operational.length > 0 && (
              <div className="contributors-section contributors-operational">
                <h4
                  className="contributors-section-title contributors-operational-toggle"
                  role="button"
                  tabIndex={0}
                  onClick={() => setOperationalExpanded((e) => !e)}
                  onKeyDown={(e) => e.key === 'Enter' && setOperationalExpanded((prev) => !prev)}
                  aria-expanded={operationalExpanded}
                  aria-controls="contributors-operational-list"
                >
                  Operational Agents ({partiesView.operational.length})
                </h4>
                <div
                  id="contributors-operational-list"
                  className="contributors-cards contributors-cards-operational"
                  hidden={!operationalExpanded}
                >
                  {partiesView.operational.map((vm) => (
                    <PartyCard key={vm.pubkey} viewModel={vm} onOpenParty={onOpenParty} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {blocked ? (
          <p className="summary-hidden-note">Hidden due to untrusted evidence.</p>
        ) : (
          <>
            {/* Result */}
            <div className="summary-section-card">
              <h3 className="summary-section-title">Result</h3>
              <div className="summary-section-grid summary-section-cols-4">
                <div className="summary-field">
                  <span className="summary-field-label">Status</span>
                  <span className={`summary-badge ${statusClass}`} title={isIndeterminate ? 'Integrity indeterminate; treat downstream fields with caution.' : undefined}>
                    {status}
                  </span>
                </div>
                <div className="summary-field">
                  <span className="summary-field-label">Money moved</span>
                  <span className={`summary-field-value summary-status ${moneyMovedClass}`}>{moneyMoved}</span>
                  {moneyMovedDisplay.showUntrustedNote && (
                    <p className="summary-money-moved-untrusted-note" role="status">{MONEY_MOVED_UNTRUSTED_NOTE}</p>
                  )}
                </div>
                <div className="summary-field">
                  <span className="summary-field-label">Settlement attempted</span>
                  <span className={`summary-field-value summary-status ${settlementClass}`}>{settlementAttempted}</span>
                </div>
                <div className="summary-field">
                  <span className="summary-field-label">Attempts</span>
                  <span className="summary-field-value">{attempts.display}</span>
                </div>
              </div>
            </div>

            {/* Responsibility */}
            <div className="summary-section-card">
              <h3 className="summary-section-title">Responsibility</h3>
              <div className="summary-section-grid summary-section-cols-2 summary-section-responsibility">
                <div className="summary-field">
                  <span className="summary-field-label">Judgment</span>
                  <span className={`summary-badge ${judgmentClass}`}>{rawJudgment}</span>
                </div>
                <div className="summary-field summary-field-confidence">
                  <span className="summary-field-label">Confidence</span>
                  <div className="summary-confidence-wrap">
                    <div className="summary-confidence-bar">
                      <div className="summary-confidence-fill" style={{ width: `${confidence}%` }} />
                    </div>
                    <span className="summary-confidence-pct">{Math.round(confidence)}%</span>
                  </div>
                </div>
              </div>
            </div>
            {/* Economic snapshot (when not blocked) */}
            <div className="summary-section-card">
              <h3 className="summary-section-title">Economic snapshot</h3>
              <div className="summary-economic-layout">
                <div className="summary-section-grid summary-section-cols-4">
                  <div className="summary-field">
                    <span className="summary-field-label">Asset</span>
                    <span className="summary-field-value">{economic.asset}</span>
                  </div>
                  <div className="summary-field">
                    <span className="summary-field-label">Amount</span>
                    <span className="summary-field-value">{economic.amount}</span>
                  </div>
                  <div className="summary-field">
                    <span className="summary-field-label">From</span>
                    <span className="summary-field-value">
                      {onOpenParty && buyerPk ? (
                        <PartyChip pubkey={buyerPk} label={economic.from} onOpenParty={onOpenParty} truncateLen={12} />
                      ) : (
                        <span>{economic.from}</span>
                      )}
                    </span>
                  </div>
                  <div className="summary-field">
                    <span className="summary-field-label">To</span>
                    <span className="summary-field-value">
                      {onOpenParty && providerPk ? (
                        <PartyChip pubkey={providerPk} label={economic.to} onOpenParty={onOpenParty} truncateLen={12} />
                      ) : (
                        <span>{economic.to}</span>
                      )}
                    </span>
                  </div>
                </div>
                <div className="summary-section-grid summary-economic-row2">
                  <div className="summary-field">
                    <span className="summary-field-label">Settlement rail</span>
                    <span className="summary-field-value">{economic.rail}</span>
                  </div>
                  <div className="summary-field">
                    <span className="summary-field-label">Reference</span>
                    <span className="summary-field-value">
                      {economic.reference && economic.reference.length > 32 ? (
                        <code title={economic.reference}>{summaryTruncate(economic.reference, 24)}</code>
                      ) : (
                        economic.reference ?? '—'
                      )}
                    </span>
                  </div>
                </div>
                {economicFootnote && (
                  <p className="summary-economic-footnote">{economicFootnote}</p>
                )}
              </div>
            </div>
          </>
        )}

        {/* Integrity (derived verdict + subchecks; VERIFIED only when all pass) */}
        <div className="summary-section-card">
          <h3 className="summary-section-title">Integrity</h3>
          <div className="summary-section-grid summary-section-cols-5">
            <div className="summary-field">
              <span className="summary-field-label">Integrity</span>
              <span className={`summary-badge ${integrityClass}`}>{getIntegrityVerdictLabel(verdict.verdict)}</span>
            </div>
            <div className="summary-field">
              <span className="summary-field-label">Signatures</span>
              <span className="summary-field-value">{integrity.signatures}</span>
            </div>
            <div className="summary-field">
              <span className="summary-field-label">Hash chain</span>
              <span className={`summary-field-value summary-status ${badgeToneToCssClass(getSubcheckStyle(integrity.hashChain ?? ''))}`}>{integrity.hashChain}</span>
            </div>
            {integrity.checksums != null && (
              <div className="summary-field">
                <span className="summary-field-label">Checksums</span>
                <span className={`summary-field-value summary-status ${badgeToneToCssClass(getSubcheckStyle(integrity.checksums ?? ''))}`}>{integrity.checksums}</span>
              </div>
            )}
            {integrity.recompute != null && (
              <div className="summary-field">
                <span className="summary-field-label">Recompute</span>
                <span className={`summary-field-value summary-status ${integrity.recompute === 'OK' ? 'status-good' : 'status-bad'}`}>{integrity.recompute}</span>
              </div>
            )}
          </div>
        </div>

      </div>
    </section>
  );
}
