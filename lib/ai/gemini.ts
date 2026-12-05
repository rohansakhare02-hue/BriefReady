import { AppError } from '@/lib/errors';
import type { ModelCallOptions } from './provider';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export async function callGemini(
  options: ModelCallOptions,
  apiKey: string,
  model = DEFAULT_GEMINI_MODEL
): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const timeoutMs = options.timeoutMs ?? 24_000;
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
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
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
    if (response.status === 401 || response.status === 403) {
      throw new AppError('AUTH');
    }
    if (response.status === 429) {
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
