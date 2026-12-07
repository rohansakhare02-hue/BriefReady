import { AppError } from '@/lib/errors';
import { callGemini, DEFAULT_GEMINI_MODEL } from './gemini';
import { callOpenAI, DEFAULT_OPENAI_MODEL } from './openai';
import { stubProvider } from './stub';

export interface ModelCallOptions {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
  model?: string;
  retryDelayMs?: number;
  disableOverloadedRetry?: boolean;
  onMeta?: (meta: Omit<ModelCallResult, 'text'>) => void;
}

export interface ModelCallResult {
  text: string;
  providerName: string;
  modelUsed: string;
  usedFallbackModel: boolean;
  attempts: number;
}

export interface ModelProvider {
  name: string;
  callModel(options: ModelCallOptions): Promise<string>;
}

const DEFAULT_OVERLOADED_RETRY_DELAY_MS = 450;
const MIN_RETRY_BUDGET_MS = 3_000;

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveDefaultModel(providerName: string): string {
  if (providerName === 'openai') return DEFAULT_OPENAI_MODEL;
  return DEFAULT_GEMINI_MODEL;
}

async function callConfiguredProvider(
  providerName: string,
  options: ModelCallOptions,
  apiKey: string,
  model: string
): Promise<string> {
  if (providerName === 'gemini') {
    return callGemini(options, apiKey, model);
  }

  if (providerName === 'openai') {
    return callOpenAI(options, apiKey, model);
  }

  throw new AppError(
    'AUTH',
    `Unsupported AI_PROVIDER "${providerName}". Expected "gemini" or "openai".`
  );
}

export async function callModelWithMeta(
  options: ModelCallOptions,
  providerOverride?: ModelProvider
): Promise<ModelCallResult> {
  if (providerOverride) {
    const text = await providerOverride.callModel(options);
    return {
      text,
      providerName: providerOverride.name,
      modelUsed: options.model ?? providerOverride.name,
      usedFallbackModel: false,
      attempts: 1,
    };
  }

  const providerName = (process.env.AI_PROVIDER || 'gemini')
    .trim()
    .toLowerCase();

  if (providerName === 'stub') {
    const text = await stubProvider.callModel(options);
    return {
      text,
      providerName: 'stub',
      modelUsed: 'stub',
      usedFallbackModel: false,
      attempts: 1,
    };
  }

  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError('AUTH');
  }

  const primaryModel =
    options.model?.trim() ||
    process.env.AI_MODEL?.trim() ||
    resolveDefaultModel(providerName);
  const fallbackModel = process.env.AI_FALLBACK_MODEL?.trim() || undefined;
  const totalBudgetMs = options.timeoutMs ?? 22_000;
  const startedAt = Date.now();
  const delayMs = options.retryDelayMs ?? DEFAULT_OVERLOADED_RETRY_DELAY_MS;

  const attemptCall = (model: string, timeoutMs: number) =>
    callConfiguredProvider(
      providerName,
      { ...options, timeoutMs },
      apiKey,
      model
    );

  // Attempt 1: Primary model
  try {
    const text = await attemptCall(primaryModel, totalBudgetMs);
    return {
      text,
      providerName,
      modelUsed: primaryModel,
      usedFallbackModel: false,
      attempts: 1,
    };
  } catch (primaryErr) {
    if (
      !(primaryErr instanceof AppError) ||
      primaryErr.code !== 'OVERLOADED' ||
      options.disableOverloadedRetry
    ) {
      throw primaryErr;
    }

    // Attempt 2: Single retry on primary model after a short delay
    let attempts = 1;
    const remainingForRetry =
      totalBudgetMs - (Date.now() - startedAt) - delayMs;
    if (remainingForRetry < MIN_RETRY_BUDGET_MS) {
      throw primaryErr;
    }

    await sleep(delayMs);
    attempts += 1;

    try {
      const text = await attemptCall(primaryModel, remainingForRetry);
      return {
        text,
        providerName,
        modelUsed: primaryModel,
        usedFallbackModel: false,
        attempts,
      };
    } catch (retryErr) {
      if (
        !(retryErr instanceof AppError) ||
        retryErr.code !== 'OVERLOADED'
      ) {
        throw retryErr;
      }

      // Attempt 3: Optional fallback model (at most once) if configured and budget allows
      if (!fallbackModel || fallbackModel === primaryModel) {
        throw retryErr;
      }

      const remainingForFallback =
        totalBudgetMs - (Date.now() - startedAt) - delayMs;
      if (remainingForFallback < MIN_RETRY_BUDGET_MS) {
        throw retryErr;
      }

      await sleep(delayMs);
      attempts += 1;

      try {
        const text = await attemptCall(fallbackModel, remainingForFallback);
        return {
          text,
          providerName,
          modelUsed: fallbackModel,
          usedFallbackModel: true,
          attempts,
        };
      } catch (fallbackErr) {
        if (
          fallbackErr instanceof AppError &&
          (fallbackErr.code === 'AUTH' || fallbackErr.code === 'RATE_LIMIT')
        ) {
          throw fallbackErr;
        }
        throw new AppError('OVERLOADED');
      }
    }
  }
}

export async function callModel(
  options: ModelCallOptions,
  providerOverride?: ModelProvider
): Promise<string> {
  const result = await callModelWithMeta(options, providerOverride);
  options.onMeta?.({
    providerName: result.providerName,
    modelUsed: result.modelUsed,
    usedFallbackModel: result.usedFallbackModel,
    attempts: result.attempts,
  });
  return result.text;
}
