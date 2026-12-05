import type {
  DecisionCounts,
  GapPriority,
  RawGap,
  ValidatedGap,
  ValidatedRequirement,
} from './schema';
import { validateEvidence } from './evidence';

export interface GapPriorityRule {
  category: string;
  priority: GapPriority;
  reason: string;
}

export const GAP_PRIORITY_RULES: readonly GapPriorityRule[] = [
  {
    category: 'Budget or pricing',
    priority: 'High',
    reason: 'Cost decisions drive the whole project.',
  },
  {
    category: 'Timeline or deadline',
    priority: 'High',
    reason: 'Unclear deadlines cause missed expectations.',
  },
  {
    category: 'Platform or device',
    priority: 'High',
    reason: 'Platform choice changes the build.',
  },
  {
    category: 'Integrations or third-party services',
    priority: 'High',
    reason: 'External dependencies add scope and risk.',
  },
  {
    category: 'Reference product ("like X")',
    priority: 'High',
    reason: 'Reference products hide a large feature set.',
  },
  {
    category: 'Core features or scope',
    priority: 'High',
    reason: 'Undefined scope is the main source of rework.',
  },
  {
    category: 'Users and roles',
    priority: 'Medium',
    reason: 'Affects permissions and flows.',
  },
  {
    category: 'Design and branding',
    priority: 'Medium',
    reason: 'Subjective, needs examples.',
  },
  {
    category: 'Content and assets',
    priority: 'Medium',
    reason: 'Who provides content affects the schedule.',
  },
  {
    category: 'Hosting and maintenance',
    priority: 'Medium',
    reason: 'Often assumed, rarely discussed.',
  },
] as const;

const FALLBACK_RULE: GapPriorityRule = {
  category: 'Anything else',
  priority: 'Low',
  reason: 'Worth confirming, lower impact.',
};

const PRIORITY_RANK: Record<GapPriority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

export function resolveGapPriority(category: string): {
  priority: GapPriority;
  priorityReason: string;
} {
  const normalized = category.trim().toLowerCase();

  const exact = GAP_PRIORITY_RULES.find(
    (rule) => rule.category.toLowerCase() === normalized
  );
  if (exact) {
    return { priority: exact.priority, priorityReason: exact.reason };
  }

  if (normalized.includes('budget') || normalized.includes('pricing')) {
    return {
      priority: GAP_PRIORITY_RULES[0].priority,
      priorityReason: GAP_PRIORITY_RULES[0].reason,
    };
  }
  if (normalized.includes('timeline') || normalized.includes('deadline')) {
    return {
      priority: GAP_PRIORITY_RULES[1].priority,
      priorityReason: GAP_PRIORITY_RULES[1].reason,
    };
  }
  if (normalized.includes('platform') || normalized.includes('device')) {
    return {
      priority: GAP_PRIORITY_RULES[2].priority,
      priorityReason: GAP_PRIORITY_RULES[2].reason,
    };
  }
  if (
    normalized.includes('integration') ||
    normalized.includes('third-party') ||
    normalized.includes('third party')
  ) {
    return {
      priority: GAP_PRIORITY_RULES[3].priority,
      priorityReason: GAP_PRIORITY_RULES[3].reason,
    };
  }
  if (normalized.includes('reference') || normalized.includes('like ')) {
    return {
      priority: GAP_PRIORITY_RULES[4].priority,
      priorityReason: GAP_PRIORITY_RULES[4].reason,
    };
  }
  if (normalized.includes('core feature') || normalized.includes('scope')) {
    return {
      priority: GAP_PRIORITY_RULES[5].priority,
      priorityReason: GAP_PRIORITY_RULES[5].reason,
    };
  }
  if (normalized.includes('user') || normalized.includes('role')) {
    return {
      priority: GAP_PRIORITY_RULES[6].priority,
      priorityReason: GAP_PRIORITY_RULES[6].reason,
    };
  }
  if (normalized.includes('design') || normalized.includes('brand')) {
    return {
      priority: GAP_PRIORITY_RULES[7].priority,
      priorityReason: GAP_PRIORITY_RULES[7].reason,
    };
  }
  if (normalized.includes('content') || normalized.includes('asset')) {
    return {
      priority: GAP_PRIORITY_RULES[8].priority,
      priorityReason: GAP_PRIORITY_RULES[8].reason,
    };
  }
  if (normalized.includes('hosting') || normalized.includes('maintenance')) {
    return {
      priority: GAP_PRIORITY_RULES[9].priority,
      priorityReason: GAP_PRIORITY_RULES[9].reason,
    };
  }

  return {
    priority: FALLBACK_RULE.priority,
    priorityReason: FALLBACK_RULE.reason,
  };
}

export function buildGaps(
  rawGaps: RawGap[],
  originalText: string
): ValidatedGap[] {
  const enriched: ValidatedGap[] = rawGaps.map((gap) => {
    const { priority, priorityReason } = resolveGapPriority(gap.category);

    // Missing items are absent from the request and must never carry a quote/phrase.
    if (gap.kind === 'missing') {
      return {
        ...gap,
        phrase: undefined,
        priority,
        priorityReason,
        phraseFound: false,
      };
    }

    const match = gap.phrase
      ? validateEvidence(originalText, gap.phrase)
      : { found: false };

    return {
      ...gap,
      priority,
      priorityReason,
      phraseFound: match.found,
      start: match.start,
      end: match.end,
    };
  });

  return enriched.sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );
}

export function getMissingDecisions(gaps: ValidatedGap[]): ValidatedGap[] {
  return gaps.filter((gap) => gap.kind === 'missing');
}

export function deriveDecisionSummary(
  requirements: ValidatedRequirement[],
  gaps: ValidatedGap[]
): { confirmed: number; unclear: number; missing: number; total: number } {
  const confirmed = requirements.filter((r) => r.status === 'confirmed').length;
  const unclear = requirements.filter((r) => r.status === 'unclear').length;
  const missing = getMissingDecisions(gaps).length;

  return {
    confirmed,
    unclear,
    missing,
    total: confirmed + unclear + missing,
  };
}

export function computeDecisionCounts(
  requirements: ValidatedRequirement[],
  gaps: ValidatedGap[]
): DecisionCounts {
  const summary = deriveDecisionSummary(requirements, gaps);

  return {
    confirmed: summary.confirmed,
    total: summary.total,
  };
}
