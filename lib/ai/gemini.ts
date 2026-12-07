import { AppError } from '@/lib/errors';
import type { ModelCallOptions } from './provider';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

function buildThinkingConfig(
  model: string
): Record<string, unknown> | undefined {
  if (/gemini-2\.5-flash/i.test(model)) {
    return { thinkingBudget: 0 };
  }
  if (/gemini-3(?:\.\d+)?-flash/i.test(model)) {
    return { thinkingLevel: 'MINIMAL' };
  }
  return undefined;
}

export async function callGemini(
  options: ModelCallOptions,
  apiKey: string,
  model = DEFAULT_GEMINI_MODEL
): Promise<string> {
  const normalizedModel =
    model.trim().replace(/^models\//i, '') || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    normalizedModel
  )}:generateContent`;

  const timeoutMs = options.timeoutMs ?? 24_000;
  const thinkingConfig = buildThinkingConfig(normalizedModel);
  const generationConfig: Record<string, unknown> = {
    temperature: 0.2,
    responseMimeType: 'application/json',
    ...(thinkingConfig ? { thinkingConfig } : {}),
  };

  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: options.systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: options.userPrompt }],
          },
        ],
        generationConfig,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.name === 'AbortError' || err.name === 'TimeoutError')
    ) {
      throw new AppError('TIMEOUT');
    }
    throw new AppError('UNKNOWN');
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');

    if (
      response.status === 503 ||
      response.status === 529 ||
      /overloaded|high demand|service unavailable|currently unavailable|capacity/i.test(
        errorBody
      )
    ) {
      throw new AppError('OVERLOADED');
    }
    if (
      response.status === 401 ||
      response.status === 403 ||
      (response.status === 400 &&
        /api[_\s]?key|API_KEY_INVALID/i.test(errorBody))
    ) {
      throw new AppError('AUTH');
    }
    if (response.status === 429) {
      if (/quota|RESOURCE_EXHAUSTED/i.test(errorBody)) {
        throw new AppError(
          'RATE_LIMIT',
          'AI provider quota was reached. Please wait or load the sample result.'
        );
      }
      throw new AppError('RATE_LIMIT');
    }
    if (response.status === 408 || response.status === 504) {
      throw new AppError('TIMEOUT');
    }
    throw new AppError('UNKNOWN');
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string' || !text.trim()) {
    throw new AppError('BAD_AI_OUTPUT');
  }

  return text;
}
