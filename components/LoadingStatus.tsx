'use client';

import { useEffect, useState } from 'react';
import { LOADING_STAGES } from '@/lib/analyzeClient';

interface LoadingStatusProps {
  isLoading: boolean;
}

const STAGE_INTERVAL_MS = 2200;

export function LoadingStatus({ isLoading }: LoadingStatusProps) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    if (!isLoading) {
      return;
    }

    const intervalId = setInterval(() => {
      setStageIndex((prev) => (prev + 1) % LOADING_STAGES.length);
    }, STAGE_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
    };
  }, [isLoading]);

  if (!isLoading) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[84px] items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
    >
      <span
        aria-hidden="true"
        className="h-5 w-5 shrink-0 rounded-full border-2 border-slate-300 border-t-slate-900 motion-safe:animate-spin"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">
          Analyzing your brief...
        </p>
        <p className="mt-0.5 text-xs font-medium text-slate-700">
          {LOADING_STAGES[stageIndex]}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Status stages rotate on the client while waiting for analysis.
        </p>
      </div>
    </div>
  );
}
