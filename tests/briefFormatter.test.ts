import { describe, expect, it } from 'vitest';
import {
  buildClientClarificationMessage,
  formatFullBriefWithEvidence,
  orderQuestionsByPriority,
} from '@/lib/briefFormatter';
import type {
  ClarificationQuestion,
  ValidatedGap,
  ValidatedRequirement,
} from '@/lib/schema';

const sampleGaps: ValidatedGap[] = [
  {
    id: 'gap-low',
    question: 'Do you already have a Google Analytics property?',
    category: 'Anything else',
    consequence: 'Minor setup adjustment.',
    kind: 'missing',
    priority: 'Low',
    priorityReason: 'Worth confirming, lower impact.',
    phraseFound: false,
  },
  {
    id: 'gap-high',
    question: 'What is your approved budget range?',
    category: 'Budget or pricing',
    consequence: 'Cost drives scope.',
    kind: 'missing',
    priority: 'High',
    priorityReason: 'Cost decisions drive the whole project.',
    phraseFound: false,
  },
  {
    id: 'gap-med',
    question: 'Who will provide brand photos and copy?',
    category: 'Content and assets',
    consequence: 'Content delays launch.',
    kind: 'missing',
    priority: 'Medium',
    priorityReason: 'Who provides content affects the schedule.',
    phraseFound: false,
  },
];

describe('briefFormatter', () => {
  it('orders clarification questions and client message by deterministic gap priority (High -> Medium -> Low)', () => {
    const questions: ClarificationQuestion[] = [
      { text: 'Do you have Google Analytics?', gapId: 'gap-low' },
      { text: 'Who provides photos and copy?', gapId: 'gap-med' },
      { text: 'What is your approved budget range?', gapId: 'gap-high' },
    ];

    const ordered = orderQuestionsByPriority(questions, sampleGaps);
    expect(ordered.map((q) => q.gapId)).toEqual([
      'gap-high',
      'gap-med',
      'gap-low',
    ]);

    const message = buildClientClarificationMessage(questions, sampleGaps);
    const budgetIndex = message.indexOf('1. What is your approved budget range?');
    const contentIndex = message.indexOf('2. Who provides photos and copy?');
    const analyticsIndex = message.indexOf('3. Do you have Google Analytics?');

    expect(budgetIndex).toBeGreaterThan(-1);
    expect(contentIndex).toBeGreaterThan(budgetIndex);
    expect(analyticsIndex).toBeGreaterThan(contentIndex);
  });

  it('formats full brief with source quotes for confirmed items and omits unsupported sections', () => {
    const requirements: ValidatedRequirement[] = [
      {
        id: 'req-1',
        text: 'Online booking page',
        status: 'confirmed',
        quote: 'online booking page',
        reason: 'Explicitly requested.',
        quoteFound: true,
        start: 10,
        end: 29,
        downgraded: false,
        semanticStatus: 'supported',
      },
    ];

    const output = formatFullBriefWithEvidence({
      brief: 'Build an online booking website for a salon.',
      requirements,
      gaps: [sampleGaps[1]],
      checklist: [{ item: 'Online booking page', inferred: false }],
      questions: [{ text: 'What is your approved budget range?', gapId: 'gap-high' }],
    });

    expect(output).toContain('PROJECT BRIEF (Draft. Requires client review.)');
    expect(output).toContain('Quote found in request: "online booking page"');
    expect(output).toContain('MISSING DECISIONS (NOT MENTIONED IN REQUEST)');
    expect(output).toContain('CLARIFICATION QUESTIONS');
    expect(output).not.toContain('UNCLEAR REQUIREMENTS');
    expect(output).not.toContain('OUT-OF-SCOPE ITEMS');
    expect(output).not.toContain('ACCEPTANCE CRITERIA');
  });
});
