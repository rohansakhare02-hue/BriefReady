'use client';

import { useEffect, useRef } from 'react';

export interface ActiveHighlight {
  start: number;
  end: number;
  label: string;
  tone: 'confirmed' | 'unclear' | 'gap' | 'conflict';
}

interface SourceTextProps {
  originalText: string;
  activeHighlight: ActiveHighlight | null;
  onClearHighlight: () => void;
}

const TONE_CLASSES: Record<ActiveHighlight['tone'], string> = {
  confirmed: 'bg-emerald-200 text-emerald-950 ring-2 ring-emerald-500',
  unclear: 'bg-amber-200 text-amber-950 ring-2 ring-amber-500',
  gap: 'bg-orange-200 text-orange-950 ring-2 ring-orange-500',
  conflict: 'bg-rose-200 text-rose-950 ring-2 ring-rose-500',
};

export function SourceText({
  originalText,
  activeHighlight,
  onClearHighlight,
}: SourceTextProps) {
  const markRef = useRef<HTMLElement | null>(null);

  const hasValidRange =
    activeHighlight !== null &&
    activeHighlight.start >= 0 &&
    activeHighlight.end <= originalText.length &&
    activeHighlight.start < activeHighlight.end;

  useEffect(() => {
    if (hasValidRange && markRef.current) {
      markRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeHighlight, hasValidRange]);

  return (
    <section
      aria-label="Original client request with Evidence Lens highlights"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Original request (Evidence Lens)
          </h2>
          <p className="text-xs text-slate-500">
            Click any confirmed requirement, unclear phrase, or conflict flag to locate its exact wording below.
          </p>
        </div>
        {hasValidRange && activeHighlight && (
          <button
            type="button"
            onClick={onClearHighlight}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Clear highlight
          </button>
        )}
      </div>

      {hasValidRange && activeHighlight && (
        <div className="mb-3 rounded-md bg-slate-100 px-3 py-1.5 text-xs text-slate-700">
          Highlighting: <span className="font-semibold">{activeHighlight.label}</span>
        </div>
      )}

      <div className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
        {hasValidRange && activeHighlight ? (
          <>
            {originalText.slice(0, activeHighlight.start)}
            <mark
              ref={markRef}
              className={`rounded px-1 py-0.5 font-medium ${TONE_CLASSES[activeHighlight.tone]}`}
            >
              {originalText.slice(activeHighlight.start, activeHighlight.end)}
            </mark>
            {originalText.slice(activeHighlight.end)}
          </>
        ) : (
          originalText
        )}
      </div>
    </section>
  );
}
