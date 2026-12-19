import { z } from 'zod';

/**
 * Checks whether an Indian creator's annual aggregate turnover is approaching
 * or above the standard GST registration threshold for service providers.
 *
 * IMPORTANT: General estimate only — NOT tax or legal advice.
 * Thresholds differ for special-category states (₹10L) vs standard states (₹20L)
 * and goods vs services. Always verify with a qualified Chartered Accountant (CA).
 */
export const GST_SERVICE_THRESHOLD_STANDARD_INR = 2000000; // ₹20 lakh
export const GST_SERVICE_THRESHOLD_SPECIAL_INR = 1000000; // ₹10 lakh

export interface GstThresholdResult {
  annualTurnoverINR: number;
  thresholdINR: number;
  percentOfThreshold: number;
  status: 'below' | 'approaching' | 'above';
  message: string;
  disclaimer: string;
}

export function checkGstRegistrationThreshold(params: {
  annualTurnoverINR: number;
  isSpecialCategoryState?: boolean;
}): GstThresholdResult {
  const turnover = Math.max(0, Number(params.annualTurnoverINR) || 0);
  const thresholdINR = params.isSpecialCategoryState
    ? GST_SERVICE_THRESHOLD_SPECIAL_INR
    : GST_SERVICE_THRESHOLD_STANDARD_INR;

  const percentOfThreshold = Math.round((turnover / thresholdINR) * 100);
  let status: GstThresholdResult['status'] = 'below';
  let message =
    'Your entered turnover is below the standard service threshold. You may generally issue a Bill of Supply if unregistered.';

  if (turnover >= thresholdINR) {
    status = 'above';
    message =
      'Your entered turnover meets or exceeds the threshold. Consult a CA about mandatory GST registration.';
  } else if (percentOfThreshold >= 80) {
    status = 'approaching';
    message =
      'You are at 80%+ of the threshold. Plan ahead with a CA before crossing the limit.';
  }

  return {
    annualTurnoverINR: turnover,
    thresholdINR,
    percentOfThreshold,
    status,
    message,
    disclaimer:
      'Estimate only — not tax or legal advice. Thresholds vary by state, nature of supply, and exemptions. Verify with a qualified CA.',
  };
}

export const npsFeedbackSchema = z.object({
  score: z.number().int().min(0).max(10),
  wouldMissMost: z.string().trim().max(500).optional(),
  cancelReason: z.string().trim().max(300).optional(),
  comment: z.string().trim().max(1000).optional(),
});

export type NpsFeedbackInput = z.infer<typeof npsFeedbackSchema>;
