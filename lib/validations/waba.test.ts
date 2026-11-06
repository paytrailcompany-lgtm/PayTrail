import { describe, it, expect } from 'vitest';
import {
  normalizePhoneNumber,
  wabaConnectSchema,
  wabaSettingsSchema,
  testMessageSchema,
  milestoneChannelToggleSchema,
  manualFollowUpSchema,
} from './waba';

describe('WhatsApp Business Validation Schemas & Normalization', () => {
  describe('normalizePhoneNumber', () => {
    it('normalizes 10-digit Indian numbers to E.164 with +91', () => {
      expect(normalizePhoneNumber('9876543210')).toBe('+919876543210');
      expect(normalizePhoneNumber(' 9123456789 ')).toBe('+919123456789');
    });

    it('handles 11-digit numbers with leading 0 (trunk code)', () => {
      expect(normalizePhoneNumber('09876543210')).toBe('+919876543210');
    });

    it('handles 12-digit numbers starting with 91 without plus', () => {
      expect(normalizePhoneNumber('919876543210')).toBe('+919876543210');
    });

    it('strips spaces, dashes, and parentheses from international numbers', () => {
      expect(normalizePhoneNumber('+91 98765-43210')).toBe('+919876543210');
      expect(normalizePhoneNumber('+1 (555) 123-4567')).toBe('+15551234567');
      expect(normalizePhoneNumber('+44 7911 123456')).toBe('+447911123456');
    });

    it('handles empty or blank strings gracefully', () => {
      expect(normalizePhoneNumber('')).toBe('');
    });
  });

  describe('wabaConnectSchema', () => {
    const validData = {
      wabaId: '109823487654321',
      phoneNumberId: '543219876543210',
      phoneNumber: '+919876543210',
      businessName: 'Rohan Sharma Studio',
      accessToken: 'EAAG1234567890abcdefghijklmnopqrstuvwxyz',
    };

    it('passes for valid credentials and formats', () => {
      const res = wabaConnectSchema.safeParse(validData);
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.phoneNumber).toBe('+919876543210');
        expect(res.data.businessName).toBe('Rohan Sharma Studio');
      }
    });

    it('auto-normalizes phone numbers during schema parsing', () => {
      const res = wabaConnectSchema.safeParse({
        ...validData,
        phoneNumber: '9876543210',
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.phoneNumber).toBe('+919876543210');
      }
    });

    it('fails for invalid WABA or Phone Number IDs containing letters', () => {
      const res = wabaConnectSchema.safeParse({
        ...validData,
        wabaId: 'invalid_id_with_letters',
      });
      expect(res.success).toBe(false);
    });

    it('fails if token is too short', () => {
      const res = wabaConnectSchema.safeParse({
        ...validData,
        accessToken: 'short_token',
      });
      expect(res.success).toBe(false);
    });

    it('fails if business name is empty or too short', () => {
      const res = wabaConnectSchema.safeParse({
        ...validData,
        businessName: 'A',
      });
      expect(res.success).toBe(false);
    });
  });

  describe('wabaSettingsSchema', () => {
    it('applies defaults for auto-send and quiet hours', () => {
      const res = wabaSettingsSchema.safeParse({});
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.autoSend).toBe(true);
        expect(res.data.fallbackToEmail).toBe(true);
        expect(res.data.quietHoursStart).toBe('20:00');
        expect(res.data.quietHoursEnd).toBe('09:00');
      }
    });

    it('validates 24-hour time strings correctly', () => {
      const valid = wabaSettingsSchema.safeParse({
        quietHoursStart: '22:30',
        quietHoursEnd: '08:00',
      });
      expect(valid.success).toBe(true);

      const invalid = wabaSettingsSchema.safeParse({
        quietHoursStart: '25:00',
      });
      expect(invalid.success).toBe(false);
    });
  });

  describe('testMessageSchema', () => {
    it('validates and normalizes recipient mobile', () => {
      const res = testMessageSchema.safeParse({
        recipientPhone: '9876543210',
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.recipientPhone).toBe('+919876543210');
        expect(res.data.templateName).toBe('upcoming_payment');
      }
    });
  });

  describe('milestoneChannelToggleSchema', () => {
    it('validates valid channel selection and milestone UUID', () => {
      const res = milestoneChannelToggleSchema.safeParse({
        milestoneId: '550e8400-e29b-41d4-a716-446655440000',
        whatsappEnabled: true,
        reminderChannel: 'email_whatsapp',
      });
      expect(res.success).toBe(true);
    });

    it('rejects invalid milestone UUIDs or unrecognized channels', () => {
      const res = milestoneChannelToggleSchema.safeParse({
        milestoneId: 'not-a-uuid',
        whatsappEnabled: true,
        reminderChannel: 'telegram',
      });
      expect(res.success).toBe(false);
    });
  });

  describe('manualFollowUpSchema', () => {
    it('validates manual follow-up dispatch input', () => {
      const res = manualFollowUpSchema.safeParse({
        milestoneId: '550e8400-e29b-41d4-a716-446655440000',
        channel: 'whatsapp',
        customNote: 'Please expedite approval, campaign live tomorrow',
      });
      expect(res.success).toBe(true);
    });
  });
});
