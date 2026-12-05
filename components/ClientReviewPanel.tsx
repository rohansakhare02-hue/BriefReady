'use client';

import { useState } from 'react';
import {
  createInitialReviewDecisions,
  formatReviewMarkdown,
  formatReviewWhatsAppSummary,
  submitClientApproval,
  summarizeReviewProgress,
  type ApprovedBriefRecord,
  type ClientDecisionStatus,
  type ReviewDecisionItem,
} from '@/lib/review';
import type { AnalysisResult } from '@/lib/schema';

interface ClientReviewPanelProps {
  result: AnalysisResult;
  approvedRecord: ApprovedBriefRecord | null;
  onApproved: (record: ApprovedBriefRecord) => void;
}

export function ClientReviewPanel({
  result,
  approvedRecord,
  onApproved,
}: ClientReviewPanelProps) {
  const [decisions, setDecisions] = useState<ReviewDecisionItem[]>(() =>
    createInitialReviewDecisions(result)
  );
  const [readOnlyPreview, setReadOnlyPreview] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [overallComment, setOverallComment] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [signOffError, setSignOffError] = useState<string | null>(null);
  const [copiedKind, setCopiedKind] = useState<'md' | 'summary' | null>(null);

  const progress = summarizeReviewProgress(decisions);

  function updateStatus(id: string, status: ClientDecisionStatus) {
    setDecisions((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, clientStatus: status } : item
      )
    );
  }

  function updateNote(id: string, clientNote: string) {
    setDecisions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, clientNote } : item))
    );
  }

  function handleSubmitSignOff() {
    setSignOffError(null);
    try {
      const record = submitClientApproval({
        reviewerName,
        acknowledged,
        overallComment,
        briefText: result.brief,
        originalRequest: result.originalText,
        decisions,
      });
      onApproved(record);
    } catch (err) {
      setSignOffError(
        err instanceof Error ? err.message : 'Unable to submit approval.'
      );
    }
  }

  async function handleCopy(kind: 'md' | 'summary') {
    const text =
      kind === 'md'
        ? formatReviewMarkdown({
            briefText: result.brief,
            decisions,
            overallComment,
            approvedRecord,
          })
        : formatReviewWhatsAppSummary({
            briefText: result.brief,
            decisions,
            overallComment,
            approvedRecord,
          });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(kind);
      setTimeout(() => setCopiedKind(null), 2000);
    } catch {
      setSignOffError('Clipboard blocked; use Download Markdown instead.');
    }
  }

  function handleDownloadMarkdown() {
    const md = formatReviewMarkdown({
      briefText: result.brief,
      decisions,
      overallComment,
      approvedRecord,
    });
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = approvedRecord
      ? `briefready-approved-${approvedRecord.approvedAt.slice(0, 10)}.md`
      : 'briefready-draft-review.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <section
      aria-label="Client review and sign-off"
      className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900 sm:text-base">
              Client review &amp; sign-off
            </h2>
            {approvedRecord ? (
              <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                Approved by {approvedRecord.reviewerName}
              </span>
            ) : (
              <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                Pending explicit client sign-off
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Session-based review view (no database or public link exposure). AI-proposed items require explicit client confirmation or correction.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setReadOnlyPreview((v) => !v)}
            className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {readOnlyPreview ? 'Edit review decisions' : 'Client preview'}
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Export Markdown (.md)
          </button>
          <button
            type="button"
            onClick={() => handleCopy('summary')}
            className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {copiedKind === 'summary' ? 'Copied summary!' : 'Copy WhatsApp/Email'}
          </button>
        </div>
      </div>

      {/* Live progress bar */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-900">
          {progress.confirmed} Client-confirmed
        </span>
        <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-900">
          {progress.corrected} Corrected
        </span>
        <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
          {progress.pending} Pending
        </span>
      </div>

      {approvedRecord && (
        <div
          role="status"
          className="rounded-lg border border-emerald-300 bg-emerald-50/70 p-2.5 text-xs text-emerald-950"
        >
          <p className="font-semibold">
            Timestamped sign-off recorded: {approvedRecord.approvedAt}
          </p>
          <p className="mt-0.5">
            Signed off by <span className="font-semibold">{approvedRecord.reviewerName}</span>.
            Scope Drift Radar below can now compare new messages against this approved brief.
          </p>
        </div>
      )}

      {/* Decision items */}
      <div className="space-y-2">
        {decisions.map((item) => (
          <div
            key={item.id}
            className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <span className="mr-1.5 inline-block rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                  AI-proposed: {item.aiStatus}
                </span>
                <span className="text-sm font-medium text-slate-900">
                  {item.label}
                </span>
                {item.quote && (
                  <p className="mt-0.5 italic text-slate-500">
                    Quote found in request: &ldquo;{item.quote}&rdquo;
                  </p>
                )}
              </div>

              {readOnlyPreview ? (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    item.clientStatus === 'confirmed'
                      ? 'bg-emerald-600 text-white'
                      : item.clientStatus === 'corrected'
                        ? 'bg-amber-200 text-amber-950'
                        : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {item.clientStatus === 'confirmed'
                    ? 'Client-confirmed'
                    : item.clientStatus === 'corrected'
                      ? 'Client-corrected'
                      : 'Pending'}
                </span>
              ) : (
                <div className="flex shrink-0 flex-wrap gap-1">
                  {(['confirmed', 'corrected', 'pending'] as const).map(
                    (status) => {
                      const active = item.clientStatus === status;
                      return (
                        <button
                          key={status}
                          type="button"
                          onClick={() => updateStatus(item.id, status)}
                          className={`rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                            active
                              ? status === 'confirmed'
                                ? 'bg-emerald-600 text-white'
                                : status === 'corrected'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-slate-900 text-white'
                              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {status === 'confirmed'
                            ? 'Confirm'
                            : status === 'corrected'
                              ? 'Correct'
                              : 'Pending'}
                        </button>
                      );
                    }
                  )}
                </div>
              )}
            </div>

            {!readOnlyPreview ? (
              <input
                type="text"
                aria-label={`Client note for ${item.label}`}
                value={item.clientNote}
                onChange={(e) => updateNote(item.id, e.target.value)}
                placeholder="Optional client correction or clarification note..."
                className="mt-2 w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            ) : (
              item.clientNote.trim() && (
                <p className="mt-1 text-xs text-slate-700">
                  Client note: {item.clientNote}
                </p>
              )
            )}
          </div>
        ))}
      </div>

      {/* Overall comment & explicit sign-off */}
      <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div>
          <label
            htmlFor="client-overall-comment"
            className="mb-1 block text-xs font-semibold text-slate-800"
          >
            Client comments or clarifications
          </label>
          <textarea
            id="client-overall-comment"
            rows={2}
            value={overallComment}
            onChange={(e) => setOverallComment(e.target.value)}
            placeholder="Add any final client comments or conditions..."
            className="w-full rounded border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:items-end">
          <div>
            <label
              htmlFor="client-reviewer-name"
              className="mb-1 block text-xs font-semibold text-slate-800"
            >
              Reviewer / Client name
            </label>
            <input
              id="client-reviewer-name"
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="e.g., Priya Sharma"
              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-slate-800">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span>I explicitly approve the reviewed brief above.</span>
            </label>

            <button
              type="button"
              onClick={handleSubmitSignOff}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-800"
            >
              {approvedRecord ? 'Update sign-off' : 'Submit client sign-off'}
            </button>
          </div>
        </div>

        {signOffError && (
          <p role="alert" className="text-xs font-medium text-rose-700">
            {signOffError}
          </p>
        )}
      </div>
    </section>
  );
}
