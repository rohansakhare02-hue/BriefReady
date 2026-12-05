#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const datasetPath = path.join(__dirname, 'dataset.json');
const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));

const args = process.argv.slice(2);
const isLive = args.includes('--live');
const urlArg = args.find((a) => a.startsWith('--url='));
const baseUrl = urlArg ? urlArg.slice('--url='.length) : 'http://localhost:3000';
const limitArg = args.find((a) => a.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.slice('--limit='.length)) : dataset.length;

function normalizeText(value) {
  return String(value ?? '')
    .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function quoteExists(source, quote) {
  const nSource = normalizeText(source);
  const nQuote = normalizeText(quote);
  return Boolean(nQuote) && nSource.includes(nQuote);
}

async function runLive() {
  const subset = dataset.slice(0, limit);
  const rows = [];

  for (const item of subset) {
    const res = await fetch(`${baseUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: item.request }),
    });
    const body = await res.json();
    if (!res.ok || !body.result) {
      throw new Error(
        `Live benchmark stopped at ${item.id}: ${body?.error?.code ?? res.status} - ${body?.error?.message ?? 'Unknown error'}`
      );
    }

    const r = body.result;
    const catches = r.validatorLog.filter((e) => e.outcome === 'caught').length;
    const missingCats = new Set(
      r.gaps.filter((g) => g.kind === 'missing').map((g) => g.category.toLowerCase())
    );
    const missingMatched = item.expectedMissingCategories.filter((c) =>
      missingCats.has(c.toLowerCase())
    ).length;

    rows.push({
      id: item.id,
      title: item.title,
      aiConfirmed: r.trustCheck.aiConfirmedCount,
      quotesFound: r.trustCheck.quotesFoundCount,
      meaningSupported: r.trustCheck.meaningSupportedCount,
      downgraded: r.trustCheck.downgradedCount,
      catches,
      finalConfirmed: r.counts.confirmed,
      expectedConfirmed: item.expectedConfirmed.length,
      missingMatched,
      expectedMissing: item.expectedMissingCategories.length,
    });
  }

  console.table(rows);
}

function runOffline() {
  let baselineConfirmed = 0;
  let baselineInvented = 0;
  let briefReadyConfirmed = 0;
  let briefReadyInvented = 0;
  let validatorCatches = 0;
  let expectedConfirmed = 0;
  let confirmedFalseNegatives = 0;
  let expectedMissing = 0;
  let missingMatched = 0;

  const rows = dataset.map((item) => {
    const semMap = new Map(item.simulatedSemantic.map((s) => [s.id, s]));
    let itemCatches = 0;
    let itemBaselineConfirmed = 0;
    let itemBaselineInvented = 0;
    let itemBriefReadyConfirmed = 0;

    for (const req of item.simulatedAiProposal.requirements) {
      if (req.status !== 'confirmed') continue;
      itemBaselineConfirmed += 1;
      const found = quoteExists(item.request, req.quote);
      if (!found) {
        itemCatches += 1;
        itemBaselineInvented += 1;
        continue;
      }
      const sem = semMap.get(req.id);
      if (sem && sem.verdict === 'supported') {
        itemBriefReadyConfirmed += 1;
      } else {
        itemCatches += 1;
        itemBaselineInvented += 1;
      }
    }

    for (const gap of item.simulatedAiProposal.gaps) {
      if (gap.kind === 'missing' && gap.phrase) {
        itemCatches += 1;
      }
    }

    for (const c of item.simulatedAiProposal.contradictions ?? []) {
      const located = new Set(
        c.phrases
          .filter((p) => quoteExists(item.request, p))
          .map((p) => normalizeText(p))
      );
      if (located.size < 2) {
        itemCatches += 1;
      }
    }

    const missingCats = new Set(
      item.simulatedAiProposal.gaps
        .filter((g) => g.kind === 'missing')
        .map((g) => g.category.toLowerCase())
    );
    const itemMissingMatched = item.expectedMissingCategories.filter((c) =>
      missingCats.has(c.toLowerCase())
    ).length;

    const itemFn = Math.max(
      0,
      item.expectedConfirmed.length - itemBriefReadyConfirmed
    );

    baselineConfirmed += itemBaselineConfirmed;
    baselineInvented += itemBaselineInvented;
    briefReadyConfirmed += itemBriefReadyConfirmed;
    validatorCatches += itemCatches;
    expectedConfirmed += item.expectedConfirmed.length;
    confirmedFalseNegatives += itemFn;
    expectedMissing += item.expectedMissingCategories.length;
    missingMatched += itemMissingMatched;

    return {
      id: item.id,
      title: item.title,
      baselineConfirmed: itemBaselineConfirmed,
      baselineInvented: itemBaselineInvented,
      briefReadyConfirmed: itemBriefReadyConfirmed,
      validatorCatches: itemCatches,
      confirmedFN: itemFn,
      missingRecall: `${itemMissingMatched}/${item.expectedMissingCategories.length}`,
    };
  });

  console.log('BriefReady Deterministic Offline Benchmark (16 messy requests)');
  console.table(rows);
  console.log(
    JSON.stringify(
      {
        mode: 'deterministic-offline-simulated-proposals',
        totalCases: dataset.length,
        baselineConfirmed,
        baselineInvented,
        briefReadyConfirmed,
        briefReadyInvented,
        validatorCatches,
        expectedConfirmed,
        confirmedFalseNegatives,
        missingMatched,
        expectedMissing,
      },
      null,
      2
    )
  );
}

if (isLive) {
  runLive().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
} else {
  runOffline();
}
