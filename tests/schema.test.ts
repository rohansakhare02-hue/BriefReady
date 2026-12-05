import { describe, expect, it } from 'vitest';
import { AiAnalysisOutputSchema } from '@/lib/schema';

const validPayload = {
  requirements: [
    {
      id: 'req-1',
      text: 'Build an online booking page for salon appointments',
      status: 'confirmed',
      quote: 'online booking page for salon appointments',
      reason: 'Explicitly requested by the client.',
    },
    {
      id: 'req-2',
      text: 'Simple design style',
      status: 'unclear',
      quote: 'make it clean and modern',
      reason: 'Subjective styling terms without visual references.',
    },
  ],
  gaps: [
    {
      id: 'gap-1',
      question: 'What is your target budget range for this project?',
      category: 'Budget or pricing',
      consequence: 'Scope and feature choices cannot be sized accurately.',
      kind: 'missing',
    },
  ],
  brief: 'Draft project brief for a salon appointment booking website.',
  checklist: [
    { item: 'Booking form for salon appointments', inferred: false },
    { item: 'Mobile-responsive layout', inferred: true },
  ],
  questions: [
    {
      text: 'What is your target budget range for this project?',
      gapId: 'gap-1',
    },
  ],
};

describe('AiAnalysisOutputSchema', () => {
  it('accepts a valid AI analysis payload', () => {
    const parsed = AiAnalysisOutputSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
  });

  it('rejects a payload with missing required fields', () => {
    const incomplete = {
      requirements: validPayload.requirements,
      brief: validPayload.brief,
    };
    const parsed = AiAnalysisOutputSchema.safeParse(incomplete);
    expect(parsed.success).toBe(false);
  });

  it('rejects a requirement with an invalid status value', () => {
    const invalidStatus = {
      ...validPayload,
      requirements: [
        {
          ...validPayload.requirements[0],
          status: 'verified',
        },
      ],
    };
    const parsed = AiAnalysisOutputSchema.safeParse(invalidStatus);
    expect(parsed.success).toBe(false);
  });

  it('rejects non-JSON / non-object input', () => {
    expect(AiAnalysisOutputSchema.safeParse('not json').success).toBe(false);
    expect(AiAnalysisOutputSchema.safeParse(null).success).toBe(false);
  });
});
