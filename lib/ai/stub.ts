import type { ModelProvider } from './provider';

export const stubProvider: ModelProvider = {
  name: 'stub',
  async callModel(): Promise<string> {
    return JSON.stringify({
      requirements: [
        {
          id: 'req-1',
          text: 'Create a project brief from the submitted client request',
          status: 'unclear',
          reason: 'Stub provider response for offline testing.',
        },
      ],
      gaps: [
        {
          id: 'gap-1',
          question: 'What is your target budget range and deadline?',
          category: 'Budget or pricing',
          consequence: 'Scope and timeline cannot be estimated reliably.',
          kind: 'missing',
        },
      ],
      brief: 'Stub draft brief generated without calling a live AI provider.',
      checklist: [
        { item: 'Confirm core scope with the client', inferred: true },
      ],
      questions: [
        {
          text: 'What is your target budget range and deadline?',
          gapId: 'gap-1',
        },
      ],
      contradictions: [],
    });
  },
};
