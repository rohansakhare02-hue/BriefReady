import { describe, expect, it, vi } from 'vitest';
import {
  LOADING_STAGES,
  requiresReplaceConfirmation,
  resolveMessageSync,
  runAnalyzeRequestClient,
} from '@/lib/analyzeClient';
import { getSampleAnalysis, MESSY_DEMO_REQUEST } from '@/lib/demo';
import type { ErrorDetails } from '@/lib/errors';
import type { AnalysisResult } from '@/lib/schema';

describe('analyzeClient workflow, loading lifecycle, stale-result prevention, and timeout cleanup', () => {
  it('clears previous stale result on start, turns loading on then off on success', async () => {
    const sample = getSampleAnalysis();
    let currentResult: AnalysisResult | null = sample;
    let loading = false;
    let error: ErrorDetails | null = null;
    const states: string[] = [];

    const inFlightRef = { current: false };
    const abortControllerRef = { current: null as AbortController | null };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ result: { ...sample, source: 'live' } }), {
        status: 200,
      })
    );

    await runAnalyzeRequestClient(MESSY_DEMO_REQUEST, {
      inFlightRef,
      abortControllerRef,
      fetchImpl: fetchMock as unknown as typeof fetch,
      onStart: () => {
        loading = true;
        currentResult = null;
        error = null;
        states.push('start:loading=true,result=null');
      },
      onSuccess: (next) => {
        currentResult = next;
        states.push(`success:${next.source}`);
      },
      onError: (err) => {
        error = err;
      },
      onFinally: () => {
        loading = false;
        states.push('finally:loading=false');
      },
    });

    expect(LOADING_STAGES).toEqual([
      'Reading the client request',
      'Extracting requirements',
      'Checking missing decisions',
      'Preparing your verified brief',
    ]);
    expect(states).toEqual([
      'start:loading=true,result=null',
      'success:live',
      'finally:loading=false',
    ]);
    expect(loading).toBe(false);
    expect(error).toBeNull();
    expect(currentResult?.source).toBe('live');
    expect(abortControllerRef.current).toBeNull();
  });

  it('prevents duplicate requests on rapid double-click while in flight', async () => {
    const sample = getSampleAnalysis();
    const inFlightRef = { current: false };
    const abortControllerRef = { current: null as AbortController | null };

    let resolveFetch!: (res: Response) => void;
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const first = runAnalyzeRequestClient('Build a salon booking website.', {
      inFlightRef,
      abortControllerRef,
      fetchImpl: fetchMock as unknown as typeof fetch,
      onStart: () => {},
      onSuccess: () => {},
      onError: () => {},
      onFinally: () => {},
    });

    const second = runAnalyzeRequestClient('Build a salon booking website.', {
      inFlightRef,
      abortControllerRef,
      fetchImpl: fetchMock as unknown as typeof fetch,
      onStart: () => {},
      onSuccess: () => {},
      onError: () => {},
      onFinally: () => {},
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveFetch(
      new Response(JSON.stringify({ result: sample }), { status: 200 })
    );
    await Promise.all([first, second]);
    expect(inFlightRef.current).toBe(false);
  });

  it('clears stale result and stops loading on failure, then allows Retry to succeed', async () => {
    const sample = getSampleAnalysis();
    let currentResult: AnalysisResult | null = sample;
    let loading = false;
    let error: ErrorDetails | null = null;

    const inFlightRef = { current: false };
    const abortControllerRef = { current: null as AbortController | null };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 'OVERLOADED',
              message: 'The AI service is busy. Please retry in a moment.',
              statusCode: 503,
              canRetry: true,
              offerSample: true,
            },
          }),
          { status: 503 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ result: { ...sample, source: 'live' } }), {
          status: 200,
        })
      );

    await runAnalyzeRequestClient('Build an e-commerce app.', {
      inFlightRef,
      abortControllerRef,
      fetchImpl: fetchMock as unknown as typeof fetch,
      onStart: () => {
        loading = true;
        currentResult = null;
        error = null;
      },
      onSuccess: (next) => {
        currentResult = next;
      },
      onError: (err) => {
        error = err;
      },
      onFinally: () => {
        loading = false;
      },
    });

    // Stale result from before must be cleared even when the new request failed
    expect(currentResult).toBeNull();
    expect(loading).toBe(false);
    expect(error).toMatchObject({ code: 'OVERLOADED', canRetry: true });

    // Retry succeeds cleanly
    await runAnalyzeRequestClient('Build an e-commerce app.', {
      inFlightRef,
      abortControllerRef,
      fetchImpl: fetchMock as unknown as typeof fetch,
      onStart: () => {
        loading = true;
        currentResult = null;
        error = null;
      },
      onSuccess: (next) => {
        currentResult = next;
      },
      onError: (err) => {
        error = err;
      },
      onFinally: () => {
        loading = false;
      },
    });

    expect(loading).toBe(false);
    expect(error).toBeNull();
    expect(currentResult?.source).toBe('live');
  });

  it('aborts on timeout and reports TIMEOUT, and handles unmount abort cleanly', async () => {
    let loading = false;
    let error: ErrorDetails | null = null;
    const inFlightRef = { current: false };
    const abortControllerRef = { current: null as AbortController | null };

    const hangingFetch = vi.fn().mockImplementation(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('Aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        })
    );

    await runAnalyzeRequestClient('Build an e-commerce app.', {
      inFlightRef,
      abortControllerRef,
      fetchImpl: hangingFetch as unknown as typeof fetch,
      timeoutMs: 25,
      onStart: () => {
        loading = true;
        error = null;
      },
      onSuccess: () => {},
      onError: (err) => {
        error = err;
      },
      onFinally: () => {
        loading = false;
      },
    });

    expect(loading).toBe(false);
    expect(error).toMatchObject({ code: 'TIMEOUT', canRetry: true });
    expect(abortControllerRef.current).toBeNull();

    // Unmount cleanup abort should not emit a spurious error
    let unmountError: ErrorDetails | null = null;
    let unmountLoading = false;
    const unmountPromise = runAnalyzeRequestClient('Build a salon site.', {
      inFlightRef,
      abortControllerRef,
      fetchImpl: hangingFetch as unknown as typeof fetch,
      timeoutMs: 5000,
      onStart: () => {
        unmountLoading = true;
      },
      onSuccess: () => {},
      onError: (err) => {
        unmountError = err;
      },
      onFinally: () => {
        unmountLoading = false;
      },
    });

    abortControllerRef.current?.abort();
    await unmountPromise;
    expect(unmountLoading).toBe(false);
    expect(unmountError).toBeNull();
  });

  it('protects an edited clarification message from silent overwrite and resets edited flag on confirmation', () => {
    const blockedSync = resolveMessageSync({
      isEdited: true,
      confirmed: false,
      currentMessage: 'My custom edited client message',
      generatedMessage: 'New generated message',
    });
    expect(blockedSync).toEqual({
      requiresConfirmation: true,
      nextMessage: 'My custom edited client message',
      nextIsEdited: true,
    });

    const acceptedSync = resolveMessageSync({
      isEdited: true,
      confirmed: true,
      currentMessage: 'My custom edited client message',
      generatedMessage: 'New generated message',
    });
    expect(acceptedSync).toEqual({
      requiresConfirmation: false,
      nextMessage: 'New generated message',
      nextIsEdited: false,
    });

    expect(
      requiresReplaceConfirmation({
        hasEditedMessage: true,
        hasResult: true,
        confirmed: false,
      })
    ).toBe(true);
    expect(
      requiresReplaceConfirmation({
        hasEditedMessage: true,
        hasResult: true,
        confirmed: true,
      })
    ).toBe(false);
  });
});
