import { describe, expect, it, vi } from 'vitest';
import {
  buildChangeRequestReply,
  compareScopeDrift,
  finalizeScopeDrift,
} from '@/lib/drift';
import { AppError } from '@/lib/errors';

describe('Phase 6 Scope Drift Radar', () => {
  const approvedCorpus =
    'Approved objective: Build a 500-product store with online UPI checkout and launch in one week.';
  const newMessage =
    'Please also add Razorpay subscription billing and launch in 3 days instead of one week.';

  it('validates quotes against both the approved brief and new message', async () => {
    const callModel = vi.fn().mockResolvedValue(
      JSON.stringify({
        summary: 'One added feature and one changed timeline.',
        items: [
          {
            id: 'd1',
            kind: 'added',
            summary: 'Razorpay subscription billing',
            newMessageQuote: 'Razorpay subscription billing',
            implication: 'Adds recurring billing integration work.',
          },
          {
            id: 'd2',
            kind: 'changed',
            summary: 'Timeline shortened from one week to 3 days',
            approvedQuote: 'launch in one week',
            newMessageQuote: 'launch in 3 days',
            implication: 'Reduces testing and QA buffer.',
          },
          {
            id: 'd3',
            kind: 'changed',
            summary: 'Unverified claimed change',
            approvedQuote: 'nonexistent approved quote',
            newMessageQuote: 'nonexistent new quote',
            implication: 'Should be flagged needsReview.',
          },
        ],
      })
    );

    const result = await compareScopeDrift(
      { approvedCorpus, newMessage },
      { name: 'mock', callModel }
    );

    expect(result.source).toBe('live');
    expect(result.items[0].newQuoteFound).toBe(true);
    expect(result.items[0].needsReview).toBe(false);

    expect(result.items[1].approvedQuoteFound).toBe(true);
    expect(result.items[1].newQuoteFound).toBe(true);
    expect(result.items[1].needsReview).toBe(false);

    expect(result.items[2].approvedQuoteFound).toBe(false);
    expect(result.items[2].newQuoteFound).toBe(false);
    expect(result.items[2].needsReview).toBe(true);
  });

  it('retries once on malformed drift JSON and does not retry provider errors', async () => {
    const retryCall = vi
      .fn()
      .mockResolvedValueOnce('not json')
      .mockResolvedValueOnce(
        JSON.stringify({ summary: 'No changes.', items: [] })
      );

    const okResult = await compareScopeDrift(
      { approvedCorpus, newMessage },
      { name: 'mock', callModel: retryCall }
    );
    expect(retryCall).toHaveBeenCalledTimes(2);
    expect(okResult.items).toEqual([]);

    const authCall = vi.fn().mockRejectedValue(new AppError('AUTH'));
    await expect(
      compareScopeDrift(
        { approvedCorpus, newMessage },
        { name: 'mock', callModel: authCall }
      )
    ).rejects.toMatchObject({ code: 'AUTH' });
    expect(authCall).toHaveBeenCalledTimes(1);
  });

  it('generates a change-request reply excluding rejected changes', () => {
    const finalized = finalizeScopeDrift(
      approvedCorpus,
      newMessage,
      {
        summary: 'Two changes.',
        items: [
          {
            id: 'd1',
            kind: 'added',
            summary: 'Razorpay subscription billing',
            newMessageQuote: 'Razorpay subscription billing',
            implication: 'Adds billing scope.',
          },
          {
            id: 'd2',
            kind: 'removed',
            summary: 'Remove UPI checkout',
            approvedQuote: 'online UPI checkout',
            implication: 'Rejected false positive.',
          },
        ],
      },
      'sample'
    );

    finalized.items[0].userDecision = 'accepted';
    finalized.items[1].userDecision = 'rejected';

    const reply = buildChangeRequestReply(finalized.items, 'Priya');
    expect(reply).toContain('Hi Priya,');
    expect(reply).toContain('Razorpay subscription billing');
    expect(reply).not.toContain('Remove UPI checkout');
  });
});
