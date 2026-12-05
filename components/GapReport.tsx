'use client';

import type { GapPriority, ValidatedGap } from '@/lib/schema';
import type { ActiveHighlight } from './SourceText';

interface GapReportProps {
  gaps: ValidatedGap[];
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
  activeHighlight,
  onHighlight,
}: GapReportProps) {
  return (
    <section
      aria-label="Scope Gap Report"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Scope Gap Report ({gaps.length})
          </h2>
          <p className="text-xs text-slate-500">
            Prioritized by project risk rules. Missing items are not treated as client-stated requirements.
          </p>
        </div>
      </div>

      {gaps.length === 0 ? (
        <p className="text-sm text-slate-600">
          No major scope gaps were flagged in this analysis.
        </p>
      ) : (
        <div className="space-y-3">
          {gaps.map((gap) => {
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
                className={`rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 ${
                  isActive ? 'ring-2 ring-slate-900' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.classes}`}
                    >
                      <span aria-hidden="true">{badge.icon}</span>
                      {gap.priority} priority
                    </span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-700 border border-slate-200">
                      {gap.category}
                    </span>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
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

                <p className="mt-2 text-sm font-medium text-slate-900">
                  {gap.question}
                </p>

                <p className="mt-1 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">
                    Why {gap.priority} priority:
                  </span>{' '}
                  {gap.priorityReason}
                </p>

                <p className="mt-1 text-xs text-slate-700">
                  <span className="font-semibold">Possible consequence:</span>{' '}
                  {gap.consequence}
                </p>

                {gap.phrase && gap.kind === 'unclear' && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                    <span className="italic text-slate-700">
                      Unclear phrase: &ldquo;{gap.phrase}&rdquo;
                    </span>
                    {canHighlight && (
                      <button
                        type="button"
                        onClick={() =>
                          onHighlight({
                            start: gap.start!,
                            end: gap.end!,
                            label: gap.category,
                            tone: 'gap',
                          })
                        }
                        className="font-semibold text-slate-900 underline underline-offset-2 hover:text-slate-700"
                      >
                        Highlight phrase
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
