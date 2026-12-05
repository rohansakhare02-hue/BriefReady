import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/errors';

const mockCallModel = vi.fn();

vi.mock('@/lib/ai/provider', () => ({
  callModel: (...args: unknown[]) => mockCallModel(...args),
}));

import { POST } from '@/app/api/analyze/route';

function makeRequest(body: unknown) {
  return new Request('http://localhost/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/analyze', () => {
  beforeEach(() => {
    mockCallModel.mockReset();
  });

  it('returns EMPTY_INPUT (400) for empty or whitespace-only text', async () => {
    const res = await POST(makeRequest({ text: '   \n  ' }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error.code).toBe('EMPTY_INPUT');
    expect(mockCallModel).not.toHaveBeenCalled();
  });

  it('returns TOO_LONG (400) when input exceeds 8,000 characters', async () => {
    const res = await POST(makeRequest({ text: 'a'.repeat(8001) }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error.code).toBe('TOO_LONG');
    expect(mockCallModel).not.toHaveBeenCalled();
  });

  it('maps AUTH error to 503 with sample fallback option', async () => {
    mockCallModel.mockRejectedValue(new AppError('AUTH'));

    const res = await POST(makeRequest({ text: 'Build a clinic website.' }));
    const data = await res.json();

    expect(res.status).toBe(503);
    expect(data.error.code).toBe('AUTH');
    expect(data.error.offerSample).toBe(true);
  });

  it('maps OVERLOADED error to 503 with busy message and retry enabled', async () => {
    mockCallModel.mockRejectedValue(new AppError('OVERLOADED'));

    const res = await POST(makeRequest({ text: 'Build a clinic website.' }));
    const data = await res.json();

    expect(res.status).toBe(503);
    expect(data.error.code).toBe('OVERLOADED');
    expect(data.error.message).toBe(
      'The AI service is busy. Please retry in a moment.'
    );
    expect(data.error.canRetry).toBe(true);
  });

  it('maps TIMEOUT error to 504 with retry enabled', async () => {
    mockCallModel.mockRejectedValue(new AppError('TIMEOUT'));

    const res = await POST(makeRequest({ text: 'Build a clinic website.' }));
    const data = await res.json();

    expect(res.status).toBe(504);
    expect(data.error.code).toBe('TIMEOUT');
    expect(data.error.canRetry).toBe(true);
  });

  it('retries malformed AI output once and returns BAD_AI_OUTPUT (502) on second failure', async () => {
    mockCallModel.mockResolvedValue('not-json-at-all');

    const res = await POST(makeRequest({ text: 'Build a clinic website.' }));
    const data = await res.json();

    expect(res.status).toBe(502);
    expect(data.error.code).toBe('BAD_AI_OUTPUT');
    expect(mockCallModel).toHaveBeenCalledTimes(2);
  });

  it('returns 200 and two-layer validated result on valid AI output', async () => {
    mockCallModel
      .mockResolvedValueOnce(
        JSON.stringify({
          requirements: [
            {
              id: 'req-1',
              text: 'Clinic website',
              status: 'confirmed',
              quote: 'clinic website',
              reason: 'Explicitly requested.',
            },
          ],
          gaps: [
            {
              id: 'gap-1',
              question: 'What is your budget?',
              category: 'Budget or pricing',
              consequence: 'Cannot size scope.',
              kind: 'missing',
            },
          ],
          brief: 'Draft clinic website brief.',
          checklist: [{ item: 'Clinic website pages', inferred: false }],
          questions: [{ text: 'What is your budget?', gapId: 'gap-1' }],
        })
      )
      .mockResolvedValueOnce(
        JSON.stringify({
          results: [
            {
              id: 'req-1',
              verdict: 'supported',
              reason: 'Explicitly states clinic website.',
            },
          ],
        })
      );

    const res = await POST(makeRequest({ text: 'Build a clinic website.' }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.result.source).toBe('live');
    expect(data.result.counts).toEqual({ confirmed: 1, total: 2 });
    expect(data.result.trustCheck).toMatchObject({
      aiConfirmedCount: 1,
      quotesFoundCount: 1,
      meaningSupportedCount: 1,
      downgradedCount: 0,
      semanticLayerStatus: 'verified',
    });
  });
});
