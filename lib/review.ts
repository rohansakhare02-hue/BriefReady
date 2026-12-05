import { getMissingDecisions } from './gaps';
import type { AnalysisResult } from './schema';

export type ClientDecisionStatus = 'pending' | 'confirmed' | 'corrected';

export interface ReviewDecisionItem {
  id: string;
  sourceKind: 'requirement' | 'gap';
  aiStatus: 'confirmed' | 'unclear' | 'missing';
  label: string;
  quote?: string;
  clientStatus: ClientDecisionStatus;
  clientNote: string;
}

export interface ApprovedBriefRecord {
  id: string;
  approvedAt: string;
  reviewerName: string;
  overallComment: string;
  briefText: string;
  originalRequest: string;
  decisions: ReviewDecisionItem[];
}

export function createInitialReviewDecisions(
  result: AnalysisResult
): ReviewDecisionItem[] {
  const reqItems: ReviewDecisionItem[] = result.requirements.map((req) => ({
    id: `req-${req.id}`,
    sourceKind: 'requirement',
    aiStatus: req.status,
    label: req.text,
    quote: req.quote,
    clientStatus: 'pending',
    clientNote: '',
  }));

  const missingItems: ReviewDecisionItem[] = getMissingDecisions(
    result.gaps
  ).map((gap) => ({
    id: `gap-${gap.id}`,
    sourceKind: 'gap',
    aiStatus: 'missing',
    label: `${gap.category}: ${gap.question}`,
    clientStatus: 'pending',
    clientNote: '',
  }));

  return [...reqItems, ...missingItems];
}

export function summarizeReviewProgress(decisions: ReviewDecisionItem[]): {
  total: number;
  confirmed: number;
  corrected: number;
  pending: number;
} {
  let confirmed = 0;
  let corrected = 0;
  let pending = 0;

  for (const item of decisions) {
    if (item.clientStatus === 'confirmed') confirmed += 1;
    else if (item.clientStatus === 'corrected') corrected += 1;
    else pending += 1;
  }

  return {
    total: decisions.length,
    confirmed,
    corrected,
    pending,
  };
}

export function submitClientApproval(input: {
  reviewerName: string;
  acknowledged: boolean;
  overallComment: string;
  briefText: string;
  originalRequest: string;
  decisions: ReviewDecisionItem[];
}): ApprovedBriefRecord {
  const trimmedName = input.reviewerName.trim();
  if (!trimmedName) {
    throw new Error('Reviewer name is required before signing off.');
  }
  if (!input.acknowledged) {
    throw new Error(
      'Explicit approval confirmation checkbox must be checked before sign-off.'
    );
  }

  return {
    id: `approved-${Date.now()}`,
    approvedAt: new Date().toISOString(),
    reviewerName: trimmedName,
    overallComment: input.overallComment.trim(),
    briefText: input.briefText.trim(),
    originalRequest: input.originalRequest,
    decisions: input.decisions.map((d) => ({ ...d })),
  };
}

function formatDecisionLabel(status: ClientDecisionStatus): string {
  if (status === 'confirmed') return 'Client-confirmed';
  if (status === 'corrected') return 'Client-corrected';
  return 'Pending client review';
}

export function formatReviewMarkdown(input: {
  briefText: string;
  decisions: ReviewDecisionItem[];
  overallComment: string;
  approvedRecord: ApprovedBriefRecord | null;
}): string {
  const progress = summarizeReviewProgress(input.decisions);
  const lines: string[] = [
    '# BriefReady Project Brief',
    '',
    input.approvedRecord
      ? `**Status:** Approved by ${input.approvedRecord.reviewerName} at ${input.approvedRecord.approvedAt}`
      : '**Status:** Draft — Pending explicit client sign-off',
    `**Decision Summary:** ${progress.confirmed} Client-confirmed | ${progress.corrected} Client-corrected | ${progress.pending} Pending`,
    '',
    '## Draft Project Objective (AI-Proposed, Editable)',
    input.briefText.trim() || 'Requires clarification.',
    '',
    '## Decisions Review',
  ];

  if (input.decisions.length === 0) {
    lines.push('- No decisions listed.');
  } else {
    for (const item of input.decisions) {
      lines.push(
        `- **[${formatDecisionLabel(item.clientStatus)}]** *(AI-proposed: ${item.aiStatus})* ${item.label}`
      );
      if (item.quote) {
        lines.push(`  - Quote found in request: "${item.quote}"`);
      }
      if (item.clientNote.trim()) {
        lines.push(`  - Client note: ${item.clientNote.trim()}`);
      }
    }
  }

  if (input.overallComment.trim()) {
    lines.push('', '## Client Comments / Clarifications', input.overallComment.trim());
  }

  return lines.join('\n');
}

export function formatReviewWhatsAppSummary(input: {
  briefText: string;
  decisions: ReviewDecisionItem[];
  overallComment: string;
  approvedRecord: ApprovedBriefRecord | null;
}): string {
  const progress = summarizeReviewProgress(input.decisions);
  const header = input.approvedRecord
    ? `PROJECT BRIEF SIGN-OFF\nApproved by: ${input.approvedRecord.reviewerName}\nTimestamp: ${input.approvedRecord.approvedAt}`
    : 'PROJECT BRIEF REVIEW (Draft — Pending explicit sign-off)';

  const confirmedLines = input.decisions
    .filter((d) => d.clientStatus === 'confirmed')
    .map((d) => `- [Confirmed] ${d.label}`);

  const correctedLines = input.decisions
    .filter((d) => d.clientStatus === 'corrected')
    .map(
      (d) =>
        `- [Corrected] ${d.label}${d.clientNote.trim() ? ` -> ${d.clientNote.trim()}` : ''}`
    );

  const pendingLines = input.decisions
    .filter((d) => d.clientStatus === 'pending')
    .map((d) => `- [Pending] ${d.label}`);

  const blocks: string[] = [
    header,
    `Summary: ${progress.confirmed} confirmed, ${progress.corrected} corrected, ${progress.pending} pending`,
    `Objective: ${input.briefText.trim() || 'Requires clarification.'}`,
  ];

  if (confirmedLines.length > 0) {
    blocks.push(`Client-Confirmed:\n${confirmedLines.join('\n')}`);
  }
  if (correctedLines.length > 0) {
    blocks.push(`Client-Corrected:\n${correctedLines.join('\n')}`);
  }
  if (pendingLines.length > 0) {
    blocks.push(`Still Pending:\n${pendingLines.join('\n')}`);
  }
  if (input.overallComment.trim()) {
    blocks.push(`Comments: ${input.overallComment.trim()}`);
  }

  return blocks.join('\n\n');
}
