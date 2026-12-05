import { describe, expect, it } from 'vitest';
import dataset from '@/benchmarks/dataset.json';
import { evaluateOfflineBenchmark, type BenchmarkCase } from '@/lib/benchmark';

describe('BriefReady Phase 4 benchmark (deterministic offline mode)', () => {
  it('evaluates all 16 messy client requests, catches unverified claims, and surfaces honest tradeoffs', () => {
    const cases = dataset as BenchmarkCase[];
    expect(cases).toHaveLength(16);

    const summary = evaluateOfflineBenchmark(cases);

    expect(summary.totalCases).toBe(16);
    expect(summary.baselineConfirmedTotal).toBe(45);
    expect(summary.baselineInventedTotal).toBe(9);
    expect(summary.briefReadyConfirmedTotal).toBe(36);
    expect(summary.briefReadyInventedTotal).toBe(0);
    expect(summary.validatorCatchesTotal).toBe(11);
    expect(summary.expectedConfirmedTotal).toBe(38);
    expect(summary.confirmedFalseNegativesTotal).toBe(2);
    expect(summary.expectedMissingTotal).toBe(54);
    expect(summary.missingMatchedTotal).toBe(51);
  });
});
