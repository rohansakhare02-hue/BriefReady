import { describe, expect, it } from 'vitest';
import {
  buildGaps,
  computeDecisionCounts,
  deriveDecisionSummary,
  getMissingDecisions,
  resolveGapPriority,
} from '@/lib/gaps';
import type { RawGap, ValidatedRequirement } from '@/lib/schema';

describe('gaps priority rules and decision counts', () => {
  it('maps categories to High, Medium, and Low priorities with reasons', () => {
    expect(resolveGapPriority('Budget or pricing')).toEqual({
      priority: 'High',
      priorityReason: 'Cost decisions drive the whole project.',
    });
    expect(resolveGapPriority('Users and roles')).toEqual({
      priority: 'Medium',
      priorityReason: 'Affects permissions and flows.',
    });
    expect(resolveGapPriority('Legal compliance notes')).toEqual({
      priority: 'Low',
      priorityReason: 'Worth confirming, lower impact.',
    });
  });

  it('sorts gaps High -> Medium -> Low and locates unclear phrases', () => {
    const source = 'We want a simple design with fast delivery.';
    const rawGaps: RawGap[] = [
      {
        id: 'g-low',
        question: 'Any preferred analytics tool?',
        category: 'Anything else',
        consequence: 'Minor tracking setup difference.',
        kind: 'missing',
      },
      {
        id: 'g-med',
        question: 'What visual style do you prefer?',
        category: 'Design and branding',
        phrase: 'simple design',
        consequence: 'Revisions may be needed.',
        kind: 'unclear',
      },
      {
        id: 'g-high',
        question: 'What is the target launch date?',
        category: 'Timeline or deadline',
        phrase: 'fast delivery',
        consequence: 'Unclear deadlines cause missed expectations.',
        kind: 'unclear',
      },
    ];

    const gaps = buildGaps(rawGaps, source);
    expect(gaps.map((g) => g.priority)).toEqual(['High', 'Medium', 'Low']);
    expect(gaps[0].phraseFound).toBe(true);
    expect(source.slice(gaps[0].start!, gaps[0].end!)).toBe('fast delivery');
    expect(gaps[1].phraseFound).toBe(true);
    expect(gaps[2].phraseFound).toBe(false);
  });

  it('strips any phrase from missing gaps and computes decision counts', () => {
    const rawGaps: RawGap[] = [
      {
        id: 'g-1',
        question: 'What is your budget?',
        category: 'Budget or pricing',
        phrase: 'should not remain',
        consequence: 'Cannot estimate scope.',
        kind: 'missing',
      },
      {
        id: 'g-2',
        question: 'What does clean mean?',
        category: 'Design and branding',
        phrase: 'clean',
        consequence: 'Design ambiguity.',
        kind: 'unclear',
      },
    ];

    const gaps = buildGaps(rawGaps, 'Need a clean website.');
    expect(gaps[0].phrase).toBeUndefined();
    expect(gaps[0].phraseFound).toBe(false);

    const requirements: ValidatedRequirement[] = [
      {
        id: 'r-1',
        text: 'Website',
        status: 'confirmed',
        quote: 'website',
        reason: 'Stated',
        quoteFound: true,
        start: 13,
        end: 20,
        downgraded: false,
        semanticStatus: 'supported',
      },
      {
        id: 'r-2',
        text: 'Clean style',
        status: 'unclear',
        reason: 'Vague',
        quoteFound: false,
        downgraded: false,
        semanticStatus: 'not_applicable',
      },
    ];

    expect(computeDecisionCounts(requirements, gaps)).toEqual({
      confirmed: 1,
      total: 3,
    });

    expect(getMissingDecisions(gaps)).toHaveLength(1);
    expect(getMissingDecisions(gaps)[0].id).toBe('g-1');
    expect(deriveDecisionSummary(requirements, gaps)).toEqual({
      confirmed: 1,
      unclear: 1,
      missing: 1,
      total: 3,
    });
  });
});
