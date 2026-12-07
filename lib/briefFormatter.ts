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

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'be',
  'can',
  'could',
  'do',
  'for',
  'how',
  'if',
  'in',
  'is',
  'it',
  'of',
  'on',
  'or',
  'please',
  'should',
  'that',
  'the',
  'this',
  'to',
  'what',
  'when',
  'which',
  'who',
  'will',
  'with',
  'would',
  'you',
  'your',
]);

export const MAX_CLARIFICATION_QUESTIONS = 5;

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

function normalizeQuestionKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeContentWords(text: string): Set<string> {
  const tokens = new Set<string>();
  for (const word of normalizeQuestionKey(text).split(' ')) {
    if ((word.length >= 2 || /^\d+$/.test(word)) && !STOP_WORDS.has(word)) {
      tokens.add(word);
    }
  }
  return tokens;
}

function isNearDuplicateQuestion(
  candidate: string,
  existingList: string[]
): boolean {
  const normCandidate = normalizeQuestionKey(candidate);
  if (!normCandidate) return true;

  const candidateTokens = tokenizeContentWords(candidate);

  for (const existing of existingList) {
    const normExisting = normalizeQuestionKey(existing);
    if (normCandidate === normExisting) return true;
    if (
      normCandidate.includes(normExisting) ||
      normExisting.includes(normCandidate)
    ) {
      return true;
    }

    if (candidateTokens.size >= 3) {
      const existingTokens = tokenizeContentWords(existing);
      if (existingTokens.size >= 3) {
        let overlap = 0;
        for (const token of candidateTokens) {
          if (existingTokens.has(token)) overlap += 1;
        }
        const maxSize = Math.max(candidateTokens.size, existingTokens.size);
        if (overlap / maxSize >= 0.85) {
          return true;
        }
      }
    }
  }

  return false;
}

function formatConfirmedSummary(requirements: ValidatedRequirement[]): string {
  const confirmed = requirements
    .filter((r) => r.status === 'confirmed')
    .map((r) => r.text.trim())
    .filter(Boolean);

  if (confirmed.length === 0) {
    return '';
  }

  if (confirmed.length === 1) {
    return ` (${confirmed[0]})`;
  }
  if (confirmed.length === 2) {
    return ` (${confirmed[0]} and ${confirmed[1]})`;
  }
  const extra =
    confirmed.length > 3 ? `, plus ${confirmed.length - 3} more confirmed item${confirmed.length - 3 === 1 ? '' : 's'}` : '';
  return ` (covering ${confirmed[0]}, ${confirmed[1]}, and ${confirmed[2]}${extra})`;
}

export interface ClarificationMessageInput {
  requirements?: ValidatedRequirement[];
  gaps?: ValidatedGap[];
  questions: ClarificationQuestion[];
}

export function buildClientClarificationMessage(
  inputOrQuestions: ClarificationMessageInput | ClarificationQuestion[],
  maybeGaps: ValidatedGap[] = []
): string {
  const requirements = Array.isArray(inputOrQuestions)
    ? []
    : (inputOrQuestions.requirements ?? []);
  const gaps = Array.isArray(inputOrQuestions)
    ? maybeGaps
    : (inputOrQuestions.gaps ?? []);
  const questions = Array.isArray(inputOrQuestions)
    ? inputOrQuestions
    : inputOrQuestions.questions;

  const sortedGaps = [...gaps].sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
  );
  const gapById = new Map(sortedGaps.map((g) => [g.id, g]));

  const dedupedQuestions: string[] = [];
  const coveredGapIds = new Set<string>();

  // 1. Start with priority-ordered AI questions linked to current analysis gaps.
  for (const q of orderQuestionsByPriority(questions, sortedGaps)) {
    const trimmed = q.text.trim();
    if (!trimmed) continue;
    if (q.gapId && gapById.has(q.gapId)) {
      if (coveredGapIds.has(q.gapId)) continue;
      coveredGapIds.add(q.gapId);
    }
    if (!isNearDuplicateQuestion(trimmed, dedupedQuestions)) {
      dedupedQuestions.push(trimmed);
    }
  }

  // 2. Include any Missing or Unclear gaps from the current analysis not yet covered.
  for (const gap of sortedGaps) {
    if (coveredGapIds.has(gap.id)) continue;
    const candidate =
      gap.kind === 'unclear' &&
      gap.phrase &&
      !normalizeQuestionKey(gap.question).includes(
        normalizeQuestionKey(gap.phrase)
      )
        ? `Regarding "${gap.phrase}": ${gap.question}`
        : gap.question.trim();

    if (!isNearDuplicateQuestion(candidate, dedupedQuestions)) {
      dedupedQuestions.push(candidate);
      coveredGapIds.add(gap.id);
    }
  }

  // 3. Include any Unclear requirements from the current analysis not yet covered.
  for (const req of requirements) {
    if (req.status !== 'unclear') continue;
    const anchor = req.quote?.trim() || req.text.trim();
    if (!anchor) continue;
    const candidate = `Could you clarify what you need for "${anchor}"?`;
    if (!isNearDuplicateQuestion(candidate, dedupedQuestions)) {
      dedupedQuestions.push(candidate);
    }
  }

  const confirmedSummary = formatConfirmedSummary(requirements);

  if (dedupedQuestions.length === 0) {
    return `Hi,\n\nThanks for sharing your project request${confirmedSummary}. The stated requirements appear clear so far, with no open questions or missing decisions flagged.\n\nPlease let me know if you have any extra preferences before we finalize the brief.\n\nBest regards,`;
  }

  const shown = dedupedQuestions.slice(0, MAX_CLARIFICATION_QUESTIONS);
  const hasMore = dedupedQuestions.length > MAX_CLARIFICATION_QUESTIONS;
  const numbered = shown.map((q, idx) => `${idx + 1}. ${q}`).join('\n');
  const followUpNote = hasMore
    ? '\n\nA few smaller follow-up questions can be confirmed once these key decisions are settled.'
    : '';

  return `Hi,\n\nThanks for sharing your project request${confirmedSummary}. Before we lock in the final scope and estimate, could you please clarify these key details?\n\n${numbered}${followUpNote}\n\nOnce confirmed, I will share the updated brief and next steps.\n\nBest regards,`;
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
