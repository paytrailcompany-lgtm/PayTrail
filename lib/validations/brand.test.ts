import { describe, it, expect } from 'vitest';
import { brandSchema, contactSchema, PHONE_REGEX } from './brand';

describe('Brand Validation Schema', () => {
  it('validates a correct brand input', () => {
    const input = {
      name: 'Mamaearth',
      category: 'Beauty & Personal Care',
      website: 'mamaearth.in',
    };
    const result = brandSchema.safeParse(input);
    expect(result.success).toBe(true);
  });

  it('rejects short brand names', () => {
    const input = {
      name: 'M',
      category: 'D2C & Consumer Goods',
    };
    const result = brandSchema.safeParse(input);
    expect(result.success).toBe(false);
  });

  it('validates optional and formatted websites', () => {
    expect(
      brandSchema.safeParse({
        name: 'Boat',
        category: 'Tech & Electronics',
        website: 'https://boat-lifestyle.com',
      }).success
    ).toBe(true);

    expect(
      brandSchema.safeParse({
        name: 'Boat',
        category: 'Tech & Electronics',
        website: '',
      }).success
    ).toBe(true);
  });
});

describe('Contact Validation Schema', () => {
  const brandId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

  it('validates a complete contact with finance role', () => {
    const input = {
      brandId,
      name: 'Priya Mehta',
      role: 'finance',
      email: 'priya.finance@brand.com',
      phone: '+91 9876543210',
    };
    const result = contactSchema.safeParse(input);
    expect(result.success).toBe(true);
  });

  it('validates various Indian phone number formats', () => {
    expect(PHONE_REGEX.test('9876543210')).toBe(true);
    expect(PHONE_REGEX.test('+919876543210')).toBe(true);
    expect(PHONE_REGEX.test('09876543210')).toBe(true);
    expect(PHONE_REGEX.test('12345')).toBe(false);
    expect(PHONE_REGEX.test('1876543210')).toBe(false); // starts with 1
  });

  it('rejects invalid email formats', () => {
    const input = {
      brandId,
      name: 'Amit Kumar',
      role: 'marketing',
      email: 'not-an-email',
    };
    const result = contactSchema.safeParse(input);
    expect(result.success).toBe(false);
  });
});
