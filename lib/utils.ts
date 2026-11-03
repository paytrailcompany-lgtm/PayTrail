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
