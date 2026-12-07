import {
  callModel,
  type ModelCallOptions,
  type ModelCallResult,
  type ModelProvider,
} from './ai/provider';
import { AppError } from './errors';
import { normalizeForEvidence, validateEvidence } from './evidence';
import { buildGaps, computeDecisionCounts } from './gaps';
import {
  ANALYSIS_SYSTEM_PROMPT,
  buildSemanticVerificationPrompt,
  buildUserPrompt,
  SEMANTIC_VERIFICATION_SYSTEM_PROMPT,
} from './prompt';
import {
  AiAnalysisOutputSchema,
  SemanticVerificationOutputSchema,
  type AiAnalysisOutput,
  type AnalysisModelMeta,
  type AnalysisResult,
  type ContradictionPhraseMatch,
  type SemanticCheckItem,
  type SemanticLayerStatus,
  type TrustCheckCounts,
  type ValidatedContradiction,
  type ValidatedRequirement,
  type ValidatorLogEntry,
} from './schema';

export const MAX_REQUEST_LENGTH = 8000;
export const TOTAL_ANALYSIS_BUDGET_MS = 22_000;
const MIN_MALFORMED_RETRY_BUDGET_MS = 6_000;
const MIN_SEMANTIC_BUDGET_MS = 4_000;

async function invokeProvider(
  options: Omit<ModelCallOptions, 'onMeta'>,
  providerOverride?: ModelProvider
): Promise<ModelCallResult> {
  let capturedMeta: Omit<ModelCallResult, 'text'> | undefined;
  const text = await callModel(
    {
      ...options,
      onMeta: (m) => {
        capturedMeta = m;
      },
    },
    providerOverride
  );
  const resolved = capturedMeta as Omit<ModelCallResult, 'text'> | undefined;
  return {
    text,
    providerName:
      resolved?.providerName ?? providerOverride?.name ?? 'configured',
    modelUsed: resolved?.modelUsed ?? options.model ?? 'configured',
    usedFallbackModel: resolved?.usedFallbackModel ?? false,
    attempts: resolved?.attempts ?? 1,
  };
}

export interface SemanticVerificationContext {
  status: SemanticLayerStatus;
  byId: Map<string, SemanticCheckItem>;
  unavailableReason?: string;
}

export function validateInputText(text: string): string {
  if (typeof text !== 'string' || !text.trim()) {
    throw new AppError('EMPTY_INPUT');
  }
  if (text.length > MAX_REQUEST_LENGTH) {
    throw new AppError('TOO_LONG');
  }
  return text;
}

export function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

export function parseAndValidateAiOutput(raw: string): AiAnalysisOutput {
  const cleaned = stripCodeFences(raw);
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw new AppError('BAD_AI_OUTPUT');
  }

  const result = AiAnalysisOutputSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new AppError('BAD_AI_OUTPUT');
  }

  return result.data;
}

export function parseSemanticVerificationOutput(
  raw: string
): SemanticCheckItem[] {
  const cleaned = stripCodeFences(raw);
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw new AppError('BAD_AI_OUTPUT');
  }

  const parsed = SemanticVerificationOutputSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new AppError('BAD_AI_OUTPUT');
  }

  return parsed.data.results;
}

function validateContradictions(
  originalText: string,
  rawContradictions: AiAnalysisOutput['contradictions'],
  validatorLog: ValidatorLogEntry[]
): ValidatedContradiction[] {
  const validated: ValidatedContradiction[] = [];

  for (const item of rawContradictions ?? []) {
    const matches: ContradictionPhraseMatch[] = item.phrases.map((phrase) => {
      const match = validateEvidence(originalText, phrase);
      return {
        phrase,
        found: match.found,
        start: match.start,
        end: match.end,
      };
    });

    // Deterministic guard: keep only if at least two distinct located phrases exist.
    const distinctLocated = new Set<string>();
    for (const m of matches) {
      if (m.found && typeof m.start === 'number' && typeof m.end === 'number') {
        const key = `${normalizeForEvidence(m.phrase)}@${m.start}:${m.end}`;
        distinctLocated.add(key);
      }
    }

    if (distinctLocated.size >= 2) {
      validated.push({
        description: item.description,
        phrases: item.phrases,
        matches,
      });
      validatorLog.push({
        outcome: 'matched',
        rule: 'Conflict phrase check',
        target: 'Possible conflict',
        detail: `Located ${distinctLocated.size} distinct phrases in the request; conflict retained for review.`,
      });
    } else {
      validatorLog.push({
        outcome: 'caught',
        rule: 'Conflict dropped',
        target: 'Possible conflict',
        detail: `Located ${distinctLocated.size} of 2 required distinct phrases; dropped ungrounded conflict.`,
      });
    }
  }

  return validated;
}

async function runSemanticVerification(
  originalText: string,
  quoteFoundItems: Array<{ id: string; claim: string; quote: string }>,
  remainingBudgetMs: number,
  providerOverride?: ModelProvider
): Promise<
  SemanticVerificationContext & {
    semanticModelUsed?: string;
    semanticUsedFallbackModel?: boolean;
  }
> {
  if (quoteFoundItems.length === 0) {
    return {
      status: 'skipped',
      byId: new Map(),
    };
  }

  if (remainingBudgetMs < MIN_SEMANTIC_BUDGET_MS) {
    return {
      status: 'unavailable',
      byId: new Map(),
      unavailableReason:
        'Skipped second verification check to stay within the 22-second total analysis limit.',
    };
  }

  try {
    const callRes = await invokeProvider(
      {
        systemPrompt: SEMANTIC_VERIFICATION_SYSTEM_PROMPT,
        userPrompt: buildSemanticVerificationPrompt(
          originalText,
          quoteFoundItems
        ),
        timeoutMs: Math.min(8_000, remainingBudgetMs),
        disableOverloadedRetry: true,
      },
      providerOverride
    );

    const results = parseSemanticVerificationOutput(callRes.text);
    const byId = new Map<string, SemanticCheckItem>();
    for (const entry of results) {
      byId.set(entry.id, entry);
    }

    return {
      status: 'verified',
      byId,
      semanticModelUsed: callRes.modelUsed,
      semanticUsedFallbackModel: callRes.usedFallbackModel,
    };
  } catch (err) {
    const reason =
      err instanceof AppError
        ? err.message
        : 'Second verification check could not be completed.';
    return {
      status: 'unavailable',
      byId: new Map(),
      unavailableReason: reason,
    };
  }
}

export function finalizeAnalysis(
  originalText: string,
  aiOutput: AiAnalysisOutput,
  source: 'live' | 'sample',
  semanticContext?: SemanticVerificationContext,
  meta?: AnalysisModelMeta
): AnalysisResult {
  let aiConfirmedCount = 0;
  let quotesFoundCount = 0;
  let meaningSupportedCount = 0;
  let quoteDowngradedCount = 0;
  let semanticDowngradedCount = 0;
  const validatorLog: ValidatorLogEntry[] = [];

  const resolvedSemantic: SemanticVerificationContext = semanticContext ?? {
    status: 'skipped',
    byId: new Map(),
  };

  const requirements: ValidatedRequirement[] = aiOutput.requirements.map(
    (req) => {
      if (req.status === 'confirmed') {
        aiConfirmedCount += 1;
        const match = validateEvidence(originalText, req.quote);

        // Layer 1: Deterministic quote check always takes precedence.
        if (!match.found) {
          quoteDowngradedCount += 1;
          validatorLog.push({
            outcome: 'caught',
            rule: 'Quote downgrade',
            target: req.text,
            detail: req.quote
              ? `Quote "${req.quote}" was not found in the request; moved Confirmed to Unclear.`
              : 'No quote was provided for a Confirmed item; moved to Unclear.',
          });
          return {
            ...req,
            status: 'unclear',
            quoteFound: false,
            downgraded: true,
            downgradeReason: 'quote_not_found',
            semanticStatus: 'not_applicable',
            note: 'Quote not found in request, needs review.',
          };
        }

        quotesFoundCount += 1;
        validatorLog.push({
          outcome: 'matched',
          rule: 'Quote check',
          target: req.text,
          detail: `Quote found in request at characters ${match.start}-${match.end}.`,
        });

        // Layer 2: Semantic verification check for quote-found items.
        if (resolvedSemantic.status === 'verified') {
          const check = resolvedSemantic.byId.get(req.id);
          if (!check) {
            semanticDowngradedCount += 1;
            validatorLog.push({
              outcome: 'caught',
              rule: 'Semantic check downgrade',
              target: req.text,
              detail:
                'Second verification did not return a verdict for this claim; moved Confirmed to Unclear.',
            });
            return {
              ...req,
              status: 'unclear',
              quoteFound: true,
              start: match.start,
              end: match.end,
              downgraded: true,
              downgradeReason: 'meaning_unsupported',
              semanticStatus: 'unverified',
              note: 'Quote found in request, but semantic verification did not confirm this claim; moved to Unclear.',
            };
          }

          if (check.verdict !== 'supported') {
            semanticDowngradedCount += 1;
            validatorLog.push({
              outcome: 'caught',
              rule: 'Semantic check downgrade',
              target: req.text,
              detail: `${check.verdict === 'ambiguous' ? 'Ambiguous' : 'Unsupported'} claim: ${check.reason}`,
            });
            return {
              ...req,
              status: 'unclear',
              quoteFound: true,
              start: match.start,
              end: match.end,
              downgraded: true,
              downgradeReason: 'meaning_unsupported',
              semanticStatus: check.verdict,
              semanticReason: check.reason,
              note: `Quote found in request, but second check judged the claim ${check.verdict}: ${check.reason}`,
            };
          }

          meaningSupportedCount += 1;
          validatorLog.push({
            outcome: 'matched',
            rule: 'Semantic check',
            target: req.text,
            detail: `Meaning supported: ${check.reason}`,
          });
          return {
            ...req,
            status: 'confirmed',
            quoteFound: true,
            start: match.start,
            end: match.end,
            downgraded: false,
            semanticStatus: 'supported',
            semanticReason: check.reason,
          };
        }

        // Layer 2 unavailable or skipped: keep deterministic quote match, never mark semantically verified.
        return {
          ...req,
          status: 'confirmed',
          quoteFound: true,
          start: match.start,
          end: match.end,
          downgraded: false,
          semanticStatus:
            resolvedSemantic.status === 'unavailable'
              ? 'unavailable'
              : 'not_applicable',
        };
      }

      const unclearMatch = req.quote
        ? validateEvidence(originalText, req.quote)
        : { found: false };

      return {
        ...req,
        status: 'unclear',
        quoteFound: unclearMatch.found,
        start: unclearMatch.start,
        end: unclearMatch.end,
        downgraded: false,
        semanticStatus: 'not_applicable',
      };
    }
  );

  if (resolvedSemantic.status === 'unavailable' && quotesFoundCount > 0) {
    validatorLog.push({
      outcome: 'caught',
      rule: 'Semantic check unavailable',
      target: 'Second verification layer',
      detail:
        resolvedSemantic.unavailableReason ??
        'Second verification layer failed; quote-matched items were not semantically verified.',
    });
  }

  const trustCheck: TrustCheckCounts = {
    aiConfirmedCount,
    quotesFoundCount,
    meaningSupportedCount,
    downgradedCount: quoteDowngradedCount + semanticDowngradedCount,
    quoteDowngradedCount,
    semanticDowngradedCount,
    semanticLayerStatus: resolvedSemantic.status,
    semanticUnavailableReason: resolvedSemantic.unavailableReason,
  };

  const gaps = buildGaps(aiOutput.gaps, originalText);

  for (let i = 0; i < aiOutput.gaps.length; i++) {
    const rawGap = aiOutput.gaps[i];
    if (rawGap.kind === 'missing' && rawGap.phrase && rawGap.phrase.trim()) {
      validatorLog.push({
        outcome: 'caught',
        rule: 'Missing-gap phrase stripped',
        target: rawGap.category,
        detail: `Removed phrase "${rawGap.phrase}" from Missing gap because missing items have no source quote.`,
      });
    } else if (rawGap.kind === 'unclear' && rawGap.phrase && rawGap.phrase.trim()) {
      const validatedGap = gaps.find((g) => g.id === rawGap.id);
      if (validatedGap?.phraseFound) {
        validatorLog.push({
          outcome: 'matched',
          rule: 'Unclear phrase check',
          target: rawGap.category,
          detail: `Vague phrase "${rawGap.phrase}" located at characters ${validatedGap.start}-${validatedGap.end}.`,
        });
      } else {
        validatorLog.push({
          outcome: 'caught',
          rule: 'Unclear phrase not found',
          target: rawGap.category,
          detail: `Phrase "${rawGap.phrase}" was not found in the request; kept gap without highlight.`,
        });
      }
    }
  }

  const contradictions = validateContradictions(
    originalText,
    aiOutput.contradictions,
    validatorLog
  );
  const counts = computeDecisionCounts(requirements, gaps);

  const caughtCount = validatorLog.filter((e) => e.outcome === 'caught').length;
  const matchedCount = validatorLog.filter((e) => e.outcome === 'matched').length;
  if (caughtCount === 0) {
    validatorLog.push({
      outcome: 'clean',
      rule: 'Validation summary',
      target: 'All checks',
      detail:
        matchedCount > 0
          ? `0 validation issues caught; ${matchedCount} evidence ${matchedCount === 1 ? 'match' : 'matches'} verified in the request.`
          : '0 validation issues caught; 0 Confirmed quotes to verify.',
    });
  }

  return {
    originalText,
    requirements,
    gaps,
    brief: aiOutput.brief,
    checklist: aiOutput.checklist,
    questions: aiOutput.questions,
    contradictions,
    counts,
    trustCheck,
    validatorLog,
    ...(meta ? { meta } : {}),
    source,
  };
}

export async function analyzeRequest(
  text: string,
  providerOverride?: ModelProvider
): Promise<AnalysisResult> {
  const originalText = validateInputText(text);
  const userPrompt = buildUserPrompt(originalText);
  const deadline = Date.now() + TOTAL_ANALYSIS_BUDGET_MS;

  let lastMalformedError: AppError | null = null;
  let validatedOutput: AiAnalysisOutput | null = null;
  let primaryCallMeta: ModelCallResult | null = null;

  // Retry once on malformed AI JSON / schema failure only if budget allows.
  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - Date.now();
    if (attempt > 0 && remaining < MIN_MALFORMED_RETRY_BUDGET_MS) {
      break;
    }

    const callRes = await invokeProvider(
      {
        systemPrompt: ANALYSIS_SYSTEM_PROMPT,
        userPrompt,
        timeoutMs: Math.max(4_000, remaining),
      },
      providerOverride
    );

    try {
      validatedOutput = parseAndValidateAiOutput(callRes.text);
      primaryCallMeta = callRes;
      break;
    } catch (err) {
      if (err instanceof AppError && err.code === 'BAD_AI_OUTPUT') {
        lastMalformedError = err;
        continue;
      }
      throw err;
    }
  }

  if (!validatedOutput || !primaryCallMeta) {
    throw lastMalformedError ?? new AppError('BAD_AI_OUTPUT');
  }

  // Layer 1 pre-check: collect ONLY AI-confirmed items whose quote exists in originalText.
  const quoteFoundItems: Array<{ id: string; claim: string; quote: string }> =
    [];
  for (const req of validatedOutput.requirements) {
    if (req.status === 'confirmed') {
      const match = validateEvidence(originalText, req.quote);
      if (
        match.found &&
        typeof match.start === 'number' &&
        typeof match.end === 'number'
      ) {
        quoteFoundItems.push({
          id: req.id,
          claim: req.text,
          quote: originalText.slice(match.start, match.end),
        });
      }
    }
  }

  const semanticContext = await runSemanticVerification(
    originalText,
    quoteFoundItems,
    deadline - Date.now(),
    providerOverride
  );

  const meta: AnalysisModelMeta = {
    provider: primaryCallMeta.providerName,
    modelUsed: primaryCallMeta.modelUsed,
    usedFallbackModel: primaryCallMeta.usedFallbackModel,
    ...(semanticContext.semanticModelUsed
      ? {
          semanticModelUsed: semanticContext.semanticModelUsed,
          semanticUsedFallbackModel: semanticContext.semanticUsedFallbackModel,
        }
      : {}),
  };

  return finalizeAnalysis(
    originalText,
    validatedOutput,
    'live',
    semanticContext,
    meta
  );
}
