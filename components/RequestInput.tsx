'use client';

import { useEffect, useRef } from 'react';
import { MAX_REQUEST_LENGTH } from '@/lib/analysis';
import { EXAMPLE_REQUESTS } from '@/lib/demo';

interface RequestInputProps {
  value: string;
  onChange: (value: string) => void;
  onAnalyze: () => void;
  onTryMessyDemo: () => void;
  onReset: () => void;
  onLoadSample: () => void;
  isLoading: boolean;
  hasResult: boolean;
  isCollapsed: boolean;
  onToggleCollapse: (collapsed: boolean) => void;
}

export function RequestInput({
  value,
  onChange,
  onAnalyze,
  onTryMessyDemo,
  onReset,
  onLoadSample,
  isLoading,
  hasResult,
  isCollapsed,
  onToggleCollapse,
}: RequestInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const charCount = value.length;
  const isOverLimit = charCount > MAX_REQUEST_LENGTH;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || isCollapsed) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(120, el.scrollHeight)}px`;
  }, [value, isCollapsed]);

  if (hasResult && isCollapsed) {
    const preview = value.trim().replace(/\s+/g, ' ');
    return (
      <section
        aria-label="Collapsed client request"
        className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-2.5"
      >
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-900">
              Client request
            </span>
            <span className="text-[11px] text-slate-500">
              ({charCount.toLocaleString()} chars)
            </span>
          </div>
          <p className="truncate text-xs text-slate-600">
            {preview || 'No request text entered.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onToggleCollapse(false)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            Edit request
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onTryMessyDemo}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:opacity-50"
          >
            Try the messy demo
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onReset}
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            Reset
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Client request input"
      className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label
            htmlFor="client-request-input"
            className="text-sm font-semibold text-slate-900"
          >
            Client request
          </label>
          {hasResult && (
            <button
              type="button"
              onClick={() => onToggleCollapse(true)}
              className="rounded px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
            >
              Collapse
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500">Examples:</span>
          {EXAMPLE_REQUESTS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isLoading}
              onClick={() => onChange(preset.text)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <textarea
        ref={textareaRef}
        id="client-request-input"
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={isLoading}
        placeholder="Paste a client email, WhatsApp message, or project description here. For example: 'We need a clean website for our clinic with online appointment booking and UPI payments before next month...'"
        className="min-h-[120px] w-full resize-none overflow-hidden rounded-lg border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50"
      />

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAnalyze}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isLoading ? 'Analyzing your request...' : 'Analyze Request'}
          </button>

          <button
            type="button"
            onClick={onTryMessyDemo}
            disabled={isLoading}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Try the messy demo
          </button>

          <button
            type="button"
            onClick={onLoadSample}
            disabled={isLoading}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Load sample result
          </button>

          {(value.length > 0 || hasResult) && (
            <button
              type="button"
              onClick={onReset}
              disabled={isLoading}
              className="rounded-lg border border-transparent px-2.5 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Reset
            </button>
          )}
        </div>

        <span
          className={`text-xs font-medium ${
            isOverLimit ? 'text-red-700' : 'text-slate-500'
          }`}
        >
          {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} chars
        </span>
      </div>
    </section>
  );
}
