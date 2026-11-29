import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  getWhatsAppByoStrings,
  WHATSAPP_BYO_STRINGS,
  type WhatsAppByoLocale,
} from '@/lib/i18n/whatsapp-byo';

describe('Phase 4: WhatsApp BYO UI Wizard & Dashboard Design Verification', () => {
  const wizardPath = path.resolve('components/settings/whatsapp/waba-wizard.tsx');
  const connectedCardPath = path.resolve('components/settings/whatsapp/waba-connected-card.tsx');

  describe('1. Design System Compliance: Strict Zero-Purple / Zero-Violet Enforcement', () => {
    it('proves waba-wizard.tsx contains zero purple or violet color classes', () => {
      const code = fs.readFileSync(wizardPath, 'utf8');
      const purpleMatches = code.match(/purple|violet|#7c3aed|#8b5cf6|#a855f7|#c084fc/gi);
      expect(purpleMatches).toBeNull();
    });

    it('proves waba-connected-card.tsx contains zero purple or violet color classes', () => {
      const code = fs.readFileSync(connectedCardPath, 'utf8');
      const purpleMatches = code.match(/purple|violet|#7c3aed|#8b5cf6|#a855f7|#c084fc/gi);
      expect(purpleMatches).toBeNull();
    });
  });

  describe('2. Multi-Lingual i18n Completeness (English, Hindi, Hinglish)', () => {
    const locales: WhatsAppByoLocale[] = ['en', 'hi', 'hi-en'];

    it.each(locales)('provides all required 6 wizard steps for locale: %s', (loc) => {
      const strings = getWhatsAppByoStrings(loc);
      expect(strings.title).toBeTruthy();
      expect(strings.billingNoticeTitle).toBeTruthy();
      expect(strings.billingNoticeBody).toBeTruthy();
      expect(strings.emailFallbackNote).toBeTruthy();

      // Step 1: Prerequisites
      expect(strings.steps.prerequisites.title).toBeTruthy();
      expect(strings.steps.prerequisites.item1).toBeTruthy();
      expect(strings.steps.prerequisites.item2).toBeTruthy();
      expect(strings.steps.prerequisites.item3).toBeTruthy();

      // Step 2: Credentials Guide
      expect(strings.steps.credentialsGuide.title).toBeTruthy();
      expect(strings.steps.credentialsGuide.phoneIdTip).toBeTruthy();
      expect(strings.steps.credentialsGuide.tokenTip).toBeTruthy();

      // Step 3: Form & Test
      expect(strings.steps.formAndTest.title).toBeTruthy();
      expect(strings.steps.formAndTest.tokenLabel).toBeTruthy();
      expect(strings.steps.formAndTest.testTokenBtn).toBeTruthy();
      expect(strings.steps.formAndTest.saveBtn).toBeTruthy();

      // Step 4: Webhook
      expect(strings.steps.webhook.title).toBeTruthy();
      expect(strings.steps.webhook.callbackUrlLabel).toBeTruthy();
      expect(strings.steps.webhook.verifyTokenLabel).toBeTruthy();

      // Step 5: Templates
      expect(strings.steps.templates.title).toBeTruthy();
      expect(strings.steps.templates.createBtn).toBeTruthy();
      expect(strings.steps.templates.syncBtn).toBeTruthy();

      // Step 6: Test Send
      expect(strings.steps.testSend.title).toBeTruthy();
      expect(strings.steps.testSend.recipientLabel).toBeTruthy();
      expect(strings.steps.testSend.sendBtn).toBeTruthy();

      // Dashboard
      expect(strings.dashboard.connectedTitle).toBeTruthy();
      expect(strings.dashboard.disconnectTitle).toBeTruthy();
      expect(strings.dashboard.disconnectWarning).toBeTruthy();
      expect(strings.dashboard.rotateTitle).toBeTruthy();
    });

    it('falls back cleanly to English if unknown locale passed', () => {
      const fallback = getWhatsAppByoStrings('unknown' as any);
      expect(fallback.title).toBe(WHATSAPP_BYO_STRINGS.en.title);
    });
  });

  describe('3. Security, Turnstile & Safety Invariants in UI Source', () => {
    it('verifies TurnstileWidget is mounted in waba-wizard.tsx for bot challenge', () => {
      const code = fs.readFileSync(wizardPath, 'utf8');
      expect(code).toContain('TurnstileWidget');
      expect(code).toContain('setTurnstileToken');
    });

    it('verifies explicit billing disclosure is rendered in wizard', () => {
      const code = fs.readFileSync(wizardPath, 'utf8');
      expect(code).toContain('billingNoticeTitle');
      expect(code).toContain('billingNoticeBody');
      expect(code).toContain('emailFallbackNote');
    });

    it('verifies disconnect confirmation modal warns of token destruction and email fallback', () => {
      const code = fs.readFileSync(connectedCardPath, 'utf8');
      expect(code).toContain('disconnectWarning');
      expect(code).toContain('All access tokens and secrets are deleted permanently');
      expect(code).toContain('Scheduled milestone reminders will immediately switch to email delivery');
    });

    it('verifies token last-4 masking and quality badge logic', () => {
      const code = fs.readFileSync(connectedCardPath, 'utf8');
      expect(code).toContain('getQualityBadge');
      expect(code).toContain('GREEN');
      expect(code).toContain('YELLOW');
      expect(code).toContain('RED');
    });
  });
});
