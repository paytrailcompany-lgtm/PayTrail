import { z } from 'zod';
import { rupeesToPaise, paiseToRupees } from '../utils';
import type { MilestoneLabel } from '../types/database';

export const MILESTONE_LABELS = [
  { value: 'advance', label: 'Advance Payment', defaultDescription: 'Due before production begins' },
  { value: 'on_posting', label: 'On-Posting', defaultDescription: 'Due when content goes live' },
  { value: 'on_completion', label: 'On-Completion', defaultDescription: 'Due after campaign analytics / final wrap-up' },
  { value: 'custom', label: 'Custom Stage', defaultDescription: 'Custom agreed milestone' },
] as const;

export const MILESTONE_PRESETS = [
  {
    id: '50_50',
    name: '50% Advance / 50% On-Posting',
    description: 'Most popular for Indian creator brand deals',
    splits: [
      { label: 'advance' as MilestoneLabel, percent: 50, daysOffset: 0 },
      { label: 'on_posting' as MilestoneLabel, percent: 50, daysOffset: 15 },
    ],
  },
  {
    id: '30_40_30',
    name: '30% Advance / 40% On-Posting / 30% Completion',
    description: 'Standard for high-value multi-deliverable campaigns',
    splits: [
      { label: 'advance' as MilestoneLabel, percent: 30, daysOffset: 0 },
      { label: 'on_posting' as MilestoneLabel, percent: 40, daysOffset: 15 },
      { label: 'on_completion' as MilestoneLabel, percent: 30, daysOffset: 30 },
    ],
  },
  {
    id: '100_advance',
    name: '100% Advance',
    description: 'Immediate payment before content creation',
    splits: [{ label: 'advance' as MilestoneLabel, percent: 100, daysOffset: 0 }],
  },
  {
    id: '100_completion',
    name: '100% On-Completion',
    description: 'Full payment post-campaign (standard agency terms)',
    splits: [{ label: 'on_completion' as MilestoneLabel, percent: 100, daysOffset: 30 }],
  },
];

export const singleMilestoneSchema = z
  .object({
    id: z.string().uuid().optional(),
    label: z.enum(['advance', 'on_posting', 'on_completion', 'custom'] as const, {
      message: 'Please choose a valid milestone label',
    }),
    customLabel: z.string().trim().max(100).optional().or(z.literal('')),
    amountRupees: z
      .coerce
      .number({ message: 'Milestone amount must be a number' })
      .positive('Milestone amount must be greater than ₹0')
      .max(100_000_000, 'Milestone amount is too large')
      .refine((v) => Number.isFinite(v), { message: 'Invalid milestone amount' }),
    dueDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be in YYYY-MM-DD format'),
    status: z
      .enum(['pending', 'partially_paid', 'overdue', 'paid', 'disputed'] as const)
      .default('pending'),
  })
  .strict();

export type SingleMilestoneInput = z.infer<typeof singleMilestoneSchema>;

export const dealMilestonesSchema = z
  .object({
    dealId: z.string().uuid('Invalid Deal ID'),
    dealTotalPaise: z.number().int().positive(),
    milestones: z
      .array(singleMilestoneSchema)
      .min(1, 'A deal must have at least one payment milestone')
      .max(20, 'Maximum 20 milestones per deal'),
  })
  .strict()
  .superRefine((data, ctx) => {
  const sumPaise = data.milestones.reduce(
    (sum, m) => sum + rupeesToPaise(m.amountRupees),
    0
  );
  if (sumPaise !== data.dealTotalPaise) {
    const diffPaise = data.dealTotalPaise - sumPaise;
    const diffRupees = paiseToRupees(Math.abs(diffPaise));
    const direction = diffPaise > 0 ? 'under' : 'over';
    ctx.addIssue({
      code: 'custom',
      message: `The sum of milestone amounts (₹${paiseToRupees(sumPaise).toLocaleString('en-IN')}) does not match the deal total (₹${paiseToRupees(data.dealTotalPaise).toLocaleString('en-IN')}). It is ${direction} by ₹${diffRupees.toLocaleString('en-IN')}.`,
      path: ['milestones'],
    });
  }
});

export type DealMilestonesInput = z.infer<typeof dealMilestonesSchema>;

/**
 * Calculates preset milestone splits for a total deal amount and base deal date
 */
export function calculateMilestonePreset(
  presetId: string,
  totalAmountPaise: number,
  baseDate: string = new Date().toISOString().split('T')[0]
): SingleMilestoneInput[] {
  const preset = MILESTONE_PRESETS.find((p) => p.id === presetId) || MILESTONE_PRESETS[0];
  const totalRupees = paiseToRupees(totalAmountPaise);

  let allocatedRupees = 0;
  const result: SingleMilestoneInput[] = [];

  const baseDateTime = new Date(baseDate);

  preset.splits.forEach((split, index) => {
    // For the last milestone, allocate the exact remainder to prevent rounding mismatch
    const isLast = index === preset.splits.length - 1;
    const amountRupees = isLast
      ? Math.round((totalRupees - allocatedRupees) * 100) / 100
      : Math.round(((totalRupees * split.percent) / 100) * 100) / 100;

    allocatedRupees += amountRupees;

    // Calculate due date based on days offset
    const dueDateObj = new Date(baseDateTime);
    dueDateObj.setDate(dueDateObj.getDate() + split.daysOffset);
    const dueDate = dueDateObj.toISOString().split('T')[0];

    result.push({
      label: split.label,
      customLabel: '',
      amountRupees,
      dueDate,
      status: 'pending',
    });
  });

  return result;
}
