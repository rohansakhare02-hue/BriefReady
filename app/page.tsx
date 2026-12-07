'use client';

import { useEffect, useRef, useState } from 'react';
import { LoadingStatus } from '@/components/LoadingStatus';
import { RequestInput } from '@/components/RequestInput';
import { ResultsView } from '@/components/ResultsView';
import {
  requiresReplaceConfirmation,
  runAnalyzeRequestClient,
} from '@/lib/analyzeClient';
import {
  getSampleAnalysis,
  MESSY_DEMO_REQUEST,
  SAMPLE_REQUEST_TEXT,
} from '@/lib/demo';
import type { ErrorDetails } from '@/lib/errors';
import type { AnalysisResult } from '@/lib/schema';

type PendingAnalysisAction =
  | { kind: 'analyze' }
  | { kind: 'messy-demo' }
  | { kind: 'sample'; reason: 'manual' | 'fallback' };

export default function HomePage() {
  const [requestText, setRequestText] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [sampleReason, setSampleReason] = useState<'manual' | 'fallback'>(
    'manual'
  );
  const [resultVersion, setResultVersion] = useState(0);
  const [isInputCollapsed, setIsInputCollapsed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ErrorDetails | null>(null);
  const [hasEditedMessage, setHasEditedMessage] = useState(false);
  const [pendingAction, setPendingAction] =
    useState<PendingAnalysisAction | null>(null);

  const inFlightRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      abortControllerRef.current?.abort();
    };
  }, []);

  async function executeAnalyze(textToAnalyze: string) {
    await runAnalyzeRequestClient(textToAnalyze, {
      inFlightRef,
      abortControllerRef,
      onStart: () => {
        setIsLoading(true);
        setError(null);
        setResult(null);
        setHasEditedMessage(false);
        setPendingAction(null);
      },
      onSuccess: (nextResult) => {
        setResult(nextResult);
        setSampleReason('manual');
        setResultVersion((v) => v + 1);
        setIsInputCollapsed(true);
      },
      onError: (err) => {
        setError(err);
      },
      onFinally: () => {
        setIsLoading(false);
      },
    });
  }

  function executePendingOrDirect(action: PendingAnalysisAction) {
    if (action.kind === 'analyze') {
      void executeAnalyze(requestText);
      return;
    }
    if (action.kind === 'messy-demo') {
      setRequestText(MESSY_DEMO_REQUEST);
      setIsInputCollapsed(false);
      void executeAnalyze(MESSY_DEMO_REQUEST);
      return;
    }
    setError(null);
    setRequestText(SAMPLE_REQUEST_TEXT);
    setResult(getSampleAnalysis());
    setSampleReason(action.reason);
    setResultVersion((v) => v + 1);
    setHasEditedMessage(false);
    setIsInputCollapsed(true);
  }

  function requestWithEditGuard(action: PendingAnalysisAction) {
    if (inFlightRef.current || isLoading) return;
    if (
      requiresReplaceConfirmation({
        hasEditedMessage,
        hasResult: result !== null,
        confirmed: false,
      })
    ) {
      setPendingAction(action);
      return;
    }
    executePendingOrDirect(action);
  }

  function handleConfirmReplaceEdited() {
    if (!pendingAction || inFlightRef.current || isLoading) return;
    const action = pendingAction;
    setPendingAction(null);
    setHasEditedMessage(false);
    executePendingOrDirect(action);
  }

  function handleAnalyze() {
    requestWithEditGuard({ kind: 'analyze' });
  }

  function handleTryMessyDemo() {
    requestWithEditGuard({ kind: 'messy-demo' });
  }

  function handleLoadSample(reason: 'manual' | 'fallback' = 'manual') {
    requestWithEditGuard({ kind: 'sample', reason });
  }

  function handleReset() {
    if (inFlightRef.current || isLoading) return;
    setRequestText('');
    setResult(null);
    setError(null);
    setHasEditedMessage(false);
    setPendingAction(null);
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
          onLoadSample={() => handleLoadSample('manual')}
          isLoading={isLoading}
          hasResult={result !== null}
          isCollapsed={isInputCollapsed}
          onToggleCollapse={setIsInputCollapsed}
        />

        {pendingAction && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
          >
            <span className="font-medium">
              You edited the client clarification message in the current brief. Running a new analysis will replace it.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmReplaceEdited}
                className="rounded-lg bg-amber-900 px-3 py-1 font-semibold text-white hover:bg-amber-800"
              >
                Continue &amp; replace
              </button>
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1 font-medium text-amber-900 hover:bg-amber-100"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {isLoading && <LoadingStatus isLoading={isLoading} />}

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
                    onClick={() => handleLoadSample('fallback')}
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

        {result && (
          <ResultsView
            key={resultVersion}
            result={result}
            sampleReason={sampleReason}
            onMessageEditedChange={setHasEditedMessage}
          />
        )}
      </div>
    </main>
  );
}
