import { describe, expect, it } from 'vitest';
import {
  buildClientClarificationMessage,
  formatFullBriefWithEvidence,
  orderQuestionsByPriority,
} from '@/lib/briefFormatter';
import { getSampleAnalysis } from '@/lib/demo';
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

  it('produces distinct clarification messages grounded in each request’s Confirmed, Unclear, and Missing items', () => {
    const salonMsg = buildClientClarificationMessage({
      requirements: [
        {
          id: 's1',
          text: 'Salon booking website',
          status: 'confirmed',
          quote: 'salon booking website',
          reason: 'Stated.',
          quoteFound: true,
          downgraded: false,
          semanticStatus: 'supported',
        },
        {
          id: 's2',
          text: 'Appointment reminders',
          status: 'confirmed',
          quote: 'appointment reminders',
          reason: 'Stated.',
          quoteFound: true,
          downgraded: false,
          semanticStatus: 'supported',
        },
      ],
      gaps: [
        {
          id: 'sg1',
          question: 'Which payment gateway should handle online payments?',
          category: 'Integrations or third-party services',
          consequence: 'Gateway setup affects checkout.',
          kind: 'missing',
          priority: 'High',
          priorityReason: 'External dependencies add scope and risk.',
          phraseFound: false,
        },
        {
          id: 'sg2',
          question: 'Should appointment reminders go via SMS, email, or WhatsApp?',
          category: 'Core features or scope',
          consequence: 'SMS/WhatsApp add provider fees.',
          kind: 'missing',
          priority: 'High',
          priorityReason: 'Undefined scope is the main source of rework.',
          phraseFound: false,
        },
      ],
      questions: [],
    });

    const ecomMsg = buildClientClarificationMessage({
      requirements: [
        {
          id: 'e1',
          text: 'E-commerce app with 500 products',
          status: 'confirmed',
          quote: '500 products',
          reason: 'Stated.',
          quoteFound: true,
          downgraded: false,
          semanticStatus: 'supported',
        },
        {
          id: 'e2',
          text: 'Inventory management',
          status: 'unclear',
          quote: 'inventory management',
          reason: 'Update rules unspecified.',
          quoteFound: true,
          downgraded: false,
          semanticStatus: 'not_applicable',
        },
      ],
      gaps: [
        {
          id: 'eg1',
          question: 'Which courier APIs should provide live delivery tracking?',
          category: 'Integrations or third-party services',
          consequence: 'Courier APIs require credentials.',
          kind: 'missing',
          priority: 'High',
          priorityReason: 'External dependencies add scope and risk.',
          phraseFound: false,
        },
      ],
      questions: [
        {
          text: 'Which courier APIs should provide live delivery tracking?',
          gapId: 'eg1',
        },
      ],
    });

    expect(salonMsg).toContain('Salon booking website');
    expect(salonMsg).toContain('Which payment gateway should handle online payments?');
    expect(salonMsg).toContain('Should appointment reminders go via SMS, email, or WhatsApp?');
    expect(salonMsg).not.toContain('courier APIs');

    expect(ecomMsg).toContain('E-commerce app with 500 products');
    expect(ecomMsg).toContain('Which courier APIs should provide live delivery tracking?');
    expect(ecomMsg).toContain('inventory management');
    expect(ecomMsg).not.toContain('Salon booking');
    // Deduplicates overlapping eg1 question + gap into a single question entry
    expect(ecomMsg.match(/courier APIs/g)).toHaveLength(1);
  });

  it('caps the message at 5 questions with a follow-up note and shows an honest clear message when empty', () => {
    const sevenGaps: ValidatedGap[] = Array.from({ length: 7 }, (_, i) => ({
      id: `g-${i + 1}`,
      question: `Clarification question number ${i + 1}?`,
      category: 'Core features or scope',
      consequence: 'Scope impact.',
      kind: 'missing',
      priority: 'High',
      priorityReason: 'Undefined scope is the main source of rework.',
      phraseFound: false,
    }));

    const capped = buildClientClarificationMessage({
      requirements: [],
      gaps: sevenGaps,
      questions: sevenGaps.map((g) => ({ text: g.question, gapId: g.id })),
    });

    expect(capped).toContain('5. Clarification question number 5?');
    expect(capped).not.toContain('6. Clarification question number 6?');
    expect(capped).toContain('smaller follow-up questions');

    const clearMsg = buildClientClarificationMessage({
      requirements: [
        {
          id: 'c1',
          text: 'Static 3-page landing site',
          status: 'confirmed',
          quote: '3-page landing site',
          reason: 'Clear.',
          quoteFound: true,
          downgraded: false,
          semanticStatus: 'supported',
        },
      ],
      gaps: [],
      questions: [],
    });

    expect(clearMsg).toContain('Static 3-page landing site');
    expect(clearMsg).toContain('appear clear so far');
    expect(clearMsg).not.toContain('1.');
  });

  it('works cleanly with the sample result fixture', () => {
    const sample = getSampleAnalysis();
    const msg = buildClientClarificationMessage({
      requirements: sample.requirements,
      gaps: sample.gaps,
      questions: sample.questions,
    });

    expect(msg).toContain('1.');
    expect(msg).toContain('5.');
    expect(msg).not.toContain('6.');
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
