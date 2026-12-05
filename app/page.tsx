'use client';

import { useState } from 'react';
import { RequestInput } from '@/components/RequestInput';
import { ResultsView } from '@/components/ResultsView';
import { MAX_REQUEST_LENGTH } from '@/lib/analysis';
import {
  getSampleAnalysis,
  MESSY_DEMO_REQUEST,
  SAMPLE_REQUEST_TEXT,
} from '@/lib/demo';
import { ERROR_MESSAGES, type ErrorDetails } from '@/lib/errors';
import type { AnalysisResult } from '@/lib/schema';

export default function HomePage() {
  const [requestText, setRequestText] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [resultVersion, setResultVersion] = useState(0);
  const [isInputCollapsed, setIsInputCollapsed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ErrorDetails | null>(null);

  async function runAnalysis(textToAnalyze: string) {
    if (!textToAnalyze.trim()) {
      setError({ code: 'EMPTY_INPUT', ...ERROR_MESSAGES.EMPTY_INPUT });
      return;
    }

    if (textToAnalyze.length > MAX_REQUEST_LENGTH) {
      setError({ code: 'TOO_LONG', ...ERROR_MESSAGES.TOO_LONG });
      return;
    }

    setIsLoading(true);
    setError(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25_000);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToAnalyze }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as {
        result?: AnalysisResult;
        error?: ErrorDetails;
      } | null;

      if (!response.ok || !payload?.result) {
        setError(
          payload?.error ?? { code: 'UNKNOWN', ...ERROR_MESSAGES.UNKNOWN }
        );
        return;
      }

      setResult(payload.result);
      setResultVersion((v) => v + 1);
      setIsInputCollapsed(true);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setError({ code: 'TIMEOUT', ...ERROR_MESSAGES.TIMEOUT });
      } else {
        setError({ code: 'UNKNOWN', ...ERROR_MESSAGES.UNKNOWN });
      }
    } finally {
      clearTimeout(timeoutId);
      setIsLoading(false);
    }
  }

  function handleAnalyze() {
    void runAnalysis(requestText);
  }

  function handleTryMessyDemo() {
    setRequestText(MESSY_DEMO_REQUEST);
    setIsInputCollapsed(false);
    void runAnalysis(MESSY_DEMO_REQUEST);
  }

  function handleLoadSample() {
    setError(null);
    setRequestText(SAMPLE_REQUEST_TEXT);
    setResult(getSampleAnalysis());
    setResultVersion((v) => v + 1);
    setIsInputCollapsed(true);
  }

  function handleReset() {
    setRequestText('');
    setResult(null);
    setError(null);
    setIsInputCollapsed(false);
  }

  return (
    <main className="mx-auto max-w-[1200px] overflow-x-hidden px-4 py-4 sm:px-6 sm:py-5">
      <header className="mb-3.5 border-b border-slate-200 pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="flex items-center">
            <span className="inline-flex h-12 w-[70px] items-center justify-center overflow-hidden sm:h-14 sm:w-20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/briefready-logo.png?v=2"
                alt="BriefReady"
                width={1024}
                height={1024}
                className="h-12 w-12 max-w-none scale-[2.45] object-contain mix-blend-multiply sm:h-14 sm:w-14"
              />
            </span>
          </h1>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
            AI proposes · Code validates · User reviews
          </span>
        </div>
        <p className="mt-1.5 text-sm text-slate-600">
          Know what the client actually said before you start building. Paste a vague client request to get a trust-checked brief, missing decisions, and a message ready to send back.
        </p>
      </header>

      <div className="space-y-3.5">
        <RequestInput
          value={requestText}
          onChange={setRequestText}
          onAnalyze={handleAnalyze}
          onTryMessyDemo={handleTryMessyDemo}
          onReset={handleReset}
          onLoadSample={handleLoadSample}
          isLoading={isLoading}
          hasResult={result !== null}
          isCollapsed={isInputCollapsed}
          onToggleCollapse={setIsInputCollapsed}
        />

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Analysis could not be completed</p>
                <p className="mt-0.5 text-rose-900">{error.message}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {error.canRetry && (
                  <button
                    type="button"
                    onClick={handleAnalyze}
                    disabled={isLoading}
                    className="rounded-lg bg-rose-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-900"
                  >
                    Retry
                  </button>
                )}
                {error.offerSample && (
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    disabled={isLoading}
                    className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-900"
                  >
                    Load sample result
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {result && <ResultsView key={resultVersion} result={result} />}
      </div>
    </main>
  );
}
