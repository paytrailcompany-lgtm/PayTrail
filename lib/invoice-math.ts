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

/**
 * Calculates complete Indian GST, TDS, and expected payout totals
 */
export function calculateInvoiceTotals(params: {
  lineItems: InvoiceLineItem[];
  gstRate: number; // e.g. 18 or 0
  tdsRate: number; // e.g. 10, 1, 2, or 0
  isIntraState?: boolean; // true = CGST 9% + SGST 9%, false = IGST 18%
}): InvoiceTotals {
  const { lineItems, gstRate, tdsRate, isIntraState = false } = params;

  // 1. Subtotal = sum of all line item amounts in paise
  const subtotal_paise = lineItems.reduce((acc, item) => acc + (item.amount_paise || 0), 0);

  // 2. GST Calculation
  const tax_paise = gstRate > 0 ? Math.round(subtotal_paise * (gstRate / 100)) : 0;
  const total_paise = subtotal_paise + tax_paise;

  // Split tax for Intra-state vs Inter-state
  let cgst_paise = 0;
  let sgst_paise = 0;
  let igst_paise = 0;

  if (tax_paise > 0) {
    if (isIntraState) {
      cgst_paise = Math.round(tax_paise / 2);
      sgst_paise = tax_paise - cgst_paise;
    } else {
      igst_paise = tax_paise;
    }
  }

  // 3. TDS Calculation (CBDT rules: TDS is deducted on taxable subtotal, NOT on GST)
  const tds_paise = tdsRate > 0 ? Math.round(subtotal_paise * (tdsRate / 100)) : 0;
  const expected_payout_paise = Math.max(0, total_paise - tds_paise);

  return {
    subtotal_paise,
    gst_rate: gstRate,
    tax_paise,
    total_paise,
    tds_rate: tdsRate,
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

