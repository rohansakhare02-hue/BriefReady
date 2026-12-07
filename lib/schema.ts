import { z } from 'zod';

export const RequirementStatusSchema = z.enum(['confirmed', 'unclear']);
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const GapKindSchema = z.enum(['missing', 'unclear']);
export type GapKind = z.infer<typeof GapKindSchema>;

export const GapPrioritySchema = z.enum(['High', 'Medium', 'Low']);
export type GapPriority = z.infer<typeof GapPrioritySchema>;

export const RawRequirementSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  status: RequirementStatusSchema,
  quote: z.preprocess(
    (v) => (v === null ? undefined : v),
    z.string().optional()
  ),
  reason: z.string().min(1),
});
export type RawRequirement = z.infer<typeof RawRequirementSchema>;

export const RawGapSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  category: z.string().min(1),
  phrase: z.preprocess(
    (v) => (v === null ? undefined : v),
    z.string().optional()
  ),
  consequence: z.string().min(1),
  kind: GapKindSchema,
});
export type RawGap = z.infer<typeof RawGapSchema>;

export const ChecklistItemSchema = z.object({
  item: z.string().min(1),
  inferred: z.boolean(),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const ClarificationQuestionSchema = z.object({
  text: z.string().min(1),
  gapId: z.preprocess(
    (v) => (v === null ? undefined : v),
    z.string().optional()
  ),
});
export type ClarificationQuestion = z.infer<typeof ClarificationQuestionSchema>;

export const RawContradictionSchema = z.object({
  description: z.string().min(1),
  phrases: z.array(z.string().min(1)).min(1),
});
export type RawContradiction = z.infer<typeof RawContradictionSchema>;

export const AiAnalysisOutputSchema = z.object({
  requirements: z.array(RawRequirementSchema),
  gaps: z.array(RawGapSchema),
  brief: z.string().min(1),
  checklist: z.array(ChecklistItemSchema),
  questions: z.array(ClarificationQuestionSchema),
  contradictions: z.array(RawContradictionSchema).optional(),
});
export type AiAnalysisOutput = z.infer<typeof AiAnalysisOutputSchema>;

export const SemanticVerdictSchema = z.enum([
  'supported',
  'unsupported',
  'ambiguous',
]);
export type SemanticVerdict = z.infer<typeof SemanticVerdictSchema>;

export const SemanticCheckItemSchema = z.object({
  id: z.string().min(1),
  verdict: SemanticVerdictSchema,
  reason: z.string().min(1),
});
export type SemanticCheckItem = z.infer<typeof SemanticCheckItemSchema>;

export const SemanticVerificationOutputSchema = z.object({
  results: z.array(SemanticCheckItemSchema),
});
export type SemanticVerificationOutput = z.infer<
  typeof SemanticVerificationOutputSchema
>;

export type SemanticItemStatus =
  | 'supported'
  | 'unsupported'
  | 'ambiguous'
  | 'unverified'
  | 'unavailable'
  | 'not_applicable';

export interface ValidatedRequirement extends RawRequirement {
  quoteFound: boolean;
  start?: number;
  end?: number;
  downgraded: boolean;
  downgradeReason?: 'quote_not_found' | 'meaning_unsupported';
  semanticStatus: SemanticItemStatus;
  semanticReason?: string;
  note?: string;
}

export interface ValidatedGap extends RawGap {
  priority: GapPriority;
  priorityReason: string;
  phraseFound: boolean;
  start?: number;
  end?: number;
}

export interface ContradictionPhraseMatch {
  phrase: string;
  found: boolean;
  start?: number;
  end?: number;
}

export interface ValidatedContradiction {
  description: string;
  phrases: string[];
  matches: ContradictionPhraseMatch[];
}

export interface DecisionCounts {
  confirmed: number;
  total: number;
}

export type SemanticLayerStatus = 'verified' | 'skipped' | 'unavailable';

export interface TrustCheckCounts {
  aiConfirmedCount: number;
  quotesFoundCount: number;
  meaningSupportedCount: number;
  downgradedCount: number;
  quoteDowngradedCount: number;
  semanticDowngradedCount: number;
  semanticLayerStatus: SemanticLayerStatus;
  semanticUnavailableReason?: string;
}

export type ValidatorLogOutcome = 'matched' | 'caught' | 'clean';

export interface ValidatorLogEntry {
  outcome: ValidatorLogOutcome;
  rule: string;
  target: string;
  detail: string;
}

export interface AnalysisModelMeta {
  provider: string;
  modelUsed: string;
  usedFallbackModel: boolean;
  semanticModelUsed?: string;
  semanticUsedFallbackModel?: boolean;
}

export interface AnalysisResult {
  originalText: string;
  requirements: ValidatedRequirement[];
  gaps: ValidatedGap[];
  brief: string;
  checklist: ChecklistItem[];
  questions: ClarificationQuestion[];
  contradictions: ValidatedContradiction[];
  counts: DecisionCounts;
  trustCheck: TrustCheckCounts;
  validatorLog: ValidatorLogEntry[];
  meta?: AnalysisModelMeta;
  source: 'live' | 'sample';
}

export const AnalyzeRequestSchema = z.object({
  text: z.string(),
});
