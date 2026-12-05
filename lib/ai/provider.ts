import { AppError } from '@/lib/errors';
import { callGemini } from './gemini';
import { callOpenAI } from './openai';
import { stubProvider } from './stub';

export interface ModelCallOptions {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
  model?: string;
}

export interface ModelProvider {
  name: string;
  callModel(options: ModelCallOptions): Promise<string>;
}

async function callConfiguredProvider(
  providerName: string,
  options: ModelCallOptions,
  apiKey: string,
  model?: string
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

export async function callModel(
  options: ModelCallOptions,
  providerOverride?: ModelProvider
): Promise<string> {
  if (providerOverride) {
    return providerOverride.callModel(options);
  }

  const providerName = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();

  if (providerName === 'stub') {
    return stubProvider.callModel(options);
  }

  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError('AUTH');
  }

  const primaryModel = options.model ?? (process.env.AI_MODEL?.trim() || undefined);
  const fallbackModel = process.env.AI_FALLBACK_MODEL?.trim() || undefined;

  try {
    return await callConfiguredProvider(
      providerName,
      options,
      apiKey,
      primaryModel
    );
  } catch (err) {
    if (
      err instanceof AppError &&
      err.code === 'OVERLOADED' &&
      fallbackModel &&
      fallbackModel !== primaryModel
    ) {
      try {
        return await callConfiguredProvider(
          providerName,
          options,
          apiKey,
          fallbackModel
        );
      } catch {
        throw new AppError('OVERLOADED');
      }
    }
    throw err;
  }
}
