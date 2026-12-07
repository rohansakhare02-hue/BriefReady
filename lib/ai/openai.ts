import { AppError } from '@/lib/errors';
import type { ModelCallOptions } from './provider';

export const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

export async function callOpenAI(
  options: ModelCallOptions,
  apiKey: string,
  model = DEFAULT_OPENAI_MODEL
): Promise<string> {
  const endpoint =
    process.env.OPENAI_BASE_URL?.trim() ||
    'https://api.openai.com/v1/chat/completions';
  const timeoutMs = options.timeoutMs ?? 24_000;
  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: options.systemPrompt },
          { role: 'user', content: options.userPrompt },
        ],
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
      /overloaded|model is overloaded|server is busy/i.test(errorBody)
    ) {
      throw new AppError('OVERLOADED');
    }
    if (response.status === 401 || response.status === 403) {
      throw new AppError('AUTH');
    }
    if (response.status === 429) {
      if (/insufficient_quota|quota/i.test(errorBody)) {
        throw new AppError(
          'RATE_LIMIT',
          'AI provider quota was reached. Please check your plan or load the sample result.'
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
    choices?: Array<{
      message?: { content?: string };
    }>;
  };

  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) {
    throw new AppError('BAD_AI_OUTPUT');
  }

  return text;
}
