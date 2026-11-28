'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getVerifiedAdminContext, assertFreshMfaForSensitiveAction } from '@/lib/security/admin-guard';
import { logAuditEvent } from '@/lib/audit';
import {
  recordBreachIncident,
  updateBreachIncident,
  type BreachSeverity,
  type BreachStatus,
} from '@/lib/dpdp/breach-register';

const recordBreachSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters.').max(150),
  severity: z.enum(['SEV-1', 'SEV-2', 'SEV-3', 'SEV-4']),
  affectedUserCount: z.number().int().nonnegative().default(0),
  affectedDataCategories: z.array(z.string().trim().min(1)).min(1, 'Select at least one data category.'),
  rootCause: z.string().trim().max(1000).optional(),
  containmentActions: z.string().trim().max(1000).optional(),
  decisions: z.string().trim().max(1000).optional(),
  isDrill: z.boolean().default(false),
});

const updateBreachSchema = z.object({
  id: z.string().uuid('Invalid breach incident ID.'),
  status: z.enum(['investigating', 'contained', 'resolved', 'closed']).optional(),
  containedAt: z.string().datetime().nullable().optional(),
  affectedUserCount: z.number().int().nonnegative().optional(),
  affectedDataCategories: z.array(z.string()).optional(),
  rootCause: z.string().trim().max(1000).optional(),
  containmentActions: z.string().trim().max(1000).optional(),
  decisions: z.string().trim().max(1000).optional(),
});

export async function recordBreachIncidentAction(formData: unknown) {
  const adminContext = await getVerifiedAdminContext();
  await assertFreshMfaForSensitiveAction();

  const parsed = recordBreachSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid incident payload.',
    };
  }

  try {
    const incident = await recordBreachIncident({
      title: parsed.data.title,
      severity: parsed.data.severity as BreachSeverity,
      affectedUserCount: parsed.data.affectedUserCount,
      affectedDataCategories: parsed.data.affectedDataCategories,
      rootCause: parsed.data.rootCause,
      containmentActions: parsed.data.containmentActions,
      decisions: parsed.data.decisions,
      isDrill: parsed.data.isDrill,
    });

    await logAuditEvent({
      userId: adminContext.user.id,
      action: 'admin_breach_incident',
      entityType: 'system',
      entityId: incident.id,
      metadata: {
        action: 'record_breach_incident',
        incidentCode: incident.incident_code,
        severity: incident.severity,
        isDrill: incident.is_drill,
      },
    });

    revalidatePath('/admin/breach-register');
    return { success: true, incident };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to register breach incident.';
    return { success: false, error: message };
  }
}

export async function updateBreachIncidentAction(formData: unknown) {
  const adminContext = await getVerifiedAdminContext();
  await assertFreshMfaForSensitiveAction();

  const parsed = updateBreachSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid update parameters.',
    };
  }

  try {
    const updated = await updateBreachIncident({
      id: parsed.data.id,
      status: parsed.data.status as BreachStatus | undefined,
      containedAt: parsed.data.containedAt,
      affectedUserCount: parsed.data.affectedUserCount,
      affectedDataCategories: parsed.data.affectedDataCategories,
      rootCause: parsed.data.rootCause,
      containmentActions: parsed.data.containmentActions,
      decisions: parsed.data.decisions,
    });

    await logAuditEvent({
      userId: adminContext.user.id,
      action: 'admin_breach_incident',
      entityType: 'system',
      entityId: updated.id,
      metadata: {
        action: 'update_breach_incident',
        incidentCode: updated.incident_code,
        status: updated.status,
      },
    });

    revalidatePath('/admin/breach-register');
    return { success: true, incident: updated };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update breach incident.';
    return { success: false, error: message };
  }
}
