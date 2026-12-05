'use client';

import type { GapPriority, ValidatedGap } from '@/lib/schema';
import type { ActiveHighlight } from './SourceText';

interface GapReportProps {
  gaps: ValidatedGap[];
  excludedGapIds: Set<string>;
  activeHighlight: ActiveHighlight | null;
  onHighlight: (highlight: ActiveHighlight) => void;
}

const PRIORITY_BADGES: Record<
  GapPriority,
  { icon: string; classes: string }
> = {
  High: {
    icon: '▲',
    classes: 'bg-rose-100 text-rose-900 border border-rose-300',
  },
  Medium: {
    icon: '■',
    classes: 'bg-amber-100 text-amber-900 border border-amber-300',
  },
  Low: {
    icon: '●',
    classes: 'bg-slate-100 text-slate-800 border border-slate-300',
  },
};

export function GapReport({
  gaps,
  excludedGapIds,
  activeHighlight,
  onHighlight,
}: GapReportProps) {
  const remainingGaps = gaps.filter((gap) => !excludedGapIds.has(gap.id));

  if (gaps.length === 0 || remainingGaps.length === 0) {
    return null;
  }

  return (
    <details
      aria-label="Scope Gap Report"
      className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-3.5"
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="inline text-sm font-semibold text-slate-900">
            Additional Scope Gap Details ({remainingGaps.length})
          </h2>
          <p className="text-xs text-slate-500">
            Expand to review deterministic priority reasons and possible consequences for gaps beyond the top 3.
          </p>
        </div>
        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
          Expand / collapse
        </span>
      </summary>

      <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
        {remainingGaps.map((gap) => {
          const badge = PRIORITY_BADGES[gap.priority];
          const canHighlight =
            gap.phraseFound &&
            typeof gap.start === 'number' &&
            typeof gap.end === 'number';
          const isActive =
            canHighlight &&
            activeHighlight?.start === gap.start &&
            activeHighlight?.end === gap.end;

          return (
            <div
              key={gap.id}
              className={`rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 ${
                isActive ? 'ring-2 ring-slate-900' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                  >
                    <span aria-hidden="true">{badge.icon}</span>
                    {gap.priority}
                  </span>
                  <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-800">
                    {gap.category}
                  </span>
                </div>

                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    gap.kind === 'missing'
                      ? 'bg-slate-200 text-slate-800'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {gap.kind === 'missing'
                    ? 'Not mentioned in request.'
                    : 'Unclear wording'}
                </span>
              </div>

              {gap.kind === 'unclear' && (
                <p className="mt-1.5 text-xs font-medium text-slate-900">
                  {gap.question}
                </p>
              )}

              <p className="mt-1.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-700">
                  Why {gap.priority}:
                </span>{' '}
                {gap.priorityReason}
              </p>

              <p className="mt-1 text-xs text-slate-700">
                <span className="font-semibold">Possible consequence:</span>{' '}
                {gap.consequence}
              </p>

              {gap.phrase && gap.kind === 'unclear' && (
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2 py-1 text-xs">
                  <span className="min-w-0 break-words italic text-slate-700">
                    &ldquo;{gap.phrase}&rdquo;
                  </span>
                  {canHighlight && (
                    <button
                      type="button"
                      onClick={() =>
                        onHighlight({
                          id: gap.id,
                          start: gap.start!,
                          end: gap.end!,
                          label: gap.category,
                          tone: 'gap',
                          nonce: Date.now(),
                        })
                      }
                      className="shrink-0 font-semibold text-slate-900 underline underline-offset-2 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                    >
                      Highlight in request
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}
