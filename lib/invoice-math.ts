import QRCode from 'qrcode';

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unit_price_paise: number;
  amount_paise: number;
}

export interface InvoiceTotals {
  subtotal_paise: number;
  gst_rate: number;
  tax_paise: number;
  total_paise: number;
  tds_rate: number;
  tds_paise: number;
  expected_payout_paise: number;
  cgst_paise: number;
  sgst_paise: number;
  igst_paise: number;
  is_intra_state: boolean;
}

export interface InvoiceDocumentType {
  type: 'TAX_INVOICE' | 'BILL_OF_SUPPLY';
  label: 'TAX INVOICE' | 'BILL OF SUPPLY';
  isTaxInvoice: boolean;
  footerText: string;
}

/**
 * Deterministic round-half-up to integer paise.
 * Avoids floating-point artifacts such as Math.round(1.005 * 100) === 100.
 */
export function roundHalfUpPaise(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  return sign * Math.floor(Math.abs(value) + 0.5 + 1e-9);
}

/**
 * Determines whether an invoice must be issued as a GST TAX INVOICE
 * or a BILL OF SUPPLY (when creator has no GSTIN or GST rate is 0%).
 */
export function getInvoiceDocumentType(params: {
  creatorGstin?: string | null;
  gstRate: number;
}): InvoiceDocumentType {
  const hasGstin = Boolean(params.creatorGstin && params.creatorGstin.trim().length > 0);
  const isTaxInvoice = hasGstin && params.gstRate > 0;

  if (isTaxInvoice) {
    return {
      type: 'TAX_INVOICE',
      label: 'TAX INVOICE',
      isTaxInvoice: true,
      footerText: 'This is a computer-generated tax invoice. No signature required.',
    };
  }

  return {
    type: 'BILL_OF_SUPPLY',
    label: 'BILL OF SUPPLY',
    isTaxInvoice: false,
    footerText: 'This is a computer-generated bill of supply. No signature required.',
  };
}

/**
 * Splits a deal total (in integer paise) across percentage weights so that
 * the resulting milestone amounts ALWAYS sum exactly to totalPaise.
 * Distributes any rounding remainder to the final milestone.
 */
export function splitDealIntoMilestones(
  totalPaise: number,
  percentages: number[]
): number[] {
  const safeTotal = Math.max(0, roundHalfUpPaise(totalPaise));
  if (percentages.length === 0) return [];
  if (percentages.length === 1) return [safeTotal];

  const amounts: number[] = [];
  let allocated = 0;

  for (let i = 0; i < percentages.length - 1; i++) {
    const share = roundHalfUpPaise((safeTotal * percentages[i]) / 100);
    amounts.push(share);
    allocated += share;
  }

  amounts.push(Math.max(0, safeTotal - allocated));
  return amounts;
}

/**
 * Calculates complete Indian GST, TDS, and expected payout totals.
 * - Uses integer paise precision with round-half-up.
 * - GST is computed on the taxable subtotal (base).
 * - TDS is computed strictly on the taxable subtotal (base), never on GST.
 * - If creatorGstin is explicitly provided as empty/null, effective GST rate is forced to 0.
 */
export function calculateInvoiceTotals(params: {
  lineItems: InvoiceLineItem[];
  gstRate: number; // e.g. 18 or 0
  tdsRate: number; // e.g. 10, 1, 2, or 0
  isIntraState?: boolean; // true = CGST 9% + SGST 9%, false = IGST 18%
  creatorGstin?: string | null;
}): InvoiceTotals {
  const { lineItems, gstRate, tdsRate, isIntraState = false, creatorGstin } = params;

  const hasExplicitGstinParam = creatorGstin !== undefined;
  const effectiveGstRate =
    hasExplicitGstinParam && (!creatorGstin || creatorGstin.trim().length === 0)
      ? 0
      : Math.max(0, gstRate || 0);
  const effectiveTdsRate = Math.max(0, tdsRate || 0);

  // 1. Subtotal = sum of all line item amounts in paise
  const subtotal_paise = lineItems.reduce(
    (acc, item) => acc + roundHalfUpPaise(item.amount_paise || 0),
    0
  );

  // 2. GST Calculation (half-up rounding to integer paise)
  const tax_paise =
    effectiveGstRate > 0 ? roundHalfUpPaise((subtotal_paise * effectiveGstRate) / 100) : 0;
  const total_paise = subtotal_paise + tax_paise;

  // Split tax for Intra-state vs Inter-state (exact sum: cgst + sgst === tax_paise)
  let cgst_paise = 0;
  let sgst_paise = 0;
  let igst_paise = 0;

  if (tax_paise > 0) {
    if (isIntraState) {
      cgst_paise = roundHalfUpPaise(tax_paise / 2);
      sgst_paise = tax_paise - cgst_paise;
    } else {
      igst_paise = tax_paise;
    }
  }

  // 3. TDS Calculation (CBDT Circular 23/2017: TDS on base subtotal, NOT on GST)
  const tds_paise =
    effectiveTdsRate > 0 ? roundHalfUpPaise((subtotal_paise * effectiveTdsRate) / 100) : 0;
  const expected_payout_paise = Math.max(0, total_paise - tds_paise);

  return {
    subtotal_paise,
    gst_rate: effectiveGstRate,
    tax_paise,
    total_paise,
    tds_rate: effectiveTdsRate,
    tds_paise,
    expected_payout_paise,
    cgst_paise,
    sgst_paise,
    igst_paise,
    is_intra_state: isIntraState,
  };
}

/**
 * Generates an NPCI-compliant UPI Intent payment URL
 * upi://pay?pa=<upi_id>&pn=<payee_name>&am=<amount_in_rupees>&cu=INR&tn=<note>
 */
export function generateUpiPaymentUrl(params: {
  upiId: string;
  payeeName: string;
  amountPaise: number;
  invoiceNumber: string;
}): string {
  const { upiId, payeeName, amountPaise, invoiceNumber } = params;
  const amountRupees = (amountPaise / 100).toFixed(2);
  const cleanUpi = upiId.trim();
  const cleanName = encodeURIComponent(payeeName.trim());
  const note = encodeURIComponent(`Invoice ${invoiceNumber}`);

  return `upi://pay?pa=${cleanUpi}&pn=${cleanName}&am=${amountRupees}&cu=INR&tn=${note}`;
}

/**
 * Generates a base64 Data URL for a scannable UPI QR code
 */
export async function generateUpiQrCodeDataUrl(upiUrl: string): Promise<string> {
  return QRCode.toDataURL(upiUrl, {
    margin: 1,
    width: 256,
    color: {
      dark: '#18181b', // zinc-900
      light: '#ffffff',
    },
    errorCorrectionLevel: 'M',
  });
}

/**
 * Generates the next sequential invoice number for a user
 * Format: INV-{YEAR}-{SEQUENCE:03d} (e.g. INV-2026-001)
 */
export function generateNextInvoiceNumber(
  existingInvoiceNumbers: string[],
  year: number = new Date().getFullYear()
): string {
  const prefix = `INV-${year}-`;
  let maxSeq = 0;

  for (const num of existingInvoiceNumbers) {
    if (num && num.startsWith(prefix)) {
      const seqStr = num.slice(prefix.length);
      const parsed = parseInt(seqStr, 10);
      if (!isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  const nextSeq = maxSeq + 1;
  const padded = nextSeq.toString().padStart(3, '0');
  return `${prefix}${padded}`;
}

