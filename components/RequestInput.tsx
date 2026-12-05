'use client';

import { EXAMPLE_REQUESTS } from '@/lib/demo';
import { MAX_REQUEST_LENGTH } from '@/lib/analysis';

interface RequestInputProps {
  value: string;
  onChange: (value: string) => void;
  onAnalyze: () => void;
  onReset: () => void;
  onLoadSample: () => void;
  isLoading: boolean;
  hasResult: boolean;
}

export function RequestInput({
  value,
  onChange,
  onAnalyze,
  onReset,
  onLoadSample,
  isLoading,
  hasResult,
}: RequestInputProps) {
  const charCount = value.length;
  const isOverLimit = charCount > MAX_REQUEST_LENGTH;

  return (
    <section
      aria-label="Client request input"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="client-request-input"
          className="text-sm font-semibold text-slate-900"
        >
          Client request
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Try an example:</span>
          {EXAMPLE_REQUESTS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isLoading}
              onClick={() => onChange(preset.text)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <textarea
        id="client-request-input"
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={isLoading}
        placeholder="Paste a client email, WhatsApp message, or project description here. For example: 'We need a clean website for our clinic with online appointment booking and UPI payments before next month...'"
        className="w-full rounded-lg border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50"
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onAnalyze}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isLoading ? 'Analyzing your request...' : 'Analyze Request'}
          </button>

          <button
            type="button"
            onClick={onLoadSample}
            disabled={isLoading}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Load sample result
          </button>

          {(value.length > 0 || hasResult) && (
            <button
              type="button"
              onClick={onReset}
              disabled={isLoading}
              className="rounded-lg border border-transparent px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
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
          {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
        </span>
      </div>
    </section>
  );
}
