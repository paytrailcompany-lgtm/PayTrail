import { describe, it, expect } from 'vitest';
import {
  calculateScheduledDate,
  getDaysDiff,
  shouldTriggerReminder,
  selectBestContact,
  selectBestWhatsAppContact,
  isWithinQuietHours,
  getReminderContentMeta,
  DEFAULT_REMINDER_STEPS,
  type EngineMilestone,
  type EngineContact,
  type SentReminderRecord,
} from './reminder-engine';

describe('Reminder Engine Rules & Scheduling', () => {
  it('correctly calculates scheduled calendar dates across offsets', () => {
    const dueDate = '2026-11-10';

    expect(calculateScheduledDate(dueDate, -3)).toBe('2026-11-07');
    expect(calculateScheduledDate(dueDate, 0)).toBe('2026-11-10');
    expect(calculateScheduledDate(dueDate, 3)).toBe('2026-11-13');
    expect(calculateScheduledDate(dueDate, 7)).toBe('2026-11-17');
    expect(calculateScheduledDate(dueDate, 14)).toBe('2026-11-24');
  });

  it('calculates days difference accurately', () => {
    expect(getDaysDiff('2026-11-07', '2026-11-10')).toBe(-3);
    expect(getDaysDiff('2026-11-10', '2026-11-10')).toBe(0);
    expect(getDaysDiff('2026-11-13', '2026-11-10')).toBe(3);
    expect(getDaysDiff('2026-11-24', '2026-11-10')).toBe(14);
  });

  describe('shouldTriggerReminder rules', () => {
    const baseMilestone: EngineMilestone = {
      id: 'm-1',
      deal_id: 'deal-1',
      label: 'advance',
      custom_label: null,
      amount_paise: 5000000,
      paid_amount_paise: 0,
      due_date: '2026-11-10',
      status: 'pending',
    };

    it('triggers when today matches scheduled offset date', () => {
      const step = DEFAULT_REMINDER_STEPS[0]; // offset -3 -> 2026-11-07
      const result = shouldTriggerReminder({
        milestone: baseMilestone,
        dealStatus: 'pending',
        today: '2026-11-07',
        step,
        existingReminders: [],
      });

      expect(result.shouldTrigger).toBe(true);
    });

    it('stops automatically when milestone is paid', () => {
      const paidMilestone = { ...baseMilestone, status: 'paid', paid_amount_paise: 5000000 };
      const step = DEFAULT_REMINDER_STEPS[0];
      const result = shouldTriggerReminder({
        milestone: paidMilestone,
        dealStatus: 'pending',
        today: '2026-11-07',
        step,
        existingReminders: [],
      });

      expect(result.shouldTrigger).toBe(false);
      expect(result.reason).toContain('already paid');
    });

    it('pauses reminders when deal or milestone is disputed', () => {
      const disputedMilestone = { ...baseMilestone, status: 'disputed' };
      const step = DEFAULT_REMINDER_STEPS[0];
      const result = shouldTriggerReminder({
        milestone: disputedMilestone,
        dealStatus: 'pending',
        today: '2026-11-07',
        step,
        existingReminders: [],
      });

      expect(result.shouldTrigger).toBe(false);
      expect(result.reason).toContain('paused');
    });

    it('prevents double sending on the same schedule step (idempotency)', () => {
      const step = DEFAULT_REMINDER_STEPS[0];
      const existing: SentReminderRecord[] = [
        {
          id: 'rem-1',
          milestone_id: 'm-1',
          contact_id: 'c-1',
          scheduled_for: '2026-11-07',
          sent_at: '2026-11-07T10:00:00Z',
          status: 'sent',
          template: 'upcoming_due',
        },
      ];

      const result = shouldTriggerReminder({
        milestone: baseMilestone,
        dealStatus: 'pending',
        today: '2026-11-07',
        step,
        existingReminders: existing,
      });

      expect(result.shouldTrigger).toBe(false);
      expect(result.reason).toContain('already sent');
    });
  });

  describe('selectBestContact routing', () => {
    it('prioritizes finance contact over marketing and manager', () => {
      const contacts: EngineContact[] = [
        {
          id: '1',
          brand_id: 'b-1',
          name: 'Marketing Lead',
          role: 'marketing',
          email: 'marketing@brand.com',
        },
        {
          id: '2',
          brand_id: 'b-1',
          name: 'Chief Finance Officer',
          role: 'finance',
          email: 'finance@brand.com',
        },
        {
          id: '3',
          brand_id: 'b-1',
          name: 'Brand Manager',
          role: 'manager',
          email: 'manager@brand.com',
        },
      ];

      const chosen = selectBestContact(contacts);
      expect(chosen?.role).toBe('finance');
      expect(chosen?.email).toBe('finance@brand.com');
    });

    it('falls back to manager if no finance contact exists', () => {
      const contacts: EngineContact[] = [
        {
          id: '1',
          brand_id: 'b-1',
          name: 'Marketing Lead',
          role: 'marketing',
          email: 'marketing@brand.com',
        },
        {
          id: '2',
          brand_id: 'b-1',
          name: 'Brand Manager',
          role: 'manager',
          email: 'manager@brand.com',
        },
      ];

      const chosen = selectBestContact(contacts);
      expect(chosen?.role).toBe('manager');
    });

    it('returns null if contact list is empty or has no emails', () => {
      expect(selectBestContact([])).toBeNull();
      expect(selectBestContact([{ id: '1', brand_id: 'b-1', name: 'No Email', role: 'finance', email: '' }])).toBeNull();
    });
  });

  describe('selectBestWhatsAppContact routing', () => {
    it('prioritizes finance contact with valid phone number', () => {
      const contacts: EngineContact[] = [
        {
          id: '1',
          brand_id: 'b-1',
          name: 'Marketing Lead',
          role: 'marketing',
          email: 'marketing@brand.com',
          phone: '+919876543210',
        },
        {
          id: '2',
          brand_id: 'b-1',
          name: 'Finance Desk',
          role: 'finance',
          email: 'finance@brand.com',
          phone: '+919123456789',
        },
      ];

      const chosen = selectBestWhatsAppContact(contacts);
      expect(chosen?.role).toBe('finance');
      expect(chosen?.phone).toBe('+919123456789');
    });

    it('ignores finance contact if phone number is missing, falling back to manager with phone', () => {
      const contacts: EngineContact[] = [
        {
          id: '1',
          brand_id: 'b-1',
          name: 'Finance Desk',
          role: 'finance',
          email: 'finance@brand.com',
          phone: '', // No phone
        },
        {
          id: '2',
          brand_id: 'b-1',
          name: 'Brand Manager',
          role: 'manager',
          email: 'manager@brand.com',
          phone: '+919988776655',
        },
      ];

      const chosen = selectBestWhatsAppContact(contacts);
      expect(chosen?.role).toBe('manager');
      expect(chosen?.phone).toBe('+919988776655');
    });

    it('returns null if no contacts have phone numbers', () => {
      const contacts: EngineContact[] = [
        { id: '1', brand_id: 'b-1', name: 'A', role: 'finance', email: 'a@b.com', phone: null },
      ];
      expect(selectBestWhatsAppContact(contacts)).toBeNull();
    });
  });

  describe('isWithinQuietHours', () => {
    it('detects quiet hours correctly across midnight boundary (20:00 to 09:00)', () => {
      expect(isWithinQuietHours('21:30', '20:00', '09:00')).toBe(true);
      expect(isWithinQuietHours('23:59', '20:00', '09:00')).toBe(true);
      expect(isWithinQuietHours('04:15', '20:00', '09:00')).toBe(true);
      expect(isWithinQuietHours('08:59', '20:00', '09:00')).toBe(true);

      // Daytime outside quiet hours
      expect(isWithinQuietHours('09:01', '20:00', '09:00')).toBe(false);
      expect(isWithinQuietHours('14:00', '20:00', '09:00')).toBe(false);
      expect(isWithinQuietHours('19:59', '20:00', '09:00')).toBe(false);
    });

    it('handles same-day quiet hours window', () => {
      expect(isWithinQuietHours('14:30', '13:00', '15:00')).toBe(true);
      expect(isWithinQuietHours('12:59', '13:00', '15:00')).toBe(false);
      expect(isWithinQuietHours('15:01', '13:00', '15:00')).toBe(false);
    });
  });

  describe('getReminderContentMeta', () => {
    it('generates appropriate subjects and tone across offsets', () => {
      const upcoming = getReminderContentMeta({
        offsetDays: -3,
        campaignName: 'Summer Launch',
        stageName: 'Advance',
        amountFormatted: '₹50,000',
        daysDiff: -3,
      });
      expect(upcoming.tone).toBe('friendly');
      expect(upcoming.subject).toContain('Upcoming Payment:');

      const dueToday = getReminderContentMeta({
        offsetDays: 0,
        campaignName: 'Summer Launch',
        stageName: 'Advance',
        amountFormatted: '₹50,000',
        daysDiff: 0,
      });
      expect(dueToday.tone).toBe('due');
      expect(dueToday.subject).toContain('Payment Due Today:');

      const finalNotice = getReminderContentMeta({
        offsetDays: 14,
        campaignName: 'Summer Launch',
        stageName: 'Advance',
        amountFormatted: '₹50,000',
        daysDiff: 14,
      });
      expect(finalNotice.tone).toBe('final');
      expect(finalNotice.subject).toContain('FINAL NOTICE');
    });
  });
});

