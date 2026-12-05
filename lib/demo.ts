import { finalizeAnalysis, type SemanticVerificationContext } from './analysis';
import type { AiAnalysisOutput, AnalysisResult } from './schema';

export interface ExampleRequestPreset {
  id: string;
  label: string;
  text: string;
}

export const MESSY_DEMO_REQUEST =
  'Hi! We need a clean, modern booking experience for our wellness studio where customers can browse services, pick a therapist, and get reminders. Need it urgently soon before next month, keep it simple and easy to use, and maybe add packages later if possible.';

export const EXAMPLE_REQUESTS: readonly ExampleRequestPreset[] = [
  {
    id: 'store-mobile-app',
    label: '500-Product Store + App',
    text: 'Hi! We need a 500-product store with a custom mobile app, live order tracking, and online UPI checkout, and we need to launch in one week. Keep the storefront clean and modern.',
  },
  {
    id: 'salon-booking',
    label: 'Salon Booking Site',
    text: 'We need a clean, modern website for our salon with an online booking page for salon appointments and a gallery of our services. Customers should be able to pick a stylist and pay online.',
  },
  {
    id: 'portfolio-vague',
    label: 'Vague Portfolio + CRM',
    text: 'We want a fast portfolio website for our architecture firm with lead capture connected to our CRM, plus a private client portal to review blueprints. Keep the design minimal and premium.',
  },
];

export const SAMPLE_REQUEST_TEXT = EXAMPLE_REQUESTS[0].text;

const SAMPLE_AI_OUTPUT: AiAnalysisOutput = {
  requirements: [
    {
      id: 'req-1',
      text: 'E-commerce catalog supporting 500 products with a custom mobile app',
      status: 'confirmed',
      quote: '500-product store with a custom mobile app',
      reason: 'Explicitly requested by the client in the opening message.',
    },
    {
      id: 'req-2',
      text: 'Real-time order tracking for customers',
      status: 'confirmed',
      quote: 'live order tracking',
      reason: 'Client directly asked for live tracking.',
    },
    {
      id: 'req-3',
      text: 'Multi-currency international card and UPI payment gateway',
      status: 'confirmed',
      quote: 'online UPI checkout',
      reason: 'Explicitly stated payment method in the request.',
    },
    {
      id: 'req-4',
      text: 'Automated warehouse ERP inventory sync',
      status: 'confirmed',
      quote: 'automated warehouse ERP synchronization',
      reason:
        'Deliberately unsupported sample quote to demonstrate code validation.',
    },
    {
      id: 'req-5',
      text: 'Clean and modern storefront design',
      status: 'unclear',
      quote: 'storefront clean and modern',
      reason: 'Subjective visual wording without brand references.',
    },
  ],
  gaps: [
    {
      id: 'gap-1',
      question:
        'Is the one-week target for an initial discovery/prototype or the full 500-product store and mobile app?',
      category: 'Timeline or deadline',
      phrase: 'launch in one week',
      consequence:
        'Shipping a full store and custom mobile app in one week is typically unachievable without phased scope.',
      kind: 'unclear',
    },
    {
      id: 'gap-2',
      question:
        'What is your approved budget range across web storefront, mobile app, and integrations?',
      category: 'Budget or pricing',
      consequence:
        'Architecture and platform choices depend directly on available budget.',
      kind: 'missing',
    },
    {
      id: 'gap-3',
      question:
        'Do you need both iOS and Android native apps, or a mobile-responsive web storefront first?',
      category: 'Platform or device',
      consequence:
        'Native apps multiply build, review, and maintenance effort.',
      kind: 'missing',
    },
    {
      id: 'gap-4',
      question:
        'Which payment gateway (e.g., Razorpay, Cashfree, PhonePe) will process UPI checkout?',
      category: 'Integrations or third-party services',
      consequence:
        'Merchant KYC and gateway approval can delay launch if started late.',
      kind: 'missing',
    },
    {
      id: 'gap-5',
      question:
        'Who will supply the 500 product photos, descriptions, SKUs, and pricing CSV?',
      category: 'Content and assets',
      consequence:
        'Incomplete product data often stalls store setup.',
      kind: 'missing',
    },
  ],
  brief:
    'Client wants a 500-product online store paired with a custom mobile app, live order tracking, and UPI checkout, targeting a launch in one week. Budget, target mobile platforms, payment gateway choice, product catalog readiness, and phased timeline expectations remain open.',
  checklist: [
    { item: '500-product online storefront', inferred: false },
    { item: 'Custom mobile app', inferred: false },
    { item: 'Live order tracking view', inferred: false },
    { item: 'Online UPI checkout integration', inferred: false },
    { item: 'Merchant admin dashboard for orders and catalog', inferred: true },
  ],
  questions: [
    {
      text: 'Is the one-week target for a clickable prototype/MVP or the full 500-product store and mobile app?',
      gapId: 'gap-1',
    },
    {
      text: 'What is your target budget range for the store and mobile app?',
      gapId: 'gap-2',
    },
    {
      text: 'Do you require iOS, Android, or a mobile web app for phase one?',
      gapId: 'gap-3',
    },
    {
      text: 'Which UPI payment gateway account is already active or preferred?',
      gapId: 'gap-4',
    },
    {
      text: 'Are all 500 product titles, prices, and photos ready in a spreadsheet?',
      gapId: 'gap-5',
    },
  ],
  contradictions: [
    {
      description:
        'The request asks to launch in one week while also requiring a 500-product store with a custom mobile app.',
      phrases: ['launch in one week', '500-product store with a custom mobile app'],
    },
  ],
};

const SAMPLE_SEMANTIC_CONTEXT: SemanticVerificationContext = {
  status: 'verified',
  byId: new Map([
    [
      'req-1',
      {
        id: 'req-1',
        verdict: 'supported',
        reason: 'The quote explicitly requests a 500-product store and custom mobile app.',
      },
    ],
    [
      'req-2',
      {
        id: 'req-2',
        verdict: 'supported',
        reason: 'The quote explicitly states live order tracking.',
      },
    ],
    [
      'req-3',
      {
        id: 'req-3',
        verdict: 'unsupported',
        reason: 'The quote mentions online UPI checkout only, not multi-currency international cards.',
      },
    ],
  ]),
};

export function getSampleAnalysis(): AnalysisResult {
  return finalizeAnalysis(
    SAMPLE_REQUEST_TEXT,
    SAMPLE_AI_OUTPUT,
    'sample',
    SAMPLE_SEMANTIC_CONTEXT
  );
}
