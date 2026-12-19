import { getDaysDiff } from '@/lib/reminder-engine';
import { roundHalfUpPaise } from '@/lib/invoice-math';

/**
 * Brand Payment Reliability Score remains hidden behind this feature flag
 * until sufficient verified payment history exists across creators.
 */
export const BRAND_RELIABILITY_SCORE_ENABLED = false;

export interface BrandPaymentRecord {
  brandId: string;
  brandName: string;
  dueDate: string; // YYYY-MM-DD
  paidDate: string; // YYYY-MM-DD
}

export interface OverdueAgingRecord {
  dueDate: string; // YYYY-MM-DD
  remainingPaise: number;
  status: string;
}

export interface YearlyIncomeRow {
  invoiceNumber: string;
  issueDate: string;
  brandName: string;
  subtotalPaise: number;
  gstPaise: number;
  tdsRate: number;
  tdsPaise: number;
  netPayablePaise: number;
  status: string;
}

export interface OverdueAgingBuckets {
  days0to7Paise: number;
  days8to14Paise: number;
  days15to30Paise: number;
  days31PlusPaise: number;
  totalOverduePaise: number;
}

/**
 * Computes average days relative to due date (positive = late, 0 = on time, negative = early).
 */
export function computeAverageDaysToPayByBrand(records: BrandPaymentRecord[]) {
  const byBrand = new Map<
    string,
    { brandId: string; brandName: string; totalDiff: number; count: number }
  >();

  for (const rec of records) {
    const diff = getDaysDiff(rec.paidDate, rec.dueDate);
    const existing = byBrand.get(rec.brandId) || {
      brandId: rec.brandId,
      brandName: rec.brandName,
      totalDiff: 0,
      count: 0,
    };
    existing.totalDiff += diff;
    existing.count += 1;
    byBrand.set(rec.brandId, existing);
  }

  return Array.from(byBrand.values()).map((entry) => ({
    brandId: entry.brandId,
    brandName: entry.brandName,
    paymentCount: entry.count,
    averageDaysFromDue: Math.round((entry.totalDiff / entry.count) * 10) / 10,
  }));
}

/**
 * Buckets unpaid overdue amounts into aging bands (0-7, 8-14, 15-30, 31+ days overdue).
 */
export function computeOverdueAgingBuckets(
  items: OverdueAgingRecord[],
  today: string
): OverdueAgingBuckets {
  const buckets: OverdueAgingBuckets = {
    days0to7Paise: 0,
    days8to14Paise: 0,
    days15to30Paise: 0,
    days31PlusPaise: 0,
    totalOverduePaise: 0,
  };

  for (const item of items) {
    if (item.status === 'paid' || item.remainingPaise <= 0) continue;
    const daysOverdue = getDaysDiff(today, item.dueDate);
    if (daysOverdue <= 0) continue;

    buckets.totalOverduePaise += item.remainingPaise;
    if (daysOverdue <= 7) {
      buckets.days0to7Paise += item.remainingPaise;
    } else if (daysOverdue <= 14) {
      buckets.days8to14Paise += item.remainingPaise;
    } else if (daysOverdue <= 30) {
      buckets.days15to30Paise += item.remainingPaise;
    } else {
      buckets.days31PlusPaise += item.remainingPaise;
    }
  }

  return buckets;
}

/**
 * Computes yearly base income, GST collected, TDS deducted, and net receivable for ITR summaries.
 */
export function computeYearlyIncomeAndTdsSummary(rows: YearlyIncomeRow[]) {
  let subtotalPaise = 0;
  let gstPaise = 0;
  let tdsPaise = 0;
  let netPayablePaise = 0;

  for (const r of rows) {
    subtotalPaise += r.subtotalPaise;
    gstPaise += r.gstPaise;
    tdsPaise += r.tdsPaise;
    netPayablePaise += r.netPayablePaise;
  }

  return {
    invoiceCount: rows.length,
    subtotalPaise: roundHalfUpPaise(subtotalPaise),
    gstPaise: roundHalfUpPaise(gstPaise),
    tdsPaise: roundHalfUpPaise(tdsPaise),
    netPayablePaise: roundHalfUpPaise(netPayablePaise),
  };
}

/**
 * Neutralizes CSV formula injection (Excel/Sheets DDE attacks) and escapes quotes.
 */
export function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\t\r ]+/, '');
  const safe = /^[=+\-@]/.test(trimmedStart) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Exports yearly income & TDS summary rows to a formula-safe CSV string.
 */
export function exportIncomeSummaryToCsv(rows: YearlyIncomeRow[]): string {
  const header = [
    'Invoice Number',
    'Issue Date',
    'Brand',
    'Base Amount (INR)',
    'GST (INR)',
    'TDS Rate (%)',
    'TDS Deducted (INR)',
    'Net Payable (INR)',
    'Status',
  ]
    .map(escapeCsvCell)
    .join(',');

  const lines = rows.map((r) =>
    [
      r.invoiceNumber,
      r.issueDate,
      r.brandName,
      (r.subtotalPaise / 100).toFixed(2),
      (r.gstPaise / 100).toFixed(2),
      r.tdsRate,
      (r.tdsPaise / 100).toFixed(2),
      (r.netPayablePaise / 100).toFixed(2),
      r.status,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header, ...lines].join('\n');
}
