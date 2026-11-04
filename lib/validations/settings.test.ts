import { describe, it, expect } from 'vitest';
import {
  profileSettingsSchema,
  taxAndBankSettingsSchema,
  reminderRulesSettingsSchema,
  themePreferenceSchema,
} from './settings';

describe('Settings Validation Schemas', () => {
  it('validates compliant creator profile settings', () => {
    const valid = {
      fullName: 'Tanmay Bhat',
      handle: 'tanmaybhat',
      businessName: 'Tanmay Bhat Studios',
      address: '101 Bandra West, Mumbai, Maharashtra 400050',
      timezone: 'Asia/Kolkata',
    };

    const res = profileSettingsSchema.safeParse(valid);
    expect(res.success).toBe(true);
  });

  it('rejects invalid creator handles with special symbols or uppercase', () => {
    const invalid = {
      fullName: 'Tanmay Bhat',
      handle: 'tanmay@bhat', // '@' not allowed in handle slug
      businessName: 'Tanmay Bhat Studios',
      address: '101 Bandra West, Mumbai, Maharashtra 400050',
      timezone: 'Asia/Kolkata',
    };

    const res = profileSettingsSchema.safeParse(invalid);
    expect(res.success).toBe(false);
  });

  it('validates tax and banking settings with valid PAN, UPI, and IFSC', () => {
    const valid = {
      pan: 'ABCDE1234F',
      gstin: '27ABCDE1234F1Z5',
      upiId: 'tanmay@okhdfcbank',
      accountNumber: '123456789012',
      ifsc: 'HDFC0001234',
      bankName: 'HDFC Bank',
      beneficiaryName: 'Tanmay Bhat Studios',
    };

    const res = taxAndBankSettingsSchema.safeParse(valid);
    expect(res.success).toBe(true);
  });

  it('allows exempt GSTIN and optional bank fields', () => {
    const exempt = {
      pan: 'ABCDE1234F',
      gstin: '',
      upiId: 'tanmay@okhdfcbank',
      accountNumber: '',
      ifsc: '',
      bankName: '',
      beneficiaryName: '',
    };

    const res = taxAndBankSettingsSchema.safeParse(exempt);
    expect(res.success).toBe(true);
  });

  it('accepts masked PAN and masked bank account numbers during update', () => {
    const masked = {
      pan: 'ABCDE****F',
      gstin: '27ABCDE1234F1Z5',
      upiId: 'tanmay@okhdfcbank',
      accountNumber: '••••••••6789',
      ifsc: 'HDFC0001234',
    };

    const res = taxAndBankSettingsSchema.safeParse(masked);
    expect(res.success).toBe(true);
  });

  it('rejects malformed PAN numbers', () => {
    const invalid = {
      pan: 'ABC1234F', // only 8 chars
      gstin: '',
      upiId: 'tanmay@okhdfcbank',
    };

    const res = taxAndBankSettingsSchema.safeParse(invalid);
    expect(res.success).toBe(false);
  });

  it('validates reminder rules configuration', () => {
    const valid = {
      name: 'Custom Schedule',
      steps: [
        { offset_days: -3, channel: 'email', template_id: 'upcoming_due', enabled: true },
        { offset_days: 0, channel: 'email', template_id: 'due_today', enabled: true },
        { offset_days: 7, channel: 'email', template_id: 'overdue_firm', enabled: true },
      ],
    };

    const res = reminderRulesSettingsSchema.safeParse(valid);
    expect(res.success).toBe(true);
  });

  describe('Theme Preference Validation', () => {
    it('accepts valid theme options (system, light, dark)', () => {
      expect(themePreferenceSchema.safeParse('system').success).toBe(true);
      expect(themePreferenceSchema.safeParse('light').success).toBe(true);
      expect(themePreferenceSchema.safeParse('dark').success).toBe(true);
    });

    it('rejects forbidden or non-conforming theme values', () => {
      expect(themePreferenceSchema.safeParse('purple').success).toBe(false);
      expect(themePreferenceSchema.safeParse('violet').success).toBe(false);
      expect(themePreferenceSchema.safeParse('auto').success).toBe(false);
      expect(themePreferenceSchema.safeParse('').success).toBe(false);
      expect(themePreferenceSchema.safeParse(null).success).toBe(false);
      expect(themePreferenceSchema.safeParse(undefined).success).toBe(false);
      expect(themePreferenceSchema.safeParse(123).success).toBe(false);
    });
  });
});

