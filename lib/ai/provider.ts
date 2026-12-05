import { AppError } from '@/lib/errors';
import { callGemini } from './gemini';
import { callOpenAI } from './openai';
import { stubProvider } from './stub';

export interface ModelCallOptions {
  systemPrompt: string;
  userPrompt: string;
  timeoutMs?: number;
}

export interface ModelProvider {
  name: string;
  callModel(options: ModelCallOptions): Promise<string>;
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

  const model = process.env.AI_MODEL?.trim() || undefined;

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
