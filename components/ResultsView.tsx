'use client';

import { useState } from 'react';
import type { AnalysisResult } from '@/lib/schema';
import { EditableBrief } from './EditableBrief';
import { GapReport } from './GapReport';
import { RequirementList } from './RequirementList';
import { SourceText, type ActiveHighlight } from './SourceText';

interface ResultsViewProps {
  result: AnalysisResult;
}

export function ResultsView({ result }: ResultsViewProps) {
  const [activeHighlight, setActiveHighlight] =
    useState<ActiveHighlight | null>(null);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-950"
        >
          <span className="font-semibold">Draft. Requires client review.</span>
          <span className="rounded-full bg-white px-3 py-0.5 text-xs font-semibold text-slate-900 border border-amber-200">
            {result.counts.confirmed} of {result.counts.total} key decisions confirmed
          </span>
        </div>

        {result.source === 'sample' && (
          <div
            role="status"
            className="rounded-lg border border-blue-300 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-950"
          >
            Sample output, not a live AI analysis.
          </div>
        )}
      </div>

      {result.contradictions.length > 0 && (
        <section
          aria-label="Possible conflicts"
          className="rounded-xl border border-rose-200 bg-rose-50/50 p-5 shadow-sm"
        >
          <h2 className="text-base font-semibold text-rose-950">
            Possible conflict ({result.contradictions.length})
          </h2>
          <p className="mt-1 text-xs text-rose-800">
            These statements may be in tension with each other. Confirm intent directly with the client.
          </p>
          <div className="mt-3 space-y-2.5">
            {result.contradictions.map((conflict, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-rose-200 bg-white p-3"
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-900">
                    Possible conflict
                  </span>
                </div>
                <p className="text-sm text-slate-900">{conflict.description}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {conflict.matches.map((m, mIdx) =>
                    m.found &&
                    typeof m.start === 'number' &&
                    typeof m.end === 'number' ? (
                      <button
                        key={mIdx}
                        type="button"
                        onClick={() =>
                          setActiveHighlight({
                            start: m.start!,
                            end: m.end!,
                            label: 'Possible conflict',
                            tone: 'conflict',
                          })
                        }
                        className="rounded border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-medium text-rose-900 underline underline-offset-2 hover:bg-rose-100"
                      >
                        &ldquo;{m.phrase}&rdquo;
                      </button>
                    ) : (
                      <span
                        key={mIdx}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700"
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

      <SourceText
        originalText={result.originalText}
        activeHighlight={activeHighlight}
        onClearHighlight={() => setActiveHighlight(null)}
      />

      <RequirementList
        requirements={result.requirements}
        activeHighlight={activeHighlight}
        onHighlight={setActiveHighlight}
      />

      <GapReport
        gaps={result.gaps}
        activeHighlight={activeHighlight}
        onHighlight={setActiveHighlight}
      />

      <EditableBrief
        initialBrief={result.brief}
        initialChecklist={result.checklist}
        initialQuestions={result.questions}
      />
    </div>
  );
}
