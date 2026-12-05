import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { callGemini } from '@/lib/ai/gemini';
import { callOpenAI } from '@/lib/ai/openai';
import { callModel } from '@/lib/ai/provider';

describe('AI provider reliability, OVERLOADED handling, and fallback model', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.AI_PROVIDER = 'gemini';
    process.env.AI_MODEL = 'gemini-2.5-flash';
    process.env.AI_API_KEY = 'test-key-not-real';
    delete process.env.AI_FALLBACK_MODEL;
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('tries AI_FALLBACK_MODEL once on 503 OVERLOADED and succeeds when fallback returns valid response', async () => {
    process.env.AI_FALLBACK_MODEL = 'gemini-2.5-flash-lite';

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: { message: 'The model is overloaded.' } }),
          { status: 503 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              { content: { parts: [{ text: '{"ok":true}' }] } },
            ],
          }),
          { status: 200 }
        )
      );
    global.fetch = fetchMock as typeof fetch;

    const result = await callModel({
      systemPrompt: 'sys',
      userPrompt: 'usr',
    });

    expect(result).toBe('{"ok":true}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain('gemini-2.5-flash:');
    expect(String(fetchMock.mock.calls[1][0])).toContain(
      'gemini-2.5-flash-lite:'
    );
  });

  it('returns OVERLOADED when 503 occurs and AI_FALLBACK_MODEL is not set', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('Service Unavailable', { status: 503 })
      );
    global.fetch = fetchMock as typeof fetch;

    await expect(
      callModel({ systemPrompt: 'sys', userPrompt: 'usr' })
    ).rejects.toMatchObject({
      code: 'OVERLOADED',
      message: 'The AI service is busy. Please retry in a moment.',
      canRetry: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns OVERLOADED when both primary and fallback models fail with 503', async () => {
    process.env.AI_FALLBACK_MODEL = 'gemini-2.5-flash-lite';

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Overloaded', { status: 503 }))
      .mockResolvedValueOnce(new Response('Overloaded', { status: 503 }));
    global.fetch = fetchMock as typeof fetch;

    await expect(
      callModel({ systemPrompt: 'sys', userPrompt: 'usr' })
    ).rejects.toMatchObject({
      code: 'OVERLOADED',
      message: 'The AI service is busy. Please retry in a moment.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry 429 RATE_LIMIT, AUTH, or TIMEOUT even when AI_FALLBACK_MODEL is set', async () => {
    process.env.AI_FALLBACK_MODEL = 'gemini-2.5-flash-lite';

    const rateFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('Too Many Requests', { status: 429 }));
    global.fetch = rateFetch as typeof fetch;

    await expect(
      callModel({ systemPrompt: 'sys', userPrompt: 'usr' })
    ).rejects.toMatchObject({ code: 'RATE_LIMIT' });
    expect(rateFetch).toHaveBeenCalledTimes(1);

    const authFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { message: 'API key not valid. API_KEY_INVALID' },
          }),
          { status: 400 }
        )
      );
    global.fetch = authFetch as typeof fetch;

    await expect(
      callModel({ systemPrompt: 'sys', userPrompt: 'usr' })
    ).rejects.toMatchObject({ code: 'AUTH' });
    expect(authFetch).toHaveBeenCalledTimes(1);

    const timeoutFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('Gateway Timeout', { status: 504 }));
    global.fetch = timeoutFetch as typeof fetch;

    await expect(
      callModel({ systemPrompt: 'sys', userPrompt: 'usr' })
    ).rejects.toMatchObject({ code: 'TIMEOUT' });
    expect(timeoutFetch).toHaveBeenCalledTimes(1);
  });

  it('sends official low-latency thinkingConfig for Gemini 2.5 Flash and Gemini 3 Flash', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{}' }] } }],
        }),
        { status: 200 }
      )
    );
    global.fetch = fetchMock as typeof fetch;

    await callGemini(
      { systemPrompt: 'sys', userPrompt: 'usr' },
      'k',
      'models/gemini-2.5-flash'
    );
    const body25 = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      '/models/gemini-2.5-flash:generateContent'
    );
    expect(body25.generationConfig.thinkingConfig).toEqual({
      thinkingBudget: 0,
    });

    await callGemini(
      { systemPrompt: 'sys', userPrompt: 'usr' },
      'k',
      'gemini-3-flash'
    );
    const body3 = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
    expect(body3.generationConfig.thinkingConfig).toEqual({
      thinkingLevel: 'MINIMAL',
    });
  });

  it('maps OpenAI 503 or overloaded error body to OVERLOADED', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: 'Model is overloaded' } }), {
        status: 503,
      })
    );
    global.fetch = fetchMock as typeof fetch;

    await expect(
      callOpenAI({ systemPrompt: 'sys', userPrompt: 'usr' }, 'k', 'gpt-4o-mini')
    ).rejects.toMatchObject({
      code: 'OVERLOADED',
      message: 'The AI service is busy. Please retry in a moment.',
    });
  });
});
