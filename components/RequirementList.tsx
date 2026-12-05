'use client';

import type { ValidatedRequirement } from '@/lib/schema';
import type { ActiveHighlight } from './SourceText';

interface RequirementListProps {
  requirements: ValidatedRequirement[];
  activeHighlight: ActiveHighlight | null;
  onHighlight: (highlight: ActiveHighlight) => void;
}

export function RequirementList({
  requirements,
  activeHighlight,
  onHighlight,
}: RequirementListProps) {
  const confirmed = requirements.filter((r) => r.status === 'confirmed');
  const unclear = requirements.filter((r) => r.status === 'unclear');

  if (requirements.length === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          Requirements analysis
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          No clear requirements could be extracted from this request. Review the Scope Gap Report below before committing to any work.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Requirements breakdown"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">
          Requirements ({confirmed.length} Confirmed, {unclear.length} Unclear)
        </h2>
        <span className="text-xs text-slate-500">
          Confirmed items require a verbatim quote found in the request.
        </span>
      </div>

      <div className="space-y-3">
        {requirements.map((req) => {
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
              key={req.id}
              className={`rounded-lg border p-3.5 transition ${
                isConfirmed
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : 'border-amber-200 bg-amber-50/40'
              } ${isActive ? 'ring-2 ring-slate-900' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">{req.text}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      isConfirmed
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    <span aria-hidden="true">{isConfirmed ? '✓' : '?'}</span>
                    {isConfirmed ? 'Confirmed' : 'Unclear'}
                  </span>

                  {isConfirmed && req.quoteFound && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                      Quote found in request
                    </span>
                  )}

                  {req.downgraded && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-xs font-medium text-amber-900">
                      Quote not found, moved to Unclear
                    </span>
                  )}
                </div>
              </div>

              <p className="mt-1.5 text-xs text-slate-600">{req.reason}</p>

              {req.note && (
                <p className="mt-1 text-xs font-medium text-amber-900">
                  {req.note}
                </p>
              )}

              {req.quote && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                  <span className="italic text-slate-700">
                    &ldquo;{req.quote}&rdquo;
                  </span>
                  {canHighlight && (
                    <button
                      type="button"
                      onClick={() =>
                        onHighlight({
                          start: req.start!,
                          end: req.end!,
                          label: req.text,
                          tone: isConfirmed ? 'confirmed' : 'unclear',
                        })
                      }
                      className="font-semibold text-slate-900 underline underline-offset-2 hover:text-slate-700"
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
    </section>
  );
}
