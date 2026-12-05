export interface EvidenceMatch {
  found: boolean;
  start?: number;
  end?: number;
}

interface IndexedNormalized {
  normalized: string;
  startMap: number[];
  endMap: number[];
}

function normalizeChar(ch: string): string {
  switch (ch) {
    case '\u2018':
    case '\u2019':
    case '\u201A':
    case '\u201B':
    case '\u2032':
      return "'";
    case '\u201C':
    case '\u201D':
    case '\u201E':
    case '\u201F':
    case '\u2033':
      return '"';
    case '\u2010':
    case '\u2011':
    case '\u2012':
    case '\u2013':
    case '\u2014':
    case '\u2015':
    case '\u2212':
      return '-';
    default:
      return ch.toLowerCase();
  }
}

export function normalizeForEvidence(text: string): string {
  return buildIndexedNormalized(text).normalized;
}

function buildIndexedNormalized(text: string): IndexedNormalized {
  const normChars: string[] = [];
  const startMap: number[] = [];
  const endMap: number[] = [];

  let seenNonWhitespace = false;
  let pendingSpaceStart: number | null = null;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (seenNonWhitespace && pendingSpaceStart === null) {
        pendingSpaceStart = i;
      }
      continue;
    }

    if (seenNonWhitespace && pendingSpaceStart !== null) {
      normChars.push(' ');
      startMap.push(pendingSpaceStart);
      endMap.push(i);
    }

    seenNonWhitespace = true;
    pendingSpaceStart = null;

    const normalizedPiece = normalizeChar(ch);
    for (let j = 0; j < normalizedPiece.length; j++) {
      normChars.push(normalizedPiece[j]);
      startMap.push(i);
      endMap.push(i + 1);
    }
  }

  return {
    normalized: normChars.join(''),
    startMap,
    endMap,
  };
}

/**
 * Finds an exact quote inside the original request text after deterministic
 * normalization (whitespace collapse, lowercase, smart quotes/dashes, trim)
 * and returns character offsets pointing into the original string.
 */
export function validateEvidence(
  originalText: string,
  quote?: string | null
): EvidenceMatch {
  if (!originalText || !quote) {
    return { found: false };
  }

  const normalizedQuote = normalizeForEvidence(quote);
  if (!normalizedQuote) {
    return { found: false };
  }

  const indexedSource = buildIndexedNormalized(originalText);
  if (!indexedSource.normalized) {
    return { found: false };
  }

  const matchIndex = indexedSource.normalized.indexOf(normalizedQuote);
  if (matchIndex === -1) {
    return { found: false };
  }

  const start = indexedSource.startMap[matchIndex];
  const end = indexedSource.endMap[matchIndex + normalizedQuote.length - 1];

  return {
    found: true,
    start,
    end,
  };
}
