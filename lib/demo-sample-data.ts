export interface DemoDealRecord {
  id: string;
  brandName: string;
  code: string;
  campaignTitle: string;
  deliverables: string;
  status: 'paid' | 'pending' | 'overdue';
  amountPaise: number;
  statusNote: string;
  heroLabel: string;
  badgeLabel: 'PAID' | 'DUE' | 'LATE';
}

/**
 * Single source of truth for landing page demo dashboard data.
 * All displayed KPI totals are derived directly from this array so numbers always reconcile.
 */
export const DEMO_SAMPLE_DEALS: DemoDealRecord[] = [
  {
    id: 'aura',
    brandName: 'Aura Audio',
    code: '#AURA-2026',
    campaignTitle: 'Studio Headphone Review',
    deliverables: '1x YouTube Video + 2x Shorts',
    status: 'paid',
    amountPaise: 15000000, // ₹1,50,000
    statusNote: 'Settled via UPI',
    heroLabel: 'GST invoice + UPI QR settled',
    badgeLabel: 'PAID',
  },
  {
    id: 'nova',
    brandName: 'Nova Skincare',
    code: '#NOVA-882',
    campaignTitle: 'Hydrating Serum Launch',
    deliverables: 'Milestone 2 (50% Balance due in 2 days)',
    status: 'pending',
    amountPaise: 10000000, // ₹1,00,000
    statusNote: 'Due: Nov 5, 2026',
    heroLabel: 'WhatsApp reminder read',
    badgeLabel: 'DUE',
  },
  {
    id: 'zenith',
    brandName: 'Zenith Living',
    code: '#ZEN-441',
    campaignTitle: 'Home Workspace UGC',
    deliverables: '4 days overdue',
    status: 'overdue',
    amountPaise: 7500000, // ₹75,000
    statusNote: 'Auto-chaser active',
    heroLabel: '4 days overdue • Auto-follow-up active',
    badgeLabel: 'LATE',
  },
];

export function computeDemoDashboardSummary(deals: DemoDealRecord[] = DEMO_SAMPLE_DEALS) {
  let collectedPaise = 0;
  let outstandingPaise = 0;
  let overduePaise = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  for (const deal of deals) {
    if (deal.status === 'paid') {
      collectedPaise += deal.amountPaise;
    } else if (deal.status === 'pending') {
      outstandingPaise += deal.amountPaise;
      pendingCount += 1;
    } else if (deal.status === 'overdue') {
      outstandingPaise += deal.amountPaise;
      overduePaise += deal.amountPaise;
      overdueCount += 1;
    }
  }

  return {
    totalDeals: deals.length,
    collectedPaise,
    outstandingPaise,
    overduePaise,
    pendingCount,
    overdueCount,
  };
}
