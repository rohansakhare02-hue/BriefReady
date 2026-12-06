'use client';

import { useState } from 'react';
import { getMissingDecisions } from '@/lib/gaps';
import type { ValidatedGap, ValidatedRequirement } from '@/lib/schema';
import type { ActiveHighlight } from './SourceText';

interface RequirementListProps {
  requirements: ValidatedRequirement[];
  gaps: ValidatedGap[];
  excludedGapIds: Set<string>;
  activeHighlight: ActiveHighlight | null;
  onHighlight: (highlight: ActiveHighlight) => void;
}

type BucketFilter = 'all' | 'confirmed' | 'unclear' | 'missing';

export function RequirementList({
  requirements,
  gaps,
  excludedGapIds,
  activeHighlight,
  onHighlight,
}: RequirementListProps) {
  const [filter, setFilter] = useState<BucketFilter>('all');

  const confirmed = requirements.filter((r) => r.status === 'confirmed');
  const unclear = requirements.filter((r) => r.status === 'unclear');
  const allMissing = getMissingDecisions(gaps);
  const remainingMissing = allMissing.filter(
    (gap) => !excludedGapIds.has(gap.id)
  );

  const showConfirmed = filter === 'all' || filter === 'confirmed';
  const showUnclear = filter === 'all' || filter === 'unclear';
  const showMissing = filter === 'all' || filter === 'missing';

  const filters: Array<{ id: BucketFilter; label: string; count: number }> = [
    {
      id: 'all',
      label: 'All',
      count: confirmed.length + unclear.length + remainingMissing.length,
    },
    { id: 'confirmed', label: 'Confirmed', count: confirmed.length },
    { id: 'unclear', label: 'Unclear', count: unclear.length },
    { id: 'missing', label: 'Missing', count: remainingMissing.length },
  ];

  return (
    <section
      aria-label="Evidence Lens decisions breakdown"
      className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 sm:text-base">
            Decisions &amp; evidence
          </h2>
          <p className="text-xs text-slate-500">
            Confirmed items require a verbatim quote in the request.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter decisions by status"
          className="flex flex-wrap gap-1"
        >
          {filters.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-2 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </div>

      {confirmed.length === 0 &&
      unclear.length === 0 &&
      allMissing.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          No clear requirements or decisions were extracted from this request.
        </p>
      ) : (
        <div className="space-y-3">
          {showConfirmed && confirmed.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-emerald-900">
                Confirmed ({confirmed.length})
              </h3>
              {confirmed.map((req) => (
                <RequirementCard
                  key={req.id}
                  req={req}
                  activeHighlight={activeHighlight}
                  onHighlight={onHighlight}
                />
              ))}
            </div>
          )}

          {showUnclear && unclear.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-amber-900">
                Unclear ({unclear.length})
              </h3>
              {unclear.map((req) => (
                <RequirementCard
                  key={req.id}
                  req={req}
                  activeHighlight={activeHighlight}
                  onHighlight={onHighlight}
                />
              ))}
            </div>
          )}

          {showMissing && allMissing.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-700">
                Missing ({remainingMissing.length}
                {remainingMissing.length < allMissing.length
                  ? ` additional · ${allMissing.length - remainingMissing.length} in Ask these first`
                  : ''}
                )
              </h3>
              {remainingMissing.length === 0 ? (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  All missing decisions are already listed above in Ask these first.
                </p>
              ) : (
                remainingMissing.map((gap) => (
                  <details
                    key={gap.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5"
                  >
                    <summary className="cursor-pointer list-none">
                      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 break-words sm:flex-1">
                          <span className="mr-1.5 inline-block rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            {gap.category}
                          </span>
                          <span className="text-sm font-medium text-slate-900">
                            {gap.question}
                          </span>
                        </div>
                        <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          Not mentioned in request.
                        </span>
                      </div>
                    </summary>
                    <div className="mt-2 space-y-1 border-t border-slate-200 pt-1.5 text-xs text-slate-600">
                      <p>
                        <span className="font-semibold text-slate-700">
                          Why {gap.priority}:
                        </span>{' '}
                        {gap.priorityReason}
                      </p>
                      <p>
                        <span className="font-semibold text-slate-700">
                          Possible consequence:
                        </span>{' '}
                        {gap.consequence}
                      </p>
                    </div>
                  </details>
                ))
              )}
            </div>
          )}

          {((filter === 'confirmed' && confirmed.length === 0) ||
            (filter === 'unclear' && unclear.length === 0) ||
            (filter === 'missing' && allMissing.length === 0)) && (
            <p className="text-sm text-slate-500">
              No items in this category.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function RequirementCard({
  req,
  activeHighlight,
  onHighlight,
}: {
  req: ValidatedRequirement;
  activeHighlight: ActiveHighlight | null;
  onHighlight: (highlight: ActiveHighlight) => void;
}) {
  const isConfirmed = req.status === 'confirmed';
  const canHighlight =
    req.quoteFound &&
    typeof req.start === 'number' &&
    typeof req.end === 'number';
  const isActive =
    canHighlight &&
    activeHighlight?.start === req.start &&
    activeHighlight?.end === req.end;

  return (
    <div
      className={`rounded-lg border p-2.5 transition ${
        isConfirmed
          ? 'border-emerald-200 bg-emerald-50/40'
          : 'border-amber-200 bg-amber-50/40'
      } ${isActive ? 'ring-2 ring-slate-900' : ''}`}
    >
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between">
        <p className="min-w-0 break-words text-sm font-medium text-slate-900 sm:flex-1">
          {req.text}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isConfirmed
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            <span aria-hidden="true">{isConfirmed ? '✓' : '?'}</span>
            {isConfirmed ? 'Confirmed' : 'Unclear'}
          </span>

          {req.downgraded && (
            <span className="inline-flex items-center rounded-full border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-medium text-amber-900">
              {req.downgradeReason === 'meaning_unsupported'
                ? 'Meaning unsupported, moved to Unclear'
                : 'Quote not found, moved to Unclear'}
            </span>
          )}

          {isConfirmed && req.semanticStatus === 'unavailable' && (
            <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
              Meaning check unavailable
            </span>
          )}
        </div>
      </div>

      <p className="mt-1 text-xs text-slate-600">{req.reason}</p>

      {req.note && (
        <p className="mt-1 text-xs font-medium text-amber-900">{req.note}</p>
      )}

      {req.quote && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200/80 bg-white/80 px-2 py-1 text-xs">
          <span className="min-w-0 break-words text-slate-500">
            {req.quoteFound && (
              <span className="mr-1 text-[11px] text-slate-500">
                {isConfirmed && req.semanticStatus === 'supported'
                  ? 'Quote found in request · Meaning supported:'
                  : 'Quote found in request:'}
              </span>
            )}
            <span className="italic text-slate-600">&ldquo;{req.quote}&rdquo;</span>
          </span>
          {canHighlight && (
            <button
              type="button"
              onClick={() =>
                onHighlight({
                  id: req.id,
                  start: req.start!,
                  end: req.end!,
                  label: req.text,
                  tone: isConfirmed ? 'confirmed' : 'unclear',
                  nonce: Date.now(),
                })
              }
              className="shrink-0 font-semibold text-slate-800 underline underline-offset-2 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              Highlight in request
            </button>
          )}
        </div>
      )}
    </div>
  );
}
