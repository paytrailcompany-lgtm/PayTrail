import { z } from 'zod';

export const invoiceLineItemSchema = z
  .object({
    id: z.string().min(1, { message: 'Line item ID is required' }).max(64),
    description: z.string().trim().min(1, { message: 'Item description is required' }).max(250),
    quantity: z.number().int().min(1, { message: 'Quantity must be at least 1' }).max(10000),
    unit_price_rupees: z
      .number()
      .min(0, { message: 'Unit price cannot be negative' })
      .max(100_000_000, { message: 'Unit price is too large' })
      .refine((v) => Number.isFinite(v), { message: 'Invalid unit price' }),
  })
  .strict();

export const invoiceFormSchema = z
  .object({
    deal_id: z.string().uuid({ message: 'A valid deal must be selected' }),
    milestone_id: z.string().uuid().nullable().optional(),
    invoice_number: z
      .string()
      .trim()
      .min(3, { message: 'Invoice number must be at least 3 characters' })
      .max(50, { message: 'Invoice number cannot exceed 50 characters' }),
    issue_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Issue date must be in YYYY-MM-DD format' }),
    due_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Due date must be in YYYY-MM-DD format' }),
    gst_rate: z
      .number()
      .min(0, { message: 'GST rate cannot be negative' })
      .max(28, { message: 'GST rate cannot exceed 28%' })
      .refine((v) => Number.isFinite(v), { message: 'Invalid GST rate' }),
    tds_rate: z
      .number()
      .min(0, { message: 'TDS rate cannot be negative' })
      .max(30, { message: 'TDS rate cannot exceed 30%' })
      .refine((v) => Number.isFinite(v), { message: 'Invalid TDS rate' }),
    is_intra_state: z.boolean().default(false),
    line_items: z
      .array(invoiceLineItemSchema)
      .min(1, { message: 'At least one line item is required' })
      .max(50, { message: 'Maximum 50 line items allowed' }),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.issue_date && data.due_date && data.due_date < data.issue_date) {
      ctx.addIssue({
        code: 'custom',
        message: 'Payment due date cannot be earlier than invoice issue date',
        path: ['due_date'],
      });
    }
  });

export type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;
export type InvoiceLineItemForm = z.infer<typeof invoiceLineItemSchema>;

export const INVOICE_STATUS_VALUES = ['draft', 'sent', 'paid', 'overdue', 'cancelled'] as const;

export const invoiceStatusEnum = z.enum(INVOICE_STATUS_VALUES, {
  message: 'Invalid invoice status',
});

export const invoiceStatusSchema = z
  .object({
    status: invoiceStatusEnum,
  })
  .strict();

