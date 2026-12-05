'use client';

import { useEffect, useMemo, useRef } from 'react';

export type HighlightTone = 'confirmed' | 'unclear' | 'gap' | 'conflict';

export interface EvidenceSpan {
  id: string;
  start: number;
  end: number;
  label: string;
  tone: HighlightTone;
}

export interface ActiveHighlight {
  id?: string;
  start: number;
  end: number;
  label: string;
  tone: HighlightTone;
  nonce?: number;
}

interface SourceTextProps {
  originalText: string;
  spans: EvidenceSpan[];
  activeHighlight: ActiveHighlight | null;
  onClearHighlight: () => void;
  summary: {
    confirmed: number;
    unclear: number;
    missing: number;
  };
}

const DEFAULT_TONE_CLASSES: Record<HighlightTone, string> = {
  confirmed:
    'bg-emerald-100 text-emerald-950 underline decoration-emerald-600/70 decoration-2 underline-offset-2',
  unclear:
    'bg-amber-100 text-amber-950 underline decoration-amber-600/70 decoration-dotted decoration-2 underline-offset-2',
  gap: 'bg-amber-100 text-amber-950 underline decoration-amber-600/70 decoration-dashed decoration-2 underline-offset-2',
  conflict:
    'bg-rose-100 text-rose-950 underline decoration-rose-600/70 decoration-wavy underline-offset-2',
};

const ACTIVE_TONE_CLASSES: Record<HighlightTone, string> = {
  confirmed:
    'animate-highlight-focus bg-emerald-200 text-emerald-950 ring-2 ring-emerald-700 font-medium transition-all duration-300',
  unclear:
    'animate-highlight-focus bg-amber-200 text-amber-950 ring-2 ring-amber-700 font-medium transition-all duration-300',
  gap: 'animate-highlight-focus bg-amber-200 text-amber-950 ring-2 ring-amber-700 font-medium transition-all duration-300',
  conflict:
    'animate-highlight-focus bg-rose-200 text-rose-950 ring-2 ring-rose-700 font-medium transition-all duration-300',
};

interface TextSegment {
  text: string;
  span: EvidenceSpan | null;
  isActive: boolean;
}

function overlaps(
  a: { start: number; end: number },
  b: { start: number; end: number }
) {
  return a.start < b.end && b.start < a.end;
}

export function SourceText({
  originalText,
  spans,
  activeHighlight,
  onClearHighlight,
  summary,
}: SourceTextProps) {
  const activeMarkRef = useRef<HTMLElement | null>(null);

  const hasValidActive =
    activeHighlight !== null &&
    activeHighlight.start >= 0 &&
    activeHighlight.end <= originalText.length &&
    activeHighlight.start < activeHighlight.end;

  useEffect(() => {
    if (hasValidActive && activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeHighlight, hasValidActive]);

  const segments = useMemo<TextSegment[]>(() => {
    const validSpans = spans.filter(
      (s) => s.start >= 0 && s.end <= originalText.length && s.start < s.end
    );

    const accepted: Array<EvidenceSpan & { isActive: boolean }> = [];

    if (hasValidActive && activeHighlight) {
      accepted.push({
        id: activeHighlight.id ?? '__active__',
        start: activeHighlight.start,
        end: activeHighlight.end,
        label: activeHighlight.label,
        tone: activeHighlight.tone,
        isActive: true,
      });
    }

    const sortedDefaults = [...validSpans].sort(
      (a, b) => a.start - b.start || b.end - b.start - (a.end - a.start)
    );

    for (const candidate of sortedDefaults) {
      if (accepted.some((taken) => overlaps(taken, candidate))) {
        continue;
      }
      accepted.push({ ...candidate, isActive: false });
    }

    accepted.sort((a, b) => a.start - b.start);

    const result: TextSegment[] = [];
    let cursor = 0;

    for (const span of accepted) {
      if (span.start > cursor) {
        result.push({
          text: originalText.slice(cursor, span.start),
          span: null,
          isActive: false,
        });
      }
      result.push({
        text: originalText.slice(span.start, span.end),
        span,
        isActive: span.isActive,
      });
      cursor = span.end;
    }

    if (cursor < originalText.length) {
      result.push({
        text: originalText.slice(cursor),
        span: null,
        isActive: false,
      });
    }

    return result;
  }, [originalText, spans, activeHighlight, hasValidActive]);

  return (
    <section
      aria-label="Original client request with Evidence Lens highlights"
      className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-3.5"
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Original request
        </h2>
        {hasValidActive && (
          <button
            type="button"
            onClick={onClearHighlight}
            className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            Clear selection
          </button>
        )}
      </div>

      <div
        aria-label="Highlight legend and counts"
        className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700"
      >
        <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50/80 px-1.5 py-0.5 font-medium text-emerald-900">
          <span aria-hidden="true">✓</span> Confirmed ({summary.confirmed})
        </span>
        <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50/80 px-1.5 py-0.5 font-medium text-amber-900">
          <span aria-hidden="true">?</span> Unclear ({summary.unclear})
        </span>
        <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
          <span aria-hidden="true">○</span> Missing ({summary.missing})
        </span>
      </div>

      <div className="whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-800 sm:text-sm">
        {segments.map((segment, index) => {
          if (!segment.span) {
            return <span key={index}>{segment.text}</span>;
          }

          const classes = segment.isActive
            ? ACTIVE_TONE_CLASSES[segment.span.tone]
            : DEFAULT_TONE_CLASSES[segment.span.tone];

          return (
            <mark
              key={
                segment.isActive
                  ? `${segment.span.id}-active-${activeHighlight?.nonce ?? 0}`
                  : `${segment.span.id}-${index}`
              }
              ref={segment.isActive ? activeMarkRef : undefined}
              title={segment.span.label}
              className={`rounded-sm px-0.5 ${classes}`}
            >
              {segment.text}
            </mark>
          );
        })}
      </div>
    </section>
  );
}
