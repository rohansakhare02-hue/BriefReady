import { MAX_REQUEST_LENGTH } from './analysis';
import { ERROR_MESSAGES, type ErrorDetails } from './errors';
import type { AnalysisResult } from './schema';

export const CLIENT_TIMEOUT_MS = 25_000;

export const LOADING_STAGES = [
  'Reading the client request',
  'Extracting requirements',
  'Checking missing decisions',
  'Preparing your verified brief',
] as const;

export interface MessageSyncResolution {
  requiresConfirmation: boolean;
  nextMessage: string;
  nextIsEdited: boolean;
}

export function resolveMessageSync(input: {
  isEdited: boolean;
  confirmed: boolean;
  currentMessage: string;
  generatedMessage: string;
}): MessageSyncResolution {
  if (input.isEdited && !input.confirmed) {
    return {
      requiresConfirmation: true,
      nextMessage: input.currentMessage,
      nextIsEdited: true,
    };
  }
  return {
    requiresConfirmation: false,
    nextMessage: input.generatedMessage,
    nextIsEdited: false,
  };
}

export function requiresReplaceConfirmation(input: {
  hasEditedMessage: boolean;
  hasResult: boolean;
  confirmed: boolean;
}): boolean {
  return input.hasEditedMessage && input.hasResult && !input.confirmed;
}

export interface RunAnalyzeClientCallbacks {
  inFlightRef: { current: boolean };
  abortControllerRef: { current: AbortController | null };
  onStart: () => void;
  onSuccess: (result: AnalysisResult) => void;
  onError: (error: ErrorDetails) => void;
  onFinally: () => void;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export async function runAnalyzeRequestClient(
  textToAnalyze: string,
  callbacks: RunAnalyzeClientCallbacks
): Promise<void> {
  if (callbacks.inFlightRef.current) {
    return;
  }

  if (!textToAnalyze.trim()) {
    callbacks.onError({ code: 'EMPTY_INPUT', ...ERROR_MESSAGES.EMPTY_INPUT });
    return;
  }

  if (textToAnalyze.length > MAX_REQUEST_LENGTH) {
    callbacks.onError({ code: 'TOO_LONG', ...ERROR_MESSAGES.TOO_LONG });
    return;
  }

  callbacks.inFlightRef.current = true;
  callbacks.onStart();

  const controller = new AbortController();
  callbacks.abortControllerRef.current = controller;

  let timedOut = false;
  const timeoutMs = callbacks.timeoutMs ?? CLIENT_TIMEOUT_MS;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const doFetch = callbacks.fetchImpl ?? fetch;

  try {
    const response = await doFetch('/api/analyze', {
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
      callbacks.onError(
        payload?.error ?? { code: 'UNKNOWN', ...ERROR_MESSAGES.UNKNOWN }
      );
      return;
    }

    callbacks.onSuccess(payload.result);
  } catch (err) {
    if (timedOut) {
      callbacks.onError({ code: 'TIMEOUT', ...ERROR_MESSAGES.TIMEOUT });
    } else if (err instanceof Error && err.name === 'AbortError') {
      // Aborted due to component unmount or manual cancellation; avoid stale error.
      return;
    } else {
      callbacks.onError({ code: 'UNKNOWN', ...ERROR_MESSAGES.UNKNOWN });
    }
  } finally {
    clearTimeout(timeoutId);
    if (callbacks.abortControllerRef.current === controller) {
      callbacks.abortControllerRef.current = null;
    }
    callbacks.inFlightRef.current = false;
    callbacks.onFinally();
  }
}
