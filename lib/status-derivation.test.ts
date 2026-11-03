import { describe, it, expect } from 'vitest';
import {
  deriveMilestoneStatus,
  deriveDealStatus,
} from './status-derivation';

describe('Milestone Status Derivation', () => {
  const today = '2026-11-03';

  it('derives paid status when fully paid', () => {
    const status = deriveMilestoneStatus(
      {
        amount_paise: 5000000,
        paid_amount_paise: 5000000,
        due_date: '2026-11-01',
      },
      today
    );
    expect(status).toBe('paid');
  });

  it('derives partially_paid when amount is greater than 0 but less than total', () => {
    const status = deriveMilestoneStatus(
      {
        amount_paise: 5000000,
        paid_amount_paise: 2500000,
        due_date: '2026-11-01',
      },
      today
    );
    expect(status).toBe('partially_paid');
  });

  it('derives overdue when unpaid and due date is past today', () => {
    const status = deriveMilestoneStatus(
      {
        amount_paise: 5000000,
        paid_amount_paise: 0,
        due_date: '2026-11-01', // in the past relative to 2026-11-03
      },
      today
    );
    expect(status).toBe('overdue');
  });

  it('derives pending when unpaid and due date is today or in future', () => {
    const statusToday = deriveMilestoneStatus(
      {
        amount_paise: 5000000,
        paid_amount_paise: 0,
        due_date: '2026-11-03',
      },
      today
    );
    expect(statusToday).toBe('pending');

    const statusFuture = deriveMilestoneStatus(
      {
        amount_paise: 5000000,
        paid_amount_paise: 0,
        due_date: '2026-11-15',
      },
      today
    );
    expect(statusFuture).toBe('pending');
  });

  it('prioritizes disputed flag over payment or dates', () => {
    const status = deriveMilestoneStatus(
      {
        amount_paise: 5000000,
        paid_amount_paise: 0,
        due_date: '2026-11-01',
        is_disputed: true,
      },
      today
    );
    expect(status).toBe('disputed');
  });
});

describe('Deal Status Derivation', () => {
  const today = '2026-11-03';

  it('derives paid when all milestones are paid', () => {
    const status = deriveDealStatus(
      {
        milestones: [
          { status: 'paid', amount_paise: 5000000, paid_amount_paise: 5000000, due_date: '2026-10-15' },
          { status: 'paid', amount_paise: 5000000, paid_amount_paise: 5000000, due_date: '2026-11-01' },
        ],
      },
      'pending',
      today
    );
    expect(status).toBe('paid');
  });

  it('derives disputed if any milestone is disputed', () => {
    const status = deriveDealStatus(
      {
        milestones: [
          { status: 'paid', amount_paise: 5000000, paid_amount_paise: 5000000, due_date: '2026-10-15' },
          { status: 'disputed', amount_paise: 5000000, paid_amount_paise: 0, due_date: '2026-11-01' },
        ],
      },
      'pending',
      today
    );
    expect(status).toBe('disputed');
  });

  it('derives overdue when any unpaid milestone is past due date', () => {
    const status = deriveDealStatus(
      {
        milestones: [
          { status: 'paid', amount_paise: 5000000, paid_amount_paise: 5000000, due_date: '2026-10-15' },
          { status: 'pending', amount_paise: 5000000, paid_amount_paise: 0, due_date: '2026-10-30' }, // overdue!
        ],
      },
      'pending',
      today
    );
    expect(status).toBe('overdue');
  });

  it('derives partially_paid when advance is paid and remainder is future pending', () => {
    const status = deriveDealStatus(
      {
        milestones: [
          { status: 'paid', amount_paise: 5000000, paid_amount_paise: 5000000, due_date: '2026-10-15' },
          { status: 'pending', amount_paise: 5000000, paid_amount_paise: 0, due_date: '2026-11-20' }, // future
        ],
      },
      'pending',
      today
    );
    expect(status).toBe('partially_paid');
  });
});
