import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Converts integer paise to Rupees (e.g., 12500000 paise -> 125000.00)
 */
export function paiseToRupees(paise: number | bigint): number {
  return Number(paise) / 100;
}

/**
 * Converts decimal Rupees to integer paise (e.g., 125000 -> 12500000)
 * Uses Math.round to avoid floating point precision artifacts.
 */
export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/**
 * Formats an amount in paise to Indian Rupee representation (e.g., ₹1,25,000)
 */
export function formatINR(paise: number | bigint, includeDecimals = false): string {
  const rupees = paiseToRupees(paise);
  const formatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: includeDecimals ? 2 : 0,
    maximumFractionDigits: includeDecimals ? 2 : 0,
  });
  return formatter.format(rupees);
}

/**
 * Formats date into DD MMM YYYY (e.g. 03 Nov 2026) in specified timezone
 */
export function formatDate(
  dateStringOrDate: string | Date,
  timeZone = 'Asia/Kolkata'
): string {
  try {
    const date = typeof dateStringOrDate === 'string' ? new Date(dateStringOrDate) : dateStringOrDate;
    if (isNaN(date.getTime())) return '-';

    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone,
    }).format(date);
  } catch {
    return '-';
  }
}

/**
 * Sanitize user input to prevent XSS / malicious tags
 */
export function sanitizeText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Converts paise to Indian Rupee Words (e.g. INR One Lakh Twenty Five Thousand Only)
 * Preserves non-zero paise accurately (e.g. INR One Hundred and Fifty Paise Only).
 */
export function amountInWordsINR(paise: number | bigint): string {
  const totalPaise = Math.max(0, Math.round(Number(paise)));
  const rupees = Math.floor(totalPaise / 100);
  const remainingPaise = totalPaise % 100;
  if (rupees === 0 && remainingPaise === 0) return 'INR Zero Only';

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertTwoDigits(n: number): string {
    if (n < 20) return ones[n];
    const unit = n % 10;
    return `${tens[Math.floor(n / 10)]}${unit ? ' ' + ones[unit] : ''}`;
  }

  function convertThreeDigits(n: number): string {
    const hundred = Math.floor(n / 100);
    const remainder = n % 100;
    const parts: string[] = [];
    if (hundred > 0) parts.push(`${ones[hundred]} Hundred`);
    if (remainder > 0) parts.push(convertTwoDigits(remainder));
    return parts.join(' ');
  }

  let num = rupees;
  const parts: string[] = [];

  const crores = Math.floor(num / 10000000);
  if (crores > 0) {
    parts.push(`${convertThreeDigits(crores)} Crore`);
    num %= 10000000;
  }

  const lakhs = Math.floor(num / 100000);
  if (lakhs > 0) {
    parts.push(`${convertTwoDigits(lakhs)} Lakh`);
    num %= 100000;
  }

  const thousands = Math.floor(num / 1000);
  if (thousands > 0) {
    parts.push(`${convertTwoDigits(thousands)} Thousand`);
    num %= 1000;
  }

  if (num > 0) {
    parts.push(convertThreeDigits(num));
  }

  const rupeeWords = parts.join(' ');
  if (remainingPaise > 0) {
    const paiseWords = `${convertTwoDigits(remainingPaise)} Paise`;
    if (rupeeWords) {
      return `INR ${rupeeWords} and ${paiseWords} Only`;
    }
    return `INR ${paiseWords} Only`;
  }

  return `INR ${rupeeWords} Only`;
}

