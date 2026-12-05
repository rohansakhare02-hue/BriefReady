import { finalizeAnalysis, type SemanticVerificationContext } from './analysis';
import { getMissingDecisions } from './gaps';
import type { AiAnalysisOutput, SemanticCheckItem } from './schema';

export interface BenchmarkCase {
  id: string;
  title: string;
  request: string;
  expectedConfirmed: string[];
  expectedUnclear: string[];
  expectedMissingCategories: string[];
  simulatedAiProposal: AiAnalysisOutput;
  simulatedSemantic: SemanticCheckItem[];
}

export interface BenchmarkCaseMetrics {
  id: string;
  title: string;
  baselineConfirmed: number;
  baselineInventedConfirmed: number;
  briefReadyConfirmed: number;
  briefReadyInventedConfirmed: number;
  validatorCatches: number;
  expectedConfirmedCount: number;
  expectedMissingCount: number;
  missingMatchedCount: number;
  confirmedFalseNegatives: number;
}

export interface BenchmarkSummary {
  totalCases: number;
  baselineConfirmedTotal: number;
  baselineInventedTotal: number;
  briefReadyConfirmedTotal: number;
  briefReadyInventedTotal: number;
  validatorCatchesTotal: number;
  expectedConfirmedTotal: number;
  confirmedFalseNegativesTotal: number;
  expectedMissingTotal: number;
  missingMatchedTotal: number;
  cases: BenchmarkCaseMetrics[];
}

export function evaluateOfflineBenchmark(
  cases: BenchmarkCase[]
): BenchmarkSummary {
  const caseMetrics: BenchmarkCaseMetrics[] = [];

  for (const entry of cases) {
    const semanticMap = new Map<string, SemanticCheckItem>();
    for (const item of entry.simulatedSemantic) {
      semanticMap.set(item.id, item);
    }

    const semanticContext: SemanticVerificationContext =
      entry.simulatedSemantic.length > 0
        ? { status: 'verified', byId: semanticMap }
        : { status: 'skipped', byId: new Map() };

    const result = finalizeAnalysis(
      entry.request,
      entry.simulatedAiProposal,
      'live',
      semanticContext
    );

    const baselineConfirmedReqs = entry.simulatedAiProposal.requirements.filter(
      (r) => r.status === 'confirmed'
    );
    const baselineConfirmed = baselineConfirmedReqs.length;

    // An AI-confirmed item is unverified/invented if Layer 1 OR Layer 2 downgraded it.
    const downgradedIds = new Set(
      result.requirements.filter((r) => r.downgraded).map((r) => r.id)
    );
    const baselineInventedConfirmed = baselineConfirmedReqs.filter((r) =>
      downgradedIds.has(r.id)
    ).length;

    const briefReadyConfirmed = result.requirements.filter(
      (r) => r.status === 'confirmed'
    ).length;

    // BriefReady leaves zero unvalidated confirmed items when both layers ran;
    // count any confirmed item lacking quoteFound or supported semantic status.
    const briefReadyInventedConfirmed = result.requirements.filter(
      (r) =>
        r.status === 'confirmed' &&
        (!r.quoteFound ||
          (result.trustCheck.semanticLayerStatus === 'verified' &&
            r.semanticStatus !== 'supported'))
    ).length;

    const validatorCatches = result.validatorLog.filter(
      (e) => e.outcome === 'caught'
    ).length;

    const missingCategories = new Set(
      getMissingDecisions(result.gaps).map((g) => g.category.toLowerCase())
    );
    const missingMatchedCount = entry.expectedMissingCategories.filter((cat) =>
      missingCategories.has(cat.toLowerCase())
    ).length;

    const confirmedFalseNegatives = Math.max(
      0,
      entry.expectedConfirmed.length - briefReadyConfirmed
    );

    caseMetrics.push({
      id: entry.id,
      title: entry.title,
      baselineConfirmed,
      baselineInventedConfirmed,
      briefReadyConfirmed,
      briefReadyInventedConfirmed,
      validatorCatches,
      expectedConfirmedCount: entry.expectedConfirmed.length,
      expectedMissingCount: entry.expectedMissingCategories.length,
      missingMatchedCount,
      confirmedFalseNegatives,
    });
  }

  return {
    totalCases: caseMetrics.length,
    baselineConfirmedTotal: caseMetrics.reduce(
      (sum, c) => sum + c.baselineConfirmed,
      0
    ),
    baselineInventedTotal: caseMetrics.reduce(
      (sum, c) => sum + c.baselineInventedConfirmed,
      0
    ),
    briefReadyConfirmedTotal: caseMetrics.reduce(
      (sum, c) => sum + c.briefReadyConfirmed,
      0
    ),
    briefReadyInventedTotal: caseMetrics.reduce(
      (sum, c) => sum + c.briefReadyInventedConfirmed,
      0
    ),
    validatorCatchesTotal: caseMetrics.reduce(
      (sum, c) => sum + c.validatorCatches,
      0
    ),
    expectedConfirmedTotal: caseMetrics.reduce(
      (sum, c) => sum + c.expectedConfirmedCount,
      0
    ),
    confirmedFalseNegativesTotal: caseMetrics.reduce(
      (sum, c) => sum + c.confirmedFalseNegatives,
      0
    ),
    expectedMissingTotal: caseMetrics.reduce(
      (sum, c) => sum + c.expectedMissingCount,
      0
    ),
    missingMatchedTotal: caseMetrics.reduce(
      (sum, c) => sum + c.missingMatchedCount,
      0
    ),
    cases: caseMetrics,
  };
}
