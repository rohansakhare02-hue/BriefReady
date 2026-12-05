'use client';

import { useState } from 'react';
import {
  buildApprovedBriefCorpus,
  buildChangeRequestReply,
  finalizeScopeDrift,
  type DriftDecisionStatus,
  type ScopeDriftResult,
} from '@/lib/drift';
import { ERROR_MESSAGES, type ErrorDetails } from '@/lib/errors';
import type { ApprovedBriefRecord } from '@/lib/review';

interface ScopeDriftPanelProps {
  approvedRecord: ApprovedBriefRecord | null;
}

const SAMPLE_FOLLOWUP_MESSAGE =
  'Quick update: please also add an automated Razorpay subscription billing portal, and we now need to go live in 3 days instead of one week.';

export function ScopeDriftPanel({ approvedRecord }: ScopeDriftPanelProps) {
  const [newMessage, setNewMessage] = useState('');
  const [driftResult, setDriftResult] = useState<ScopeDriftResult | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ErrorDetails | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);

  if (!approvedRecord) {
    return (
      <section
        aria-label="Scope Drift Radar"
        className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4"
      >
        <h2 className="text-sm font-semibold text-slate-900 sm:text-base">
          Scope Drift Radar
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Submit explicit client sign-off in <span className="font-semibold">Client review &amp; sign-off</span> above to unlock Scope Drift Radar. BriefReady never marks a brief approved automatically.
        </p>
      </section>
    );
  }

  const approvedCorpus = buildApprovedBriefCorpus(approvedRecord);

  async function handleCompare() {
    if (!newMessage.trim()) {
      setError({ code: 'EMPTY_INPUT', ...ERROR_MESSAGES.EMPTY_INPUT });
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/drift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvedCorpus,
          newMessage,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        result?: ScopeDriftResult;
        error?: ErrorDetails;
      } | null;

      if (!response.ok || !payload?.result) {
        setError(
          payload?.error ?? { code: 'UNKNOWN', ...ERROR_MESSAGES.UNKNOWN }
        );
        return;
      }

      setDriftResult(payload.result);
      setReplyText(
        buildChangeRequestReply(
          payload.result.items,
          approvedRecord?.reviewerName
        )
      );
    } catch {
      setError({ code: 'UNKNOWN', ...ERROR_MESSAGES.UNKNOWN });
    } finally {
      setIsLoading(false);
    }
  }

  function handleLoadSampleDrift() {
    setError(null);
    setNewMessage(SAMPLE_FOLLOWUP_MESSAGE);
    const sampleDrift = finalizeScopeDrift(
      approvedCorpus,
      SAMPLE_FOLLOWUP_MESSAGE,
      {
        summary:
          'Sample comparison identifies one added billing portal feature and one shortened launch timeline.',
        items: [
          {
            id: 'drift-1',
            kind: 'added',
            summary: 'Automated Razorpay subscription billing portal',
            newMessageQuote: 'automated Razorpay subscription billing portal',
            implication:
              'Subscription billing adds backend webhook, invoice, and testing scope.',
          },
          {
            id: 'drift-2',
            kind: 'changed',
            summary: 'Launch timeline shortened from one week to 3 days',
            approvedQuote: 'launch in one week',
            newMessageQuote: 'go live in 3 days',
            implication:
              'Cutting delivery to 3 days increases schedule risk unless scope is reduced.',
          },
        ],
      },
      'sample'
    );
    setDriftResult(sampleDrift);
    setReplyText(
      buildChangeRequestReply(sampleDrift.items, approvedRecord?.reviewerName)
    );
  }

  function updateItemDecision(id: string, decision: DriftDecisionStatus) {
    if (!driftResult) return;
    const nextItems = driftResult.items.map((item) =>
      item.id === id ? { ...item, userDecision: decision } : item
    );
    setDriftResult({ ...driftResult, items: nextItems });
    setReplyText(
      buildChangeRequestReply(nextItems, approvedRecord?.reviewerName)
    );
  }

  async function handleCopyReply() {
    try {
      await navigator.clipboard.writeText(replyText);
      setCopiedReply(true);
      setTimeout(() => setCopiedReply(false), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <section
      aria-label="Scope Drift Radar"
      className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 sm:text-base">
            Scope Drift Radar
          </h2>
          <p className="text-xs text-slate-500">
            Comparing against approved brief signed off by{' '}
            <span className="font-semibold text-slate-700">
              {approvedRecord.reviewerName}
            </span>
            . Approved brief is never modified automatically.
          </p>
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="drift-new-message"
            className="text-xs font-semibold text-slate-800"
          >
            New follow-up client message
          </label>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => setNewMessage(SAMPLE_FOLLOWUP_MESSAGE)}
            className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
          >
            Fill follow-up example
          </button>
        </div>
        <textarea
          id="drift-new-message"
          rows={3}
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          disabled={isLoading}
          placeholder="Paste a new email or WhatsApp message from the client to compare against the approved brief..."
          className="w-full rounded-lg border border-slate-300 p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={handleCompare}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-400"
          >
            {isLoading ? 'Comparing scope...' : 'Compare with Approved Brief'}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={handleLoadSampleDrift}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Load sample drift result
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-950"
        >
          <p className="font-semibold">{error.message}</p>
          {error.offerSample && (
            <button
              type="button"
              onClick={handleLoadSampleDrift}
              className="mt-1.5 rounded border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-900 hover:bg-rose-100"
            >
              Load sample drift result
            </button>
          )}
        </div>
      )}

      {driftResult && (
        <div className="space-y-3">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <span className="font-semibold">
              AI-proposed scope comparison — review carefully.
            </span>{' '}
            {driftResult.summary}
            {driftResult.source === 'sample' && (
              <span className="ml-2 rounded border border-blue-300 bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-900">
                Sample output, not a live AI analysis.
              </span>
            )}
          </div>

          {driftResult.items.length === 0 ? (
            <p className="text-xs text-slate-600">
              No added, changed, or removed items were flagged.
            </p>
          ) : (
            <div className="space-y-2">
              {driftResult.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span
                        className={`mr-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          item.kind === 'added'
                            ? 'bg-indigo-100 text-indigo-900'
                            : item.kind === 'changed'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-rose-100 text-rose-900'
                        }`}
                      >
                        {item.kind}
                      </span>
                      <span className="text-sm font-medium text-slate-900">
                        {item.summary}
                      </span>
                      {item.needsReview && (
                        <span className="ml-1.5 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
                          Missing source quote — verify carefully
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 gap-1">
                      {(['accepted', 'rejected', 'pending'] as const).map(
                        (decision) => {
                          const active = item.userDecision === decision;
                          return (
                            <button
                              key={decision}
                              type="button"
                              onClick={() =>
                                updateItemDecision(item.id, decision)
                              }
                              className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                                active
                                  ? decision === 'accepted'
                                    ? 'bg-emerald-600 text-white'
                                    : decision === 'rejected'
                                      ? 'bg-rose-700 text-white'
                                      : 'bg-slate-900 text-white'
                                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {decision === 'accepted'
                                ? 'Accept'
                                : decision === 'rejected'
                                  ? 'Reject'
                                  : 'Pending'}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  <p className="mt-1 text-slate-600">
                    <span className="font-semibold text-slate-700">
                      Possible implication:
                    </span>{' '}
                    {item.implication}
                  </p>

                  <div className="mt-1.5 space-y-1">
                    {item.approvedQuote && (
                      <p className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700">
                        <span className="font-semibold">
                          Approved brief (
                          {item.approvedQuoteFound
                            ? 'Quote found'
                            : 'Quote not found'}
                          ):
                        </span>{' '}
                        &ldquo;{item.approvedQuote}&rdquo;
                      </p>
                    )}
                    {item.newMessageQuote && (
                      <p className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700">
                        <span className="font-semibold">
                          New message (
                          {item.newQuoteFound
                            ? 'Quote found'
                            : 'Quote not found'}
                          ):
                        </span>{' '}
                        &ldquo;{item.newMessageQuote}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="drift-change-reply"
                className="text-xs font-semibold text-slate-900"
              >
                Suggested change-request reply (editable)
              </label>
              <button
                type="button"
                onClick={handleCopyReply}
                className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {copiedReply ? 'Copied reply!' : 'Copy change reply'}
              </button>
            </div>
            <textarea
              id="drift-change-reply"
              rows={5}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white p-2 text-xs leading-relaxed text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>
      )}
    </section>
  );
}
