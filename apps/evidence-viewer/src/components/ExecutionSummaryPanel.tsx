import type { GCView, Judgment } from '../types';
import { badgeToneToCssClass, getOutcomeBadgeStyle } from '../lib/badgeSemantics';
import { getMoneyMovedDisplay, MONEY_MOVED_UNTRUSTED_NOTE } from '../lib/moneyMovedDisplay';
import type { IntegrityVerdictKind } from '../lib/integrityVerdict';

interface ExecutionSummaryPanelProps {
  gcView: GCView;
  judgment?: Judgment | null;
  integrityVerdict?: IntegrityVerdictKind;
  transcriptJson?: string;
  replayVerifyResult?: { errors?: Array<{ round_number?: number; message?: string }> } | null;
}

const ROUND_TYPE_TO_STEP: Record<string, string> = {
  INTENT: 'Quote requested',
  BID: 'Quote provided',
  COUNTER: 'Counter offer',
  ACCEPT: 'Accept',
  REJECT: 'Reject',
  ABORT: 'Abort',
};

/** ASK step label by agent_id and/or claim_type (Art pilot: gallery offer, expert_opinion, imaging). */
function askStepLabel(round: { agent_id?: string; content_summary?: { claims?: Array<{ claim_type?: string; agent?: string }> } }): string {
  const agentId = (round.agent_id ?? '').toLowerCase();
  const claims = round.content_summary?.claims ?? [];
  const hasExpertOpinion = claims.some((c) => (c.claim_type ?? '').toLowerCase().includes('expert_opinion'));
  const hasImaging = claims.some((c) => (c.agent ?? '').toLowerCase().includes('imaging')) || agentId.includes('imaging');
  if (agentId === 'gallery') return 'Offer / quote received';
  if (hasExpertOpinion || agentId === 'expert_a' || agentId === 'expert_b') return 'Expert opinion received';
  if (hasImaging || agentId === 'imaging_v2') return 'Imaging analysis received';
  return 'Attestation received';
}

function stepName(event: string, round?: { agent_id?: string; content_summary?: { claims?: Array<{ claim_type?: string; agent?: string }> } }): string {
  if (event === 'ASK' && round) return askStepLabel(round);
  return ROUND_TYPE_TO_STEP[event] ?? event;
}

function settlementStatusFromPack(
  status: string | undefined,
  settlementAttempted: boolean | undefined
): 'COMPLETED' | 'ABORTED' | 'FAILED' | 'NOT_ATTEMPTED' | null {
  if (settlementAttempted === false) return 'NOT_ATTEMPTED';
  if (!status) return null;
  if (status === 'COMPLETED') return 'COMPLETED';
  if (status === 'ABORTED_POLICY') return 'ABORTED';
  if (status.startsWith('FAILED')) return 'FAILED';
  return null;
}

/** Short label for fault domain in termination details (e.g. BUYER_AT_FAULT → BUYER). */
function responsibleShortLabel(dblDetermination: string | undefined): string {
  if (!dblDetermination) return '—';
  const u = dblDetermination.toUpperCase();
  if (u === 'BUYER_AT_FAULT') return 'BUYER';
  if (u === 'PROVIDER_AT_FAULT') return 'PROVIDER';
  return dblDetermination;
}

/** Termination reason from status (use existing semantics; do not invent). */
function terminationReason(status: string | undefined, failureCode: string | undefined): string {
  if (!status) return '—';
  if (status === 'ABORTED_POLICY') return 'Policy gate';
  if (status.startsWith('FAILED')) return failureCode ? `${failureCode}` : status;
  return status;
}

export default function ExecutionSummaryPanel({
  gcView,
  judgment,
  integrityVerdict,
  transcriptJson,
  replayVerifyResult,
}: ExecutionSummaryPanelProps) {
  const es = gcView?.executive_summary;
  const failureCode =
    (judgment as { failureCode?: string } | undefined)?.failureCode ??
    (transcriptJson ? (() => {
      try {
        const t = JSON.parse(transcriptJson) as { failure_event?: { code?: string } };
        return t?.failure_event?.code;
      } catch {
        return undefined;
      }
    })() : undefined);

  const moneyMovedDisplay = getMoneyMovedDisplay(integrityVerdict ?? 'VERIFIED', es?.money_moved);
  const moneyMovedLabel = moneyMovedDisplay.value;
  const settlementAttempted = es?.settlement_attempted;
  const settlementAttemptedLabel =
    settlementAttempted === true ? 'YES' : settlementAttempted === false ? 'NO' : '—';

  const settlementStatus = settlementStatusFromPack(es?.status, settlementAttempted);

  // Steps from gc_view.timeline or transcript rounds
  const gcTimeline = (gcView as { timeline?: Array<{ event: string; round?: number }> }).timeline;
  let steps: Array<{ step: string; event: string; round?: number }> = [];

  if (gcTimeline?.length) {
    steps = gcTimeline.map((t) => ({
      step: stepName(t.event),
      event: t.event,
      round: t.round,
    }));
  } else if (transcriptJson) {
    try {
      const t = JSON.parse(transcriptJson);
      const rounds = (t?.rounds ?? []) as Array<{
        round_type?: string;
        round_number?: number;
        agent_id?: string;
        content_summary?: { claims?: Array<{ claim_type?: string; agent?: string }> };
      }>;
      steps = rounds.map((r) => ({
        step: stepName(r.round_type ?? '', r),
        event: r.round_type ?? '',
        round: r.round_number,
      }));
    } catch {
      steps = [];
    }
  }

  const roundErrors = new Map(
    (replayVerifyResult?.errors ?? []).map((e) => [e.round_number, e.message])
  );

  function stepResult(round?: number): 'SUCCESS' | 'FAILED' | 'SKIPPED' {
    if (round != null && roundErrors.has(round)) return 'FAILED';
    return 'SUCCESS';
  }

  type StepRow = { step: string; event: string; round?: number; result: 'FAILED' | 'SUCCESS' | 'SKIPPED' | string; reason?: string; resultTone?: 'good' | 'warn' | 'bad' | 'muted' };
  const stepsWithResult: StepRow[] = steps.map((s) => ({
    ...s,
    result: stepResult(s.round),
    reason: s.round != null ? roundErrors.get(s.round) : undefined,
  }));

  // Add Settlement attempt row when settlement was attempted
  if (settlementAttempted && settlementStatus) {
    stepsWithResult.push({
      step: 'Settlement attempt',
      event: 'SETTLEMENT',
      round: undefined,
      result: settlementStatus === 'COMPLETED' ? 'SUCCESS' : 'FAILED',
      reason:
        settlementStatus === 'ABORTED'
          ? 'Policy aborted'
          : settlementStatus === 'FAILED'
          ? es?.status ?? undefined
          : undefined,
    });
  }

  // Termination details when outcome is not COMPLETED (policy abort, failed, timeout, etc.)
  const status = es?.status;
  if (status && status !== 'COMPLETED') {
    const termResult = failureCode ? `${status} (${failureCode})` : status;
    stepsWithResult.push({
      step: 'Termination',
      event: 'TERMINATION',
      round: undefined,
      result: termResult,
      reason: terminationReason(status, failureCode),
      resultTone: getOutcomeBadgeStyle(status === 'ABORTED_POLICY' ? 'ABORTED' : status.startsWith('FAILED') ? 'FAILED' : status),
    });
    const dbl = judgment?.dblDetermination ?? gcView?.responsibility?.judgment?.fault_domain;
    if (dbl) {
      stepsWithResult.push({
        step: 'Responsible',
        event: 'RESPONSIBLE',
        round: undefined,
        result: responsibleShortLabel(dbl),
        reason: '—',
        resultTone: 'warn',
      });
    }
    const requiredAction = judgment?.requiredAction ?? gcView?.responsibility?.judgment?.required_action;
    if (requiredAction) {
      stepsWithResult.push({
        step: 'Required action',
        event: 'REQUIRED_ACTION',
        round: undefined,
        result: requiredAction,
        reason: '—',
        resultTone: 'muted',
      });
    }
  }

  const moneyMovedClass = badgeToneToCssClass(
    moneyMovedLabel === 'YES' ? 'good' : moneyMovedLabel === 'NO' ? 'bad' : 'warn'
  );
  const settlementClass =
    settlementAttemptedLabel === 'YES'
      ? badgeToneToCssClass('good')
      : settlementAttemptedLabel === 'NO'
      ? badgeToneToCssClass('bad')
      : '';

  return (
    <div className="execution-summary-panel panel">
      <h3>Execution Summary</h3>

      <div className="execution-summary-top">
        <div className="execution-summary-row">
          <span className="execution-summary-label">Money Moved:</span>
          <span className={`execution-summary-value ${moneyMovedClass}`}>{moneyMovedLabel}</span>
          {moneyMovedDisplay.showUntrustedNote && (
            <p className="execution-money-moved-untrusted-note" role="status">{MONEY_MOVED_UNTRUSTED_NOTE}</p>
          )}
        </div>
        <div className="execution-summary-row">
          <span className="execution-summary-label">Settlement Attempted:</span>
          <span className={`execution-summary-value ${settlementClass}`}>
            {settlementAttemptedLabel}
          </span>
        </div>
        {settlementStatus && settlementAttempted && (
          <div className="execution-summary-row">
            <span className="execution-summary-label">Settlement Status:</span>
            <span
              className={`execution-summary-value ${badgeToneToCssClass(
                getOutcomeBadgeStyle(settlementStatus ?? '')
              )}`}
            >
              {settlementStatus}
            </span>
          </div>
        )}
      </div>

      {stepsWithResult.length > 0 ? (
        <div className="execution-summary-steps">
          <table className="execution-summary-table">
            <thead>
              <tr>
                <th>Step</th>
                <th>Result</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {stepsWithResult.map((row, i) => {
                const r = row as { result: string; reason?: string; resultTone?: 'good' | 'warn' | 'bad' | 'muted' };
                const tone = r.resultTone ?? (r.result === 'SUCCESS' ? 'good' : r.result === 'FAILED' ? 'bad' : 'warn');
                return (
                  <tr key={i}>
                    <td>{row.step || '—'}</td>
                    <td>
                      <span className={badgeToneToCssClass(tone)}>
                        {r.result}
                      </span>
                    </td>
                    <td className="execution-summary-reason">{r.reason ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="execution-summary-empty">No execution steps in this pack.</p>
      )}
    </div>
  );
}
