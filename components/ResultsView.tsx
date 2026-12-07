'use client';

import { useMemo, useState } from 'react';
import { buildClientClarificationMessage } from '@/lib/briefFormatter';
import { deriveDecisionSummary } from '@/lib/gaps';
import type { ApprovedBriefRecord } from '@/lib/review';
import type {
  AnalysisResult,
  ClarificationQuestion,
  GapPriority,
} from '@/lib/schema';
import { ClientReviewPanel } from './ClientReviewPanel';
import { EditableBrief } from './EditableBrief';
import { GapReport } from './GapReport';
import { RequirementList } from './RequirementList';
import { ScopeDriftPanel } from './ScopeDriftPanel';
import {
  SourceText,
  type ActiveHighlight,
  type EvidenceSpan,
} from './SourceText';

interface ResultsViewProps {
  result: AnalysisResult;
  sampleReason?: 'manual' | 'fallback';
  onMessageEditedChange?: (edited: boolean) => void;
}

const ASK_FIRST_BADGE: Record<GapPriority, string> = {
  High: 'bg-rose-100 text-rose-900 border-rose-200',
  Medium: 'bg-amber-100 text-amber-900 border-amber-200',
  Low: 'bg-slate-100 text-slate-800 border-slate-200',
};

export function ResultsView({
  result,
  sampleReason = 'manual',
  onMessageEditedChange,
}: ResultsViewProps) {
  const [activeHighlight, setActiveHighlight] =
    useState<ActiveHighlight | null>(null);
  const [copiedLeftMsg, setCopiedLeftMsg] = useState(false);
  const [approvedRecord, setApprovedRecord] =
    useState<ApprovedBriefRecord | null>(null);
  const [clientMessage, setClientMessage] = useState(() =>
    buildClientClarificationMessage({
      requirements: result.requirements,
      gaps: result.gaps,
      questions: result.questions,
    })
  );
  const [isMessageEdited, setIsMessageEdited] = useState(false);

  const summary = useMemo(
    () => deriveDecisionSummary(result.requirements, result.gaps),
    [result.requirements, result.gaps]
  );

  const topQuestions = useMemo(() => result.gaps.slice(0, 3), [result.gaps]);
  const topQuestionIds = useMemo(
    () => new Set(topQuestions.map((g) => g.id)),
    [topQuestions]
  );

  const validatorStats = useMemo(() => {
    const caught = result.validatorLog.filter((e) => e.outcome === 'caught');
    const matched = result.validatorLog.filter((e) => e.outcome === 'matched');
    const clean = result.validatorLog.filter((e) => e.outcome === 'clean');
    return {
      caughtCount: caught.length,
      matchedCount: matched.length,
      orderedEntries: [...caught, ...matched, ...clean],
    };
  }, [result.validatorLog]);

  const evidenceSpans = useMemo<EvidenceSpan[]>(() => {
    const spans: EvidenceSpan[] = [];

    for (const req of result.requirements) {
      if (
        req.quoteFound &&
        typeof req.start === 'number' &&
        typeof req.end === 'number'
      ) {
        spans.push({
          id: `req-${req.id}`,
          start: req.start,
          end: req.end,
          label: req.text,
          tone: req.status === 'confirmed' ? 'confirmed' : 'unclear',
        });
      }
    }

    for (const gap of result.gaps) {
      if (
        gap.kind === 'unclear' &&
        gap.phraseFound &&
        typeof gap.start === 'number' &&
        typeof gap.end === 'number'
      ) {
        spans.push({
          id: `gap-${gap.id}`,
          start: gap.start,
          end: gap.end,
          label: `${gap.category}: ${gap.phrase ?? ''}`,
          tone: 'gap',
        });
      }
    }

    return spans;
  }, [result.requirements, result.gaps]);

  async function handleCopyQuickMessage() {
    try {
      await navigator.clipboard.writeText(clientMessage);
      setCopiedLeftMsg(true);
      setTimeout(() => setCopiedLeftMsg(false), 2000);
    } catch {
      // Ignore if clipboard blocked; full editable message box below remains available.
    }
  }

  function handleClientMessageChange(nextMessage: string) {
    setClientMessage(nextMessage);
    setIsMessageEdited(true);
    onMessageEditedChange?.(true);
  }

  function handleRegenerateClientMessage(
    currentQuestions: ClarificationQuestion[]
  ) {
    setClientMessage(
      buildClientClarificationMessage({
        requirements: result.requirements,
        gaps: result.gaps,
        questions: currentQuestions,
      })
    );
    setIsMessageEdited(false);
    onMessageEditedChange?.(false);
  }

  return (
    <div className="space-y-3.5">
      {/* Aligned client-review banner + compact summary counts */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 md:items-stretch">
        <div
          role="status"
          className={`flex flex-col justify-center gap-1 rounded-xl border px-3.5 py-2 text-sm md:col-span-6 ${
            approvedRecord
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
              : 'border-amber-300 bg-amber-50 text-amber-950'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {approvedRecord
                ? `Approved by ${approvedRecord.reviewerName}`
                : 'Draft. Requires client review.'}
            </span>
            <span
              className={`rounded-full border bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-900 ${
                approvedRecord ? 'border-emerald-200' : 'border-amber-200'
              }`}
            >
              {summary.confirmed} of {summary.total} key decisions confirmed
            </span>
          </div>
          {result.source === 'sample' && (
            <p className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-950">
              {sampleReason === 'fallback'
                ? 'Sample output — live AI was unavailable. Not a live AI analysis.'
                : 'Sample output, not a live AI analysis.'}
            </p>
          )}
        </div>

        <section
          aria-label="Decision summary counts"
          className="grid grid-cols-3 gap-2 md:col-span-6"
        >
          <div className="flex flex-col justify-center rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 shadow-sm">
            <p className="text-[11px] font-medium text-emerald-900">Confirmed</p>
            <p className="text-lg font-bold leading-tight text-slate-950">
              {summary.confirmed}
            </p>
          </div>

          <div className="flex flex-col justify-center rounded-xl border border-amber-200 bg-white px-2.5 py-1.5 shadow-sm">
            <p className="text-[11px] font-medium text-amber-900">Unclear</p>
            <p className="text-lg font-bold leading-tight text-slate-950">
              {summary.unclear}
            </p>
          </div>

          <div className="flex flex-col justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
            <p className="text-[11px] font-medium text-slate-700">Missing</p>
            <p className="text-lg font-bold leading-tight text-slate-950">
              {summary.missing}
            </p>
          </div>
        </section>
      </div>

      {/* Split-screen Evidence Lens: 40% Left Sticky (Original request, legend, 2-line Trust Check, Top 3 + Copy) / 60% Right (Decisions & evidence) */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-[2fr_3fr] md:items-start">
        {/* Left sticky panel on >=768px; stacks first on mobile <768px with no sticky */}
        <aside className="min-w-0 space-y-2.5 md:sticky md:top-4 md:max-h-[calc(100vh-32px)] md:overflow-y-auto md:pr-1">
          <SourceText
            originalText={result.originalText}
            spans={evidenceSpans}
            activeHighlight={activeHighlight}
            onClearHighlight={() => setActiveHighlight(null)}
            summary={summary}
          />

          {/* Two-layer Trust Check summary with full Validator Log collapsed */}
          <section
            aria-label="Trust Check and Validator Log"
            className="rounded-xl border border-slate-200 bg-slate-100/80 p-3 text-xs"
          >
            <p className="font-semibold text-slate-900">
              Trust Check:{' '}
              {result.trustCheck.semanticLayerStatus === 'unavailable'
                ? `Quote exists: ${result.trustCheck.quotesFoundCount}/${result.trustCheck.aiConfirmedCount} | Meaning supported: Unavailable | ${result.trustCheck.downgradedCount} downgraded`
                : `Quote exists: ${result.trustCheck.quotesFoundCount}/${result.trustCheck.aiConfirmedCount} | Meaning supported: ${result.trustCheck.meaningSupportedCount}/${result.trustCheck.aiConfirmedCount} | ${result.trustCheck.downgradedCount} downgraded`}
            </p>
            {result.trustCheck.semanticLayerStatus === 'unavailable' && (
              <p className="mt-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-950">
                Second verification layer unavailable (
                {result.trustCheck.semanticUnavailableReason ??
                  'check failed'}
                ). Quote-matched items have not been semantically verified.
              </p>
            )}
            <p className="mt-1 text-[11px] leading-snug text-slate-600">
              Quote exists means the text was found. Meaning supported means the
              second check judged the quote to support the claim. AI semantic
              verification is not a guarantee of correctness.
            </p>
            {result.source === 'live' && result.meta && (
              <p className="mt-1 text-[11px] text-slate-500">
                Model: {result.meta.modelUsed}
                {result.meta.usedFallbackModel ? ' (fallback)' : ''}
                {result.meta.semanticModelUsed &&
                result.meta.semanticModelUsed !== result.meta.modelUsed
                  ? ` · Verifier: ${result.meta.semanticModelUsed}`
                  : ''}
              </p>
            )}

            <details className="mt-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
              <summary className="cursor-pointer select-none text-[11px] font-semibold text-slate-800 hover:text-slate-950">
                Validator Log ({validatorStats.caughtCount} caught ·{' '}
                {validatorStats.matchedCount} matched)
              </summary>
              <ul className="mt-1.5 space-y-1 border-t border-slate-100 pt-1.5 text-[11px]">
                {validatorStats.orderedEntries.map((entry, idx) => (
                  <li
                    key={`${entry.rule}-${idx}`}
                    className="flex flex-wrap items-baseline gap-1 text-slate-700"
                  >
                    <span
                      className={`inline-flex shrink-0 items-center rounded px-1 py-0.5 text-[10px] font-semibold uppercase ${
                        entry.outcome === 'caught'
                          ? 'border border-amber-300 bg-amber-100 text-amber-900'
                          : entry.outcome === 'matched'
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border border-slate-200 bg-slate-100 text-slate-700'
                      }`}
                    >
                      {entry.outcome === 'caught'
                        ? 'Caught'
                        : entry.outcome === 'matched'
                          ? 'Matched'
                          : 'Clean'}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {entry.rule}:
                    </span>
                    <span className="min-w-0 break-words">
                      {entry.target} — {entry.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </section>

          {/* Top 3 questions + Copy message button */}
          <section
            aria-label="Ask these first"
            className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-900">
                Ask these first
              </h2>
              <button
                type="button"
                onClick={handleCopyQuickMessage}
                className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              >
                {copiedLeftMsg ? 'Copied!' : 'Copy message'}
              </button>
            </div>

            {topQuestions.length === 0 ? (
              <p className="text-xs text-slate-600">
                No missing or unclear decisions were flagged.
              </p>
            ) : (
              <ol className="space-y-1.5">
                {topQuestions.map((gap, index) => (
                  <li
                    key={gap.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-2 text-xs"
                  >
                    <div className="mb-0.5 flex flex-wrap items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-[10px] text-white">
                          {index + 1}
                        </span>
                        <span
                          className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${ASK_FIRST_BADGE[gap.priority]}`}
                        >
                          {gap.priority}
                        </span>
                        <span>{gap.category}</span>
                      </span>
                      {gap.kind === 'unclear' &&
                        gap.phraseFound &&
                        typeof gap.start === 'number' &&
                        typeof gap.end === 'number' && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveHighlight({
                                id: gap.id,
                                start: gap.start!,
                                end: gap.end!,
                                label: gap.category,
                                tone: 'gap',
                                nonce: Date.now(),
                              })
                            }
                            className="text-[11px] font-semibold text-slate-800 underline underline-offset-2 hover:text-slate-950"
                          >
                            Highlight in request
                          </button>
                        )}
                    </div>
                    <p className="font-medium leading-snug text-slate-900">
                      {gap.question}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>

        {/* Right panel: Decisions & evidence + collapsible Scope Gap Details */}
        <div className="min-w-0 space-y-3">
          <RequirementList
            requirements={result.requirements}
            gaps={result.gaps}
            excludedGapIds={topQuestionIds}
            activeHighlight={activeHighlight}
            onHighlight={setActiveHighlight}
          />

          <GapReport
            gaps={result.gaps}
            excludedGapIds={topQuestionIds}
            activeHighlight={activeHighlight}
            onHighlight={setActiveHighlight}
          />
        </div>
      </div>

      {/* Possible Conflicts */}
      {result.contradictions.length > 0 && (
        <section
          aria-label="Possible conflicts"
          className="min-w-0 rounded-xl border border-rose-200 bg-rose-50/50 p-3 shadow-sm sm:p-3.5"
        >
          <h2 className="text-sm font-semibold text-rose-950">
            Possible conflict ({result.contradictions.length})
          </h2>
          <p className="mt-0.5 text-xs text-rose-900">
            Possible conflict. Review with the client. This may not be a real conflict.
          </p>
          <div className="mt-2 space-y-2">
            {result.contradictions.map((conflict, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-rose-200 bg-white p-2.5"
              >
                <p className="text-xs font-medium text-slate-900 sm:text-sm">
                  {conflict.description}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {conflict.matches.map((m, mIdx) =>
                    m.found &&
                    typeof m.start === 'number' &&
                    typeof m.end === 'number' ? (
                      <button
                        key={mIdx}
                        type="button"
                        onClick={() =>
                          setActiveHighlight({
                            id: `conflict-${idx}-${mIdx}`,
                            start: m.start!,
                            end: m.end!,
                            label: 'Possible conflict',
                            tone: 'conflict',
                            nonce: Date.now(),
                          })
                        }
                        className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-900 underline underline-offset-2 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-900"
                      >
                        &ldquo;{m.phrase}&rdquo;
                      </button>
                    ) : (
                      <span
                        key={mIdx}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                      >
                        &ldquo;{m.phrase}&rdquo;
                      </span>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Client message + Editable brief and checklist */}
      <EditableBrief
        initialBrief={result.brief}
        initialChecklist={result.checklist}
        initialQuestions={result.questions}
        requirements={result.requirements}
        gaps={result.gaps}
        clientMessage={clientMessage}
        isMessageEdited={isMessageEdited}
        onClientMessageChange={handleClientMessageChange}
        onRegenerateClientMessage={handleRegenerateClientMessage}
      />

      {/* Phase 5: Client Review & Sign-Off */}
      <ClientReviewPanel
        result={result}
        approvedRecord={approvedRecord}
        onApproved={setApprovedRecord}
      />

      {/* Phase 6: Scope Drift Radar */}
      <ScopeDriftPanel approvedRecord={approvedRecord} />
    </div>
  );
}
