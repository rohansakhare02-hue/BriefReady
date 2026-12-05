'use client';

import { useState } from 'react';
import { RequestInput } from '@/components/RequestInput';
import { ResultsView } from '@/components/ResultsView';
import { MAX_REQUEST_LENGTH } from '@/lib/analysis';
import { getSampleAnalysis, SAMPLE_REQUEST_TEXT } from '@/lib/demo';
import { ERROR_MESSAGES, type ErrorDetails } from '@/lib/errors';
import type { AnalysisResult } from '@/lib/schema';

export default function HomePage() {
  const [requestText, setRequestText] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [resultVersion, setResultVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ErrorDetails | null>(null);

  async function handleAnalyze() {
    if (!requestText.trim()) {
      setError({ code: 'EMPTY_INPUT', ...ERROR_MESSAGES.EMPTY_INPUT });
      return;
    }

    if (requestText.length > MAX_REQUEST_LENGTH) {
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
        body: JSON.stringify({ text: requestText }),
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

  function handleLoadSample() {
    setError(null);
    setRequestText(SAMPLE_REQUEST_TEXT);
    setResult(getSampleAnalysis());
    setResultVersion((v) => v + 1);
  }

  function handleReset() {
    setRequestText('');
    setResult(null);
    setError(null);
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <header className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="flex items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/briefready-logo.png?v=2"
              alt="BriefReady"
              width={1024}
              height={1024}
              className="h-10 w-auto sm:h-12"
            />
          </h1>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
            AI proposes · Code validates · User reviews
          </span>
        </div>
        <p className="mt-1.5 text-sm text-slate-600">
          Paste a vague client request and get a trust-checked brief, the decisions still missing, and a message ready to send back to the client.
        </p>
      </header>

      <div className="space-y-6">
        <RequestInput
          value={requestText}
          onChange={setRequestText}
          onAnalyze={handleAnalyze}
          onReset={handleReset}
          onLoadSample={handleLoadSample}
          isLoading={isLoading}
          hasResult={result !== null}
        />

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">Analysis could not be completed</p>
                <p className="mt-0.5 text-rose-900">{error.message}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {error.canRetry && (
                  <button
                    type="button"
                    onClick={handleAnalyze}
                    disabled={isLoading}
                    className="rounded-lg bg-rose-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                  >
                    Retry
                  </button>
                )}
                {error.offerSample && (
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    disabled={isLoading}
                    className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100"
                  >
                    Load sample result
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {result && (
          <ResultsView key={resultVersion} result={result} />
        )}
      </div>
    </main>
  );
}
