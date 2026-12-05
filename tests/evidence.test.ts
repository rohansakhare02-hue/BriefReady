import { describe, expect, it } from 'vitest';
import { normalizeForEvidence, validateEvidence } from '@/lib/evidence';

describe('validateEvidence', () => {
  it('matches an exact quote and returns accurate offsets', () => {
    const source = 'We need an e-commerce store with UPI checkout.';
    const quote = 'e-commerce store with UPI checkout';
    const result = validateEvidence(source, quote);

    expect(result.found).toBe(true);
    expect(result.start).toBeDefined();
    expect(result.end).toBeDefined();
    expect(source.slice(result.start!, result.end!)).toBe(quote);
  });

  it('matches regardless of letter casing', () => {
    const source = 'Build a Mobile App for Clinic Appointments.';
    const quote = 'mobile app for clinic appointments';
    const result = validateEvidence(source, quote);

    expect(result.found).toBe(true);
    expect(normalizeForEvidence(source.slice(result.start!, result.end!))).toBe(
      normalizeForEvidence(quote)
    );
  });

  it('handles double spaces and newlines in the source text', () => {
    const source = 'We   want\n\n  an   admin   dashboard\nwith analytics.';
    const quote = 'an admin dashboard with analytics';
    const result = validateEvidence(source, quote);

    expect(result.found).toBe(true);
    expect(source.slice(result.start!, result.end!)).toBe(
      'an   admin   dashboard\nwith analytics'
    );
    expect(normalizeForEvidence(source.slice(result.start!, result.end!))).toBe(
      normalizeForEvidence(quote)
    );
  });

  it('matches smart quotes, apostrophes, and dashes against plain forms', () => {
    const source = 'It’s a “modern” B2B portal — fast & reliable.';
    const quote = `It's a "modern" B2B portal - fast & reliable.`;
    const result = validateEvidence(source, quote);

    expect(result.found).toBe(true);
    expect(normalizeForEvidence(source.slice(result.start!, result.end!))).toBe(
      normalizeForEvidence(quote)
    );
  });

  it('returns not found for a fabricated quote', () => {
    const source = 'We need a landing page for our bakery.';
    const result = validateEvidence(
      source,
      'Must support multi-currency Stripe subscriptions'
    );

    expect(result).toEqual({ found: false });
  });

  it('returns not found for an altered quote where one word changed', () => {
    const source = 'We need a website for our dental clinic.';
    const result = validateEvidence(
      source,
      'website for our veterinary clinic'
    );

    expect(result).toEqual({ found: false });
  });

  it('returns not found for empty or whitespace-only quotes', () => {
    const source = 'We need a website for our dental clinic.';
    expect(validateEvidence(source, '')).toEqual({ found: false });
    expect(validateEvidence(source, '   \n\t  ')).toEqual({ found: false });
    expect(validateEvidence(source, undefined)).toEqual({ found: false });
  });

  it('returns the first occurrence for repeated phrases', () => {
    const source = 'Need fast delivery. Also remember fast delivery matters.';
    const quote = 'fast delivery';
    const result = validateEvidence(source, quote);

    expect(result.found).toBe(true);
    expect(result.start).toBe(5);
    expect(result.end).toBe(18);
    expect(source.slice(result.start!, result.end!)).toBe('fast delivery');
  });

  it('produces offsets whose slice matches the quote after normalization', () => {
    const source =
      '  Hello,\n\tWe’d like a “clean” CRM—plus   role-based\naccess control. ';
    const quote = 'We\'d like a "clean" CRM-plus role-based access control';
    const result = validateEvidence(source, quote);

    expect(result.found).toBe(true);
    const sliced = source.slice(result.start!, result.end!);
    expect(normalizeForEvidence(sliced)).toBe(normalizeForEvidence(quote));
  });
});
