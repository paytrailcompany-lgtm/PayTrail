import { describe, it, expect } from 'vitest';
import {
  siteConfig,
  normalizePhoneDigits,
  deriveInstagramHandle,
  getWhatsAppChatUrl,
} from './site-config';

describe('siteConfig and contact helpers', () => {
  it('provides sensible defaults for core public business info', () => {
    expect(siteConfig.productName).toBeTruthy();
    expect(siteConfig.businessName).toBeTruthy();
    expect(siteConfig.supportEmail).toBeTruthy();
    expect(siteConfig.supportHours).toBeTruthy();
  });

  describe('normalizePhoneDigits', () => {
    it('strips all non-digit characters from phone strings', () => {
      expect(normalizePhoneDigits('+91 98765-43210')).toBe('919876543210');
      expect(normalizePhoneDigits('(+91) 98765 43210')).toBe('919876543210');
      expect(normalizePhoneDigits('9876543210')).toBe('919876543210');
      expect(normalizePhoneDigits('09876543210')).toBe('919876543210');
      expect(normalizePhoneDigits('14155552671')).toBe('14155552671');
      expect(normalizePhoneDigits(null)).toBe('');
      expect(normalizePhoneDigits(undefined)).toBe('');
    });
  });

  describe('deriveInstagramHandle', () => {
    it('extracts handle from standard instagram URL', () => {
      expect(deriveInstagramHandle('https://instagram.com/paytrailcompany')).toBe('@paytrailcompany');
      expect(deriveInstagramHandle('https://www.instagram.com/paytrailcompany/')).toBe('@paytrailcompany');
    });

    it('handles URLs with leading @ in path', () => {
      expect(deriveInstagramHandle('https://instagram.com/@paytrailcompany')).toBe('@paytrailcompany');
    });

    it('returns empty string for null, undefined, or invalid input', () => {
      expect(deriveInstagramHandle(null)).toBe('');
      expect(deriveInstagramHandle(undefined)).toBe('');
      expect(deriveInstagramHandle('')).toBe('');
    });
  });

  describe('getWhatsAppChatUrl', () => {
    it('generates a valid wa.me URL with encoded message', () => {
      const url = getWhatsAppChatUrl('919876543210', 'Hi PayTrail');
      expect(url).toBe('https://wa.me/919876543210?text=Hi%20PayTrail');
    });

    it('handles phone numbers with formatting symbols', () => {
      const url = getWhatsAppChatUrl('+91 (987) 654-3210');
      expect(url).toContain('https://wa.me/919876543210?text=');
    });

    it('returns null if phone number is empty or too short', () => {
      expect(getWhatsAppChatUrl('')).toBeNull();
      expect(getWhatsAppChatUrl('12345')).toBeNull();
      expect(getWhatsAppChatUrl(null)).toBeNull();
      expect(getWhatsAppChatUrl(undefined)).toBeNull();
    });
  });

  describe('conditional visibility rules', () => {
    it('sets boolean flags correctly', () => {
      expect(typeof siteConfig.hasSupportEmail).toBe('boolean');
      expect(typeof siteConfig.hasWhatsApp).toBe('boolean');
      expect(typeof siteConfig.hasInstagram).toBe('boolean');
      expect(typeof siteConfig.hasSocials).toBe('boolean');
    });

    it('never contains private owner notify secrets', () => {
      const keys = Object.keys(siteConfig);
      expect(keys).not.toContain('OWNER_NOTIFY_EMAIL');
      expect(keys).not.toContain('ownerNotifyEmail');
      expect(keys).not.toContain('OWNER_USER_ID');
      expect(keys).not.toContain('ownerUserId');
    });
  });
});
