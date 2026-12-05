import { describe, expect, it, vi } from 'vitest';
import { analyzeRequest } from '@/lib/analysis';
import { getSampleAnalysis } from '@/lib/demo';
import { AppError } from '@/lib/errors';
import type { ModelProvider } from '@/lib/ai/provider';

function makePayload(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    requirements: [
      {
        id: 'req-1',
        text: 'Online appointment booking',
        status: 'confirmed',
        quote: 'online appointment booking',
        reason: 'Client explicitly asked for booking.',
      },
      {
        id: 'req-2',
        text: 'AI chatbot support',
        status: 'confirmed',
        quote: '24/7 AI chatbot integration',
        reason: 'Fabricated quote test.',
      },
    ],
    gaps: [
      {
        id: 'gap-1',
        question: 'What is your budget?',
        category: 'Budget or pricing',
        phrase: 'hallucinated phrase',
        consequence: 'Budget drives scope.',
        kind: 'missing',
      },
    ],
    brief: 'Draft project brief.',
    checklist: [{ item: 'Booking page', inferred: false }],
    questions: [{ text: 'What is your budget?', gapId: 'gap-1' }],
    contradictions: [],
    ...overrides,
  });
}

describe('analyzeRequest pipeline', () => {
  it('downgrades fabricated confirmed quotes to unclear and strips phrases from missing gaps', async () => {
    const provider: ModelProvider = {
      name: 'mock',
      callModel: vi.fn().mockResolvedValue(makePayload()),
    };

    const result = await analyzeRequest(
      'We need online appointment booking for our clinic.',
      provider
    );

    expect(result.source).toBe('live');
    expect(result.requirements[0].status).toBe('confirmed');
    expect(result.requirements[0].quoteFound).toBe(true);
    expect(result.requirements[0].downgraded).toBe(false);

    expect(result.requirements[1].status).toBe('unclear');
    expect(result.requirements[1].quoteFound).toBe(false);
    expect(result.requirements[1].downgraded).toBe(true);
    expect(result.requirements[1].note).toBe(
      'Quote not found in request, needs review.'
    );

    expect(result.gaps[0].kind).toBe('missing');
    expect(result.gaps[0].phrase).toBeUndefined();
    expect(result.gaps[0].phraseFound).toBe(false);
    expect(result.counts).toEqual({ confirmed: 1, total: 3 });
  });

  it('retries once when the model returns malformed JSON and succeeds on retry', async () => {
    const callModel = vi
      .fn()
      .mockResolvedValueOnce('{ invalid json')
      .mockResolvedValueOnce(`\`\`\`json\n${makePayload()}\n\`\`\``);

    const result = await analyzeRequest(
      'We need online appointment booking for our clinic.',
      { name: 'mock', callModel }
    );

    expect(callModel).toHaveBeenCalledTimes(2);
    expect(result.requirements[0].status).toBe('confirmed');
  });

  it('throws BAD_AI_OUTPUT if the retry also returns malformed output', async () => {
    const callModel = vi.fn().mockResolvedValue('still not json');

    await expect(
      analyzeRequest('We need online appointment booking.', {
        name: 'mock',
        callModel,
      })
    ).rejects.toMatchObject({ code: 'BAD_AI_OUTPUT' });

    expect(callModel).toHaveBeenCalledTimes(2);
  });

  it('does not retry AUTH or RATE_LIMIT provider errors', async () => {
    const authCall = vi.fn().mockRejectedValue(new AppError('AUTH'));
    await expect(
      analyzeRequest('Need a website.', { name: 'mock', callModel: authCall })
    ).rejects.toMatchObject({ code: 'AUTH' });
    expect(authCall).toHaveBeenCalledTimes(1);

    const rateCall = vi.fn().mockRejectedValue(new AppError('RATE_LIMIT'));
    await expect(
      analyzeRequest('Need a website.', { name: 'mock', callModel: rateCall })
    ).rejects.toMatchObject({ code: 'RATE_LIMIT' });
    expect(rateCall).toHaveBeenCalledTimes(1);
  });

  it('validates contradiction phrases on conflicting requests and stays empty on normal requests', async () => {
    const conflictSource =
      'Build a tiny 2-day brochure site with a full multi-vendor marketplace.';
    const conflictProvider: ModelProvider = {
      name: 'mock',
      callModel: vi.fn().mockResolvedValue(
        makePayload({
          requirements: [],
          gaps: [],
          contradictions: [
            {
              description:
                'Requests both a tiny 2-day brochure site and a full multi-vendor marketplace.',
              phrases: [
                'tiny 2-day brochure site',
                'full multi-vendor marketplace',
              ],
            },
          ],
        })
      ),
    };

    const conflictResult = await analyzeRequest(
      conflictSource,
      conflictProvider
    );
    expect(conflictResult.contradictions).toHaveLength(1);
    expect(conflictResult.contradictions[0].matches[0].found).toBe(true);
    expect(conflictResult.contradictions[0].matches[1].found).toBe(true);

    const normalResult = await analyzeRequest(
      'We need online appointment booking for our clinic with 5 pages and email alerts.',
      {
        name: 'mock',
        callModel: vi.fn().mockResolvedValue(makePayload({ contradictions: [] })),
      }
    );
    expect(normalResult.contradictions).toEqual([]);
  });

  it('runs the sample fallback fixture through the evidence validator and gap rules', () => {
    const sample = getSampleAnalysis();

    expect(sample.source).toBe('sample');
    expect(sample.counts.confirmed).toBe(3);
    expect(sample.counts.total).toBe(8);
    expect(
      sample.requirements
        .filter((r) => r.status === 'confirmed')
        .every((r) => r.quoteFound && typeof r.start === 'number')
    ).toBe(true);
    expect(sample.gaps[0].priority).toBe('High');
    expect(sample.contradictions).toHaveLength(1);
    expect(sample.contradictions[0].matches.every((m) => m.found)).toBe(true);
  });
});
