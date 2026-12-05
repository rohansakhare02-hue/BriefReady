import { getMissingDecisions } from './gaps';
import type {
  ChecklistItem,
  ClarificationQuestion,
  GapPriority,
  ValidatedGap,
  ValidatedRequirement,
} from './schema';

const PRIORITY_ORDER: Record<GapPriority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

export function orderQuestionsByPriority(
  questions: ClarificationQuestion[],
  gaps: ValidatedGap[]
): ClarificationQuestion[] {
  const gapPriorityById = new Map<string, GapPriority>();
  for (const gap of gaps) {
    gapPriorityById.set(gap.id, gap.priority);
  }

  return questions
    .map((q, index) => ({
      question: q,
      index,
      rank: q.gapId
        ? PRIORITY_ORDER[gapPriorityById.get(q.gapId) ?? 'Low']
        : 3,
    }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.question);
}

export function buildClientClarificationMessage(
  questions: ClarificationQuestion[],
  gaps: ValidatedGap[] = []
): string {
  const ordered = orderQuestionsByPriority(questions, gaps)
    .map((q) => q.text.trim())
    .filter((text) => text.length > 0);

  if (ordered.length === 0) {
    return 'Hi,\n\nThanks for sharing the project details. Please let me know if there are any additional constraints before we finalize the brief.\n\nBest regards,';
  }

  const numbered = ordered.map((q, idx) => `${idx + 1}. ${q}`).join('\n');

  return `Hi,\n\nThanks for sharing your project request. Before we lock in the scope, timeline, and estimate, could you please clarify these key details (listed in priority order)?\n\n${numbered}\n\nOnce confirmed, I will share the updated brief and next steps.\n\nBest regards,`;
}

export interface FullBriefInput {
  brief: string;
  requirements: ValidatedRequirement[];
  gaps: ValidatedGap[];
  checklist: ChecklistItem[];
  questions: ClarificationQuestion[];
}

export function formatFullBriefWithEvidence({
  brief,
  requirements,
  gaps,
  checklist,
  questions,
}: FullBriefInput): string {
  const sections: string[] = ['PROJECT BRIEF (Draft. Requires client review.)'];

  const trimmedBrief = brief.trim();
  if (trimmedBrief) {
    sections.push(`PROJECT OBJECTIVE\n${trimmedBrief}`);
  }

  const confirmed = requirements.filter((r) => r.status === 'confirmed');
  if (confirmed.length > 0) {
    const lines = confirmed.map((r) =>
      r.quote
        ? `- ${r.text}\n  Quote found in request: "${r.quote}"`
        : `- ${r.text}`
    );
    sections.push(`CONFIRMED REQUIREMENTS\n${lines.join('\n')}`);
  }

  const unclear = requirements.filter((r) => r.status === 'unclear');
  if (unclear.length > 0) {
    const lines = unclear.map((r) => {
      const note = r.downgraded
        ? ' (Quote not found in request, needs review)'
        : '';
      return `- ${r.text}${note}`;
    });
    sections.push(`UNCLEAR REQUIREMENTS (REQUIRES CLARIFICATION)\n${lines.join('\n')}`);
  }

  const missing = getMissingDecisions(gaps);
  if (missing.length > 0) {
    const lines = missing.map(
      (g) => `- [${g.priority}] ${g.category}: ${g.question}`
    );
    sections.push(`MISSING DECISIONS (NOT MENTIONED IN REQUEST)\n${lines.join('\n')}`);
  }

  const activeChecklist = checklist.filter((c) => c.item.trim().length > 0);
  if (activeChecklist.length > 0) {
    const lines = activeChecklist.map(
      (c) => `- ${c.item.trim()}${c.inferred ? ' (Suggested)' : ''}`
    );
    sections.push(`DELIVERABLES CHECKLIST\n${lines.join('\n')}`);
  }

  const orderedQuestions = orderQuestionsByPriority(questions, gaps).filter(
    (q) => q.text.trim().length > 0
  );
  if (orderedQuestions.length > 0) {
    const lines = orderedQuestions.map(
      (q, idx) => `${idx + 1}. ${q.text.trim()}`
    );
    sections.push(`CLARIFICATION QUESTIONS\n${lines.join('\n')}`);
  }

  return sections.join('\n\n');
}
