import { finalizeAnalysis } from './analysis';
import type { AiAnalysisOutput, AnalysisResult } from './schema';

export interface ExampleRequestPreset {
  id: string;
  label: string;
  text: string;
}

export const EXAMPLE_REQUESTS: readonly ExampleRequestPreset[] = [
  {
    id: 'salon-booking',
    label: 'Salon Booking Site',
    text: 'Hi! We need a clean, modern website for our salon with an online booking page for salon appointments and a gallery of our services. Customers should be able to pick a stylist and pay online. Need it urgent before next month’s festive season—keep it simple and low cost.',
  },
  {
    id: 'delivery-app',
    label: 'Food App "Like Zomato"',
    text: 'Looking to build an app like Zomato for home-cooked tiffin services in Pune. Needs customer ordering, live rider tracking, vendor dashboard, and automated GST invoices. Want an MVP soon with minimal budget.',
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
      text: 'Online booking page for salon appointments',
      status: 'confirmed',
      quote: 'online booking page for salon appointments',
      reason: 'Explicitly requested by the client in the message.',
    },
    {
      id: 'req-2',
      text: 'Gallery showcasing salon services',
      status: 'confirmed',
      quote: 'gallery of our services',
      reason: 'Client directly asked for a service gallery.',
    },
    {
      id: 'req-3',
      text: 'Stylist selection and online payment during booking',
      status: 'confirmed',
      quote: 'pick a stylist and pay online',
      reason: 'Client explicitly stated both capabilities.',
    },
    {
      id: 'req-4',
      text: 'Clean, modern visual design style',
      status: 'unclear',
      quote: 'clean, modern website',
      reason: 'Subjective aesthetic direction without brand guidelines or references.',
    },
  ],
  gaps: [
    {
      id: 'gap-1',
      question: 'What is your approved budget range for design, development, and payment gateway setup?',
      category: 'Budget or pricing',
      phrase: 'low cost',
      consequence: 'Payment integration and custom booking flows may exceed an unstated budget.',
      kind: 'unclear',
    },
    {
      id: 'gap-2',
      question: 'What exact launch date do you need before the festive season?',
      category: 'Timeline or deadline',
      phrase: 'urgent before next month’s festive season',
      consequence: 'Rushing without a fixed date risks missing your launch window.',
      kind: 'unclear',
    },
    {
      id: 'gap-3',
      question: 'Which payment gateway (e.g., Razorpay, Stripe, UPI) should handle online payments?',
      category: 'Integrations or third-party services',
      consequence: 'Account verification and API setup can delay launch if chosen late.',
      kind: 'missing',
    },
    {
      id: 'gap-4',
      question: 'Should this be mobile-web only, or do staff need a dedicated dashboard/app to manage bookings?',
      category: 'Platform or device',
      consequence: 'Staff calendar management changes the architecture significantly.',
      kind: 'missing',
    },
    {
      id: 'gap-5',
      question: 'Who will provide the salon photos, service pricing, and stylist schedules?',
      category: 'Content and assets',
      consequence: 'Waiting on photos and pricing is a common cause of launch delays.',
      kind: 'missing',
    },
    {
      id: 'gap-6',
      question: 'Do you already have a domain and hosting plan, or should hosting setup be included?',
      category: 'Hosting and maintenance',
      consequence: 'Recurring hosting costs and ownership must be agreed upfront.',
      kind: 'missing',
    },
  ],
  brief:
    'Client wants a salon website featuring a service gallery and an online appointment booking flow with stylist selection and online payment. Visual style, exact festive-season deadline, budget range, payment provider, staff management needs, and content ownership remain open for confirmation.',
  checklist: [
    { item: 'Service gallery page', inferred: false },
    { item: 'Online appointment booking with stylist selection', inferred: false },
    { item: 'Online payment checkout integration', inferred: false },
    { item: 'Admin view or notification flow for new bookings', inferred: true },
    { item: 'Mobile-responsive layout', inferred: true },
  ],
  questions: [
    {
      text: 'What is your target budget range for the project?',
      gapId: 'gap-1',
    },
    {
      text: 'What exact launch date are you targeting before next month’s festive season?',
      gapId: 'gap-2',
    },
    {
      text: 'Which payment provider or UPI gateway would you like to use?',
      gapId: 'gap-3',
    },
    {
      text: 'How will salon staff view, reschedule, or cancel incoming appointments?',
      gapId: 'gap-4',
    },
    {
      text: 'Will you supply the service list, pricing, and salon photos before development starts?',
      gapId: 'gap-5',
    },
  ],
  contradictions: [
    {
      description:
        'Client asks for custom online booking with stylist selection and payments on an urgent timeline while also asking to keep it simple and low cost.',
      phrases: ['pick a stylist and pay online', 'keep it simple and low cost'],
    },
  ],
};

export function getSampleAnalysis(): AnalysisResult {
  return finalizeAnalysis(SAMPLE_REQUEST_TEXT, SAMPLE_AI_OUTPUT, 'sample');
}
