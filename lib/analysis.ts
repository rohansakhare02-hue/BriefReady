import { callModel, type ModelProvider } from './ai/provider';
import { AppError } from './errors';
import { normalizeForEvidence, validateEvidence } from './evidence';
import { buildGaps, computeDecisionCounts } from './gaps';
import { ANALYSIS_SYSTEM_PROMPT, buildUserPrompt } from './prompt';
import {
  AiAnalysisOutputSchema,
  type AiAnalysisOutput,
  type AnalysisResult,
  type ContradictionPhraseMatch,
  type TrustCheckCounts,
  type ValidatedContradiction,
  type ValidatedRequirement,
} from './schema';

export const MAX_REQUEST_LENGTH = 8000;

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

function validateContradictions(
  originalText: string,
  rawContradictions: AiAnalysisOutput['contradictions']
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
    }
  }

  return validated;
}

export function finalizeAnalysis(
  originalText: string,
  aiOutput: AiAnalysisOutput,
  source: 'live' | 'sample'
): AnalysisResult {
  let aiConfirmedCount = 0;
  let quotesFoundCount = 0;
  let downgradedCount = 0;

  const requirements: ValidatedRequirement[] = aiOutput.requirements.map(
    (req) => {
      if (req.status === 'confirmed') {
        aiConfirmedCount += 1;
        const match = validateEvidence(originalText, req.quote);
        if (!match.found) {
          downgradedCount += 1;
          return {
            ...req,
            status: 'unclear',
            quoteFound: false,
            downgraded: true,
            note: 'Quote not found in request, needs review.',
          };
        }
        quotesFoundCount += 1;
        return {
          ...req,
          status: 'confirmed',
          quoteFound: true,
          start: match.start,
          end: match.end,
          downgraded: false,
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
      };
    }
  );

  const trustCheck: TrustCheckCounts = {
    aiConfirmedCount,
    quotesFoundCount,
    downgradedCount,
  };

  const gaps = buildGaps(aiOutput.gaps, originalText);
  const contradictions = validateContradictions(
    originalText,
    aiOutput.contradictions
  );
  const counts = computeDecisionCounts(requirements, gaps);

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
    source,
  };
}

export async function analyzeRequest(
  text: string,
  providerOverride?: ModelProvider
): Promise<AnalysisResult> {
  const originalText = validateInputText(text);
  const userPrompt = buildUserPrompt(originalText);

  let lastMalformedError: AppError | null = null;

  // Retry once on malformed AI JSON / schema failure only.
  for (let attempt = 0; attempt < 2; attempt++) {
    const rawResponse = await callModel(
      {
        systemPrompt: ANALYSIS_SYSTEM_PROMPT,
        userPrompt,
        timeoutMs: 24_000,
      },
      providerOverride
    );

    try {
      const validatedOutput = parseAndValidateAiOutput(rawResponse);
      return finalizeAnalysis(originalText, validatedOutput, 'live');
    } catch (err) {
      if (err instanceof AppError && err.code === 'BAD_AI_OUTPUT') {
        lastMalformedError = err;
        continue;
      }
      throw err;
    }
  }

  throw lastMalformedError ?? new AppError('BAD_AI_OUTPUT');
}
