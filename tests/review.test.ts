import { describe, expect, it } from 'vitest';
import { getSampleAnalysis } from '@/lib/demo';
import {
  createInitialReviewDecisions,
  formatReviewMarkdown,
  formatReviewWhatsAppSummary,
  submitClientApproval,
  summarizeReviewProgress,
} from '@/lib/review';

describe('Phase 5 client review and sign-off', () => {
  it('initializes all decisions as pending and never marks items approved automatically', () => {
    const sample = getSampleAnalysis();
    const decisions = createInitialReviewDecisions(sample);

    expect(decisions.length).toBeGreaterThan(0);
    expect(decisions.every((d) => d.clientStatus === 'pending')).toBe(true);
    expect(summarizeReviewProgress(decisions)).toEqual({
      total: decisions.length,
      confirmed: 0,
      corrected: 0,
      pending: decisions.length,
    });
  });

  it('requires explicit reviewer name and confirmation checkbox before approving', () => {
    const sample = getSampleAnalysis();
    const decisions = createInitialReviewDecisions(sample);

    expect(() =>
      submitClientApproval({
        reviewerName: '',
        acknowledged: true,
        overallComment: '',
        briefText: sample.brief,
        originalRequest: sample.originalText,
        decisions,
      })
    ).toThrow(/Reviewer name/);

    expect(() =>
      submitClientApproval({
        reviewerName: 'Aarav',
        acknowledged: false,
        overallComment: '',
        briefText: sample.brief,
        originalRequest: sample.originalText,
        decisions,
      })
    ).toThrow(/Explicit approval/);

    decisions[0].clientStatus = 'confirmed';
    decisions[1].clientStatus = 'corrected';
    decisions[1].clientNote = 'Only tracking via email link.';

    const record = submitClientApproval({
      reviewerName: 'Aarav',
      acknowledged: true,
      overallComment: 'Proceed with phase 1 first.',
      briefText: sample.brief,
      originalRequest: sample.originalText,
      decisions,
    });

    expect(record.reviewerName).toBe('Aarav');
    expect(record.approvedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(summarizeReviewProgress(record.decisions)).toEqual({
      total: decisions.length,
      confirmed: 1,
      corrected: 1,
      pending: decisions.length - 2,
    });

    const md = formatReviewMarkdown({
      briefText: sample.brief,
      decisions: record.decisions,
      overallComment: record.overallComment,
      approvedRecord: record,
    });
    expect(md).toContain('Approved by Aarav');
    expect(md).toContain('**[Client-confirmed]** *(AI-proposed: confirmed)*');
    expect(md).toContain('**[Client-corrected]**');
    expect(md).toContain('Client note: Only tracking via email link.');

    const wa = formatReviewWhatsAppSummary({
      briefText: sample.brief,
      decisions: record.decisions,
      overallComment: record.overallComment,
      approvedRecord: record,
    });
    expect(wa).toContain('PROJECT BRIEF SIGN-OFF');
    expect(wa).toContain('Approved by: Aarav');
    expect(wa).toContain('Still Pending:');
  });
});
