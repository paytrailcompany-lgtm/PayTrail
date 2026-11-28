import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import {
  DEFAULT_REMINDER_STEPS,
  shouldTriggerReminder,
  selectBestContact,
  selectBestWhatsAppContact,
  isWithinQuietHours,
  getDaysDiff,
  type EngineMilestone,
  type EngineContact,
  type SentReminderRecord,
} from '@/lib/reminder-engine';
import { sendReminderEmail } from '@/lib/resend';
import { decrypt, safeDecryptBankDetails } from '@/lib/security/encryption';
import { sendSecurityAlert } from '@/lib/security/alerts';
import {
  sendWabaTemplateMessage,
  buildWabaTemplateParameters,
  type WabaTemplateKey,
} from '@/lib/whatsapp/business-client';
import { canAccessWhatsAppBusinessReminders, PRICING_PLANS, normalizePlanId } from '@/lib/plans';
import { constantTimeCompare } from '@/lib/security/constant-time';
import { logger } from '@/lib/logger';
import { triggerMilestoneReminderWorkflow } from '@/lib/conductor';
import { hashIdentifierForSuppression } from '@/lib/dpdp/hashing';
import type { Database } from '@/lib/types/database';

export const dynamic = 'force-dynamic';

/**
 * Scheduled Cron Worker for PayTrail automated reminders
 * Invoked by Vercel Cron or external scheduler
 */
export async function GET(request: NextRequest) {
  return handleCronRun(request);
}

export async function POST(request: NextRequest) {
  return handleCronRun(request);
}

async function handleCronRun(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('Authorization');

  // Verify Bearer token - FAIL CLOSED: reject immediately if CRON_SECRET is not set or token mismatch (constant-time compare)
  if (!cronSecret || !constantTimeCompare(authHeader || '', `Bearer ${cronSecret}`)) {
    return NextResponse.json(
      { error: 'Unauthorized: Missing or invalid cron authentication secret' },
      { status: 401 }
    );
  }

  // Use privileged service role client with server-only protection
  let supabase: ReturnType<typeof createServiceClient>;
  try {
    supabase = createServiceClient();
  } catch (err) {
    logger.error('Service role client initialization failed in reminder cron', err);
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === 'production'
            ? 'Service initialization failed'
            : err instanceof Error
              ? err.message
              : 'Service role client initialization failed',
      },
      { status: 500 }
    );
  }

  const today = new Date().toISOString().split('T')[0];
  let evaluated = 0;
  let sent = 0;
  let skipped = 0;
  const errors: string[] = [];

  try {
    // 1. Fetch active, unsettled milestones
    const { data: milestonesData, error: milestonesError } = await supabase
      .from('milestones')
      .select(`
        id,
        deal_id,
        label,
        custom_label,
        amount_paise,
        paid_amount_paise,
        due_date,
        status,
        whatsapp_enabled,
        reminder_channel,
        deals (
          id,
          user_id,
          brand_id,
          campaign_name,
          deliverables,
          status,
          brands (
            name
          )
        )
      `)
      .not('status', 'in', '("paid","disputed")');

    if (milestonesError) {
      logger.error('Database error querying milestones in reminder cron', milestonesError);
      return NextResponse.json(
        { error: 'Internal cron error querying milestones' },
        { status: 500 }
      );
    }

    interface ProfileRecord {
      full_name: string;
      business_name: string;
      upi_id: string;
      bank_details?: {
        account_number?: string;
        ifsc?: string;
        bank_name?: string;
        beneficiary_name?: string;
      } | null;
      plan?: string | null;
    }

    interface DealRecord {
      id: string;
      user_id: string;
      brand_id: string;
      campaign_name: string;
      deliverables: string;
      status: string;
      brands: { name: string } | null;
      profiles: ProfileRecord | null;
    }

    interface MilestoneRecord {
      id: string;
      deal_id: string;
      label: string;
      custom_label: string | null;
      amount_paise: number;
      paid_amount_paise: number;
      due_date: string;
      status: string;
      whatsapp_enabled?: boolean;
      reminder_channel?: 'email' | 'whatsapp' | 'email_whatsapp';
      deals: DealRecord | null;
    }

    const milestones = (milestonesData || []) as unknown as MilestoneRecord[];
    evaluated = milestones.length;

    // 2. Fetch all existing sent reminders for these milestones to ensure idempotency
    const milestoneIds = milestones.map((m) => m.id);
    let existingReminders: SentReminderRecord[] = [];

    if (milestoneIds.length > 0) {
      const { data: remData } = await supabase
        .from('reminders')
        .select('id, milestone_id, contact_id, scheduled_for, sent_at, status, template')
        .in('milestone_id', milestoneIds)
        .eq('status', 'sent');

      existingReminders = (remData || []) as SentReminderRecord[];
    }

    // 2b. Fetch active WABA connections and WhatsApp reminder logs
    const userIds = Array.from(
      new Set(milestones.map((m) => m.deals?.user_id).filter(Boolean))
    ) as string[];

    const wabaMap = new Map<string, {
      id: string;
      user_id: string;
      phone_number_id: string;
      waba_id: string;
      encrypted_access_token: string;
      connection_status: string;
      settings?: {
        auto_send?: boolean;
        fallback_to_email?: boolean;
        quiet_hours_start?: string;
        quiet_hours_end?: string;
      } | null;
    }>();
    const profilesMap = new Map<string, ProfileRecord>();
    if (userIds.length > 0) {
      const { data: wabaRows } = await supabase
        .from('creator_waba_connections')
        .select('*')
        .in('user_id', userIds)
        .eq('connection_status', 'connected');

      (wabaRows || []).forEach((row) => {
        wabaMap.set(row.user_id, row as unknown as NonNullable<ReturnType<typeof wabaMap.get>>);
      });

      const { data: profileRows } = await supabase
        .from('profiles')
        .select('id, full_name, business_name, upi_id, bank_details, plan')
        .in('id', userIds);

      (profileRows || []).forEach((row) => {
        profilesMap.set(row.id, row as unknown as ProfileRecord);
      });
    }

    let existingWaKeys = new Set<string>();
    if (milestoneIds.length > 0) {
      const { data: waLogsData } = await supabase
        .from('whatsapp_reminder_logs')
        .select('idempotency_key, status')
        .in('milestone_id', milestoneIds);

      existingWaKeys = new Set(
        (waLogsData || [])
          .filter((l) => l.status === 'sent' || l.status === 'queued')
          .map((l) => l.idempotency_key)
      );
    }

    const istFormatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const currentISTTime = istFormatter.format(new Date());
    let whatsappSent = 0;
    const userWaCountMap = new Map<string, number>();

    if (milestoneIds.length > 0) {
      const { data: remData } = await supabase
        .from('reminders')
        .select('id, milestone_id, contact_id, scheduled_for, sent_at, status, template')
        .in('milestone_id', milestoneIds)
        .eq('status', 'sent');

      existingReminders = (remData || []) as SentReminderRecord[];
    }

    // 3. Evaluate each milestone against the default reminder schedule
    for (const m of milestones) {
      const deal = m.deals;
      if (!deal || deal.status === 'paid' || deal.status === 'disputed') {
        skipped += 1;
        continue;
      }

      const creator = profilesMap.get(deal.user_id) || null;
      const engineMilestone: EngineMilestone = {
        id: m.id,
        deal_id: m.deal_id,
        label: m.label,
        custom_label: m.custom_label,
        amount_paise: m.amount_paise,
        paid_amount_paise: m.paid_amount_paise,
        due_date: m.due_date,
        status: m.status,
      };

      // Check each step in schedule
      for (const step of DEFAULT_REMINDER_STEPS) {
        const check = shouldTriggerReminder({
          milestone: engineMilestone,
          dealStatus: deal.status,
          today,
          step,
          existingReminders,
        });

        if (!check.shouldTrigger) {
          continue;
        }

        // Fetch brand contacts for this deal (filtering out opted-out contacts)
        const { data: contactsData } = await supabase
          .from('contacts')
          .select('id, brand_id, name, role, email, phone, is_opted_out')
          .eq('brand_id', deal.brand_id)
          .eq('user_id', deal.user_id)
          .eq('is_opted_out', false);

        const contacts = (contactsData || []) as EngineContact[];
        const recipient = selectBestContact(contacts);

        if (!recipient) {
          errors.push(
            `Milestone ${m.id} (${deal.campaign_name}): No valid brand contact found. Reminder skipped.`
          );
          skipped += 1;
          continue;
        }

        // DPDP Check: Verify recipient email against Global Suppression List
        const emailHash = hashIdentifierForSuppression(recipient.email);
        const { data: suppressedEmail } = await supabase
          .from('global_suppression_list')
          .select('id')
          .eq('identifier_hash', emailHash)
          .maybeSingle();

        if (suppressedEmail) {
          logger.info('Recipient email is globally suppressed under DPDP. Skipping reminder dispatch.', {
            milestoneId: m.id,
            emailHash,
          });
          skipped += 1;
          continue;
        }

        // Check for invoice reference
        const { data: invoice } = await supabase
          .from('invoices')
          .select('id, invoice_number, total_paise')
          .eq('deal_id', deal.id)
          .or(`milestone_id.eq.${m.id},milestone_id.is.null`)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const daysDiff = getDaysDiff(today, m.due_date);
        const milestoneChannel = m.reminder_channel || 'email_whatsapp';
        const waEnabled = m.whatsapp_enabled !== false;

        const shouldSendEmail =
          milestoneChannel === 'email' || milestoneChannel === 'email_whatsapp';
        const shouldSendWhatsApp =
          waEnabled && (milestoneChannel === 'whatsapp' || milestoneChannel === 'email_whatsapp');

        let emailSentInThisStep = false;

        // 1. Dispatch Email Reminder
        if (shouldSendEmail) {
          const sendResult = await sendReminderEmail({
            recipient: {
              name: recipient.name,
              email: recipient.email,
              role: recipient.role,
            },
            creator: {
              full_name: creator?.full_name || 'Creator',
              business_name: creator?.business_name || 'Creator Studio',
              upi_id: creator?.upi_id || '',
              bank_details: safeDecryptBankDetails(creator?.bank_details).value,
            },
            deal: {
              id: deal.id,
              campaign_name: deal.campaign_name,
              deliverables: deal.deliverables,
            },
            milestone: {
              id: m.id,
              label: m.label,
              custom_label: m.custom_label,
              amount_paise: m.amount_paise,
              due_date: m.due_date,
              daysDiff,
            },
            invoice: invoice || null,
            offsetDays: step.offset_days,
          });

          // Record reminder log
          await supabase.from('reminders').insert({
            user_id: deal.user_id,
            milestone_id: m.id,
            contact_id: recipient.id,
            channel: 'email',
            template: step.template_id,
            scheduled_for: today,
            sent_at: sendResult.success ? new Date().toISOString() : null,
            status: sendResult.success ? 'sent' : 'failed',
            error: sendResult.error || null,
          });

          if (sendResult.success) {
            sent += 1;
            emailSentInThisStep = true;
            // Record execution telemetry in Conductor workflow asynchronously
            triggerMilestoneReminderWorkflow({
              dealId: deal.id,
              milestoneId: m.id,
              recipientName: recipient.name,
              recipientEmail: recipient.email,
              amountPaise: m.amount_paise,
              dueDate: m.due_date,
              daysDiff,
              channel: 'email',
              invoiceNumber: invoice?.invoice_number || null,
            }).catch(() => {});
            existingReminders.push({
              id: `batch-${Date.now()}`,
              milestone_id: m.id,
              contact_id: recipient.id,
              scheduled_for: today,
              sent_at: new Date().toISOString(),
              status: 'sent',
              template: step.template_id,
            });
          } else {
            errors.push(`Failed sending email for milestone ${m.id}: ${sendResult.error}`);
          }
        }

        // 2. Dispatch WhatsApp Reminder via Creator's Official WABA
        if (shouldSendWhatsApp) {
          const isPlanEntitled = canAccessWhatsAppBusinessReminders(creator?.plan);
          const wabaConnection = wabaMap.get(deal.user_id);

          const planId = normalizePlanId(creator?.plan);
          const monthlyLimit = PRICING_PLANS[planId].limits.whatsappBusinessReminders.monthlyLimit;

          let waCount = userWaCountMap.get(deal.user_id);
          if (waCount === undefined) {
            const now = new Date();
            const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
            const { count } = await supabase
              .from('whatsapp_reminder_logs')
              .select('id', { count: 'exact', head: true })
              .eq('user_id', deal.user_id)
              .neq('status', 'failed')
              .gte('created_at', periodStart);
            waCount = count || 0;
            userWaCountMap.set(deal.user_id, waCount);
          }

          const hasWaQuota = typeof monthlyLimit === 'number' ? waCount < monthlyLimit : true;

          if (isPlanEntitled && !hasWaQuota && !emailSentInThisStep && recipient.email) {
            // Quota reached: fall back to email so payment timeline is uninterrupted
            logger.info('Creator WhatsApp reminder monthly quota reached; falling back to email', {
              userId: deal.user_id,
              waCount,
              monthlyLimit,
            });
            const fallbackResult = await sendReminderEmail({
              recipient: {
                name: recipient.name,
                email: recipient.email,
                role: recipient.role,
              },
              creator: {
                full_name: creator?.full_name || 'Creator',
                business_name: creator?.business_name || 'Creator Studio',
                upi_id: creator?.upi_id || '',
                bank_details: safeDecryptBankDetails(creator?.bank_details).value,
              },
              deal: {
                id: deal.id,
                campaign_name: deal.campaign_name,
                deliverables: deal.deliverables,
              },
              milestone: {
                id: m.id,
                label: m.label,
                custom_label: m.custom_label,
                amount_paise: m.amount_paise,
                due_date: m.due_date,
                daysDiff,
              },
              invoice: invoice || null,
              offsetDays: step.offset_days,
            });

            if (fallbackResult.success) {
              sent += 1;
              emailSentInThisStep = true;
              await supabase.from('reminders').insert({
                user_id: deal.user_id,
                milestone_id: m.id,
                contact_id: recipient.id,
                channel: 'email',
                template: step.template_id,
                scheduled_for: today,
                sent_at: new Date().toISOString(),
                status: 'sent',
                error: `Quota fallback: WhatsApp limit (${monthlyLimit}/mo) reached`,
              });
            }
          } else if (isPlanEntitled && hasWaQuota && wabaConnection) {
            const settings = (wabaConnection.settings || {}) as {
              auto_send?: boolean;
              fallback_to_email?: boolean;
              quiet_hours_start?: string;
              quiet_hours_end?: string;
            };

            const autoSend = settings.auto_send ?? true;
            const quietStart = settings.quiet_hours_start || '20:00';
            const quietEnd = settings.quiet_hours_end || '09:00';
            const inQuietHours = isWithinQuietHours(currentISTTime, quietStart, quietEnd);

            const waRecipient = selectBestWhatsAppContact(contacts);
            const waIdempotencyKey = `rem_wa_${m.id}_${step.offset_days}_${today}`;

            let isWaPhoneSuppressed = false;
            if (waRecipient?.phone) {
              const phoneHash = hashIdentifierForSuppression(waRecipient.phone);
              const { data: suppressedPhone } = await supabase
                .from('global_suppression_list')
                .select('id')
                .eq('identifier_hash', phoneHash)
                .maybeSingle();
              if (suppressedPhone) isWaPhoneSuppressed = true;
            }

            if (
              autoSend &&
              !inQuietHours &&
              waRecipient?.phone &&
              !isWaPhoneSuppressed &&
              !existingWaKeys.has(waIdempotencyKey)
            ) {
              const waTemplate: WabaTemplateKey =
                step.offset_days < 0
                  ? 'upcoming_payment'
                  : step.offset_days === 0
                  ? 'payment_due_today'
                  : 'overdue_payment';

              const brandName = deal.brands?.name || 'Brand Partner';
              const milestoneName = m.custom_label || m.label;
              const amountFormatted = (m.amount_paise / 100).toLocaleString('en-IN');
              const dueDateFormatted = m.due_date;
              const creatorName = creator?.full_name || creator?.business_name || 'Creator';

              const waParams = buildWabaTemplateParameters(waTemplate, {
                brandName,
                milestoneName,
                amountFormatted,
                dueDate: dueDateFormatted,
                invoiceNumber: invoice?.invoice_number || 'INV-PENDING',
                creatorName,
              });

              const token = decrypt(wabaConnection.encrypted_access_token);
              const waResult = await sendWabaTemplateMessage({
                phoneNumberId: wabaConnection.phone_number_id,
                accessToken: token,
                to: waRecipient.phone,
                templateName: waTemplate,
                bodyParameters: waParams,
              });

              await supabase.from('whatsapp_reminder_logs').insert({
                user_id: deal.user_id,
                deal_id: deal.id,
                milestone_id: m.id,
                invoice_id: invoice?.id || null,
                contact_id: waRecipient.id,
                meta_message_id: waResult.messageId || null,
                recipient_phone: waRecipient.phone,
                recipient_name: waRecipient.name || null,
                brand_name: brandName,
                template_name: waTemplate,
                idempotency_key: waIdempotencyKey,
                status: waResult.success ? 'sent' : 'failed',
                error_message: waResult.error || null,
                scheduled_for: today,
                sent_at: waResult.success ? new Date().toISOString() : null,
              });

              if (waResult.success) {
                whatsappSent += 1;
                existingWaKeys.add(waIdempotencyKey);
                userWaCountMap.set(deal.user_id, (userWaCountMap.get(deal.user_id) || 0) + 1);
                // Record execution telemetry in Conductor workflow asynchronously
                triggerMilestoneReminderWorkflow({
                  dealId: deal.id,
                  milestoneId: m.id,
                  recipientName: waRecipient.name || 'Brand Contact',
                  recipientEmail: recipient?.email || '',
                  amountPaise: m.amount_paise,
                  dueDate: m.due_date,
                  daysDiff,
                  channel: 'whatsapp',
                  invoiceNumber: invoice?.invoice_number || null,
                }).catch(() => {});
              } else {
                errors.push(
                  `Failed sending WhatsApp for milestone ${m.id}: ${waResult.error || 'Unknown'}`
                );

                // Fallback to email if WhatsApp failed and channel was exclusively WhatsApp
                if (
                  !emailSentInThisStep &&
                  settings.fallback_to_email !== false &&
                  recipient.email
                ) {
                  const fallbackResult = await sendReminderEmail({
                    recipient: {
                      name: recipient.name,
                      email: recipient.email,
                      role: recipient.role,
                    },
                    creator: {
                      full_name: creator?.full_name || 'Creator',
                      business_name: creator?.business_name || 'Creator Studio',
                      upi_id: creator?.upi_id || '',
                      bank_details: safeDecryptBankDetails(creator?.bank_details).value,
                    },
                    deal: {
                      id: deal.id,
                      campaign_name: deal.campaign_name,
                      deliverables: deal.deliverables,
                    },
                    milestone: {
                      id: m.id,
                      label: m.label,
                      custom_label: m.custom_label,
                      amount_paise: m.amount_paise,
                      due_date: m.due_date,
                      daysDiff,
                    },
                    invoice: invoice || null,
                    offsetDays: step.offset_days,
                  });

                  if (fallbackResult.success) {
                    sent += 1;
                    await supabase.from('reminders').insert({
                      user_id: deal.user_id,
                      milestone_id: m.id,
                      contact_id: recipient.id,
                      channel: 'email',
                      template: step.template_id,
                      scheduled_for: today,
                      sent_at: new Date().toISOString(),
                      status: 'sent',
                      error: 'Fallback from failed WhatsApp reminder',
                    });
                  }
                }
              }
            }
          }
        }
      }
    }

    if (errors.length > 0) {
      await sendSecurityAlert({
        type: 'JOB_FAILURE',
        severity: 'MEDIUM',
        source: 'reminder_cron_worker',
        details: { evaluated, sent, errorCount: errors.length, sampleErrors: errors.slice(0, 3) },
      });
    }

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      evaluated,
      sent,
      whatsappSent,
      skipped,
      errorsCount: errors.length,
      ...(process.env.NODE_ENV !== 'production' && errors.length > 0 ? { errors: errors.slice(0, 5) } : {}),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown cron error';
    logger.error('Reminder cron worker failed', err);
    await sendSecurityAlert({
      type: 'JOB_FAILURE',
      severity: 'HIGH',
      source: 'reminder_cron_worker',
      details: { error: message },
    });
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === 'production'
            ? 'Internal cron worker error'
            : message,
      },
      { status: 500 }
    );
  }
}
