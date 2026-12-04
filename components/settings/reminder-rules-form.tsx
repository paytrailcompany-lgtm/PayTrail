'use client';

import { HoverInfo } from '@/components/ui/hover-info';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { updateReminderRulesAction } from '@/app/(dashboard)/settings/actions';
import { type ReminderStepConfig } from '@/lib/validations/settings';
import { DEFAULT_REMINDER_STEPS } from '@/lib/reminder-engine';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Loader2,
  CheckCircle2,
  AlertCircle,
  Bell,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';

interface ReminderRulesFormProps {
  initialSteps: ReminderStepConfig[];
}

export function ReminderRulesForm({ initialSteps }: ReminderRulesFormProps) {
  const router = useRouter();

  // Initialize steps (merging with defaults if needed)
  const [steps, setSteps] = useState<ReminderStepConfig[]>(() => {
    if (initialSteps && initialSteps.length > 0) {
      return initialSteps;
    }
    return DEFAULT_REMINDER_STEPS.map((s) => ({ ...s, enabled: true }));
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const toggleStep = (index: number) => {
    setSteps((prev) =>
      prev.map((step, idx) => (idx === index ? { ...step, enabled: !step.enabled } : step))
    );
  };

  const resetToDefaults = () => {
    setSteps(DEFAULT_REMINDER_STEPS.map((s) => ({ ...s, enabled: true })));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const activeSteps = steps.filter((s) => s.enabled);
    if (activeSteps.length === 0) {
      setError('At least one reminder interval must remain enabled.');
      return;
    }

    setIsSubmitting(true);

    const result = await updateReminderRulesAction(steps);

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    if (result.success) {
      setSuccessMessage(result.message || 'Reminder cadence updated.');
      router.refresh();
      setTimeout(() => setSuccessMessage(null), 3000);
    }
  };

  return (
    <Card variant="neo" className="overflow-visible">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Bell className="size-4 text-zinc-500" />
              Automated Follow-up Schedule & Engine Cadence
              <HoverInfo
                title="Automated Follow-up Cadence"
                content="Configure when automated payment reminders are sent relative to each invoice due date. Disabled steps are skipped."
                align="right"
              />
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500">
              PayTrail runs automated sweeps and dispatches polite follow-up emails directly to the sponsor&apos;s finance contact.
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetToDefaults}
            className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
          >
            <RotateCcw className="size-3 mr-1" />
            Reset Defaults
          </Button>
        </div>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          {error && (
            <Alert variant="destructive" className="border-red-200 dark:border-red-900">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-medium">{error}</AlertDescription>
            </Alert>
          )}

          {successMessage && (
            <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
              <AlertDescription className="text-xs font-medium">{successMessage}</AlertDescription>
            </Alert>
          )}

          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
            {steps.map((step, idx) => {
              let label = '';
              let description = '';
              let badgeColor = 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300';

              if (step.offset_days === -3) {
                label = '3 Days Before Due Date';
                description = 'Friendly heads-up email to ensure invoice processing is underway.';
                badgeColor = 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300';
              } else if (step.offset_days === 0) {
                label = 'On Due Date';
                description = 'Polite notification that milestone settlement is due today.';
                badgeColor = 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';
              } else if (step.offset_days === 3) {
                label = '3 Days Overdue';
                description = 'First gentle reminder requesting payment reference or UTR.';
                badgeColor = 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300';
              } else if (step.offset_days === 7) {
                label = '7 Days Overdue';
                description = 'Firm follow-up with finance and campaign manager.';
                badgeColor = 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300';
              } else if (step.offset_days === 14) {
                label = '14 Days Overdue';
                description = 'Final notice of overdue deliverables and receivables escalation.';
                badgeColor = 'bg-red-900 text-white dark:bg-red-950 dark:text-red-200';
              }

              return (
                <div
                  key={step.offset_days}
                  className={`p-4 flex items-center justify-between gap-4 transition-colors ${
                    step.enabled ? '' : 'opacity-40 bg-zinc-50/50 dark:bg-zinc-900/30'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      id={`step-${idx}`}
                      checked={step.enabled}
                      onChange={() => toggleStep(idx)}
                      className="mt-1 size-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-950"
                    />

                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`step-${idx}`}
                          className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 cursor-pointer"
                        >
                          {label}
                        </label>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider ${badgeColor}`}
                        >
                          Offset: {step.offset_days > 0 ? `+${step.offset_days}d` : `${step.offset_days}d`}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500">{description}</p>
                    </div>
                  </div>

                  <div className="text-xs text-zinc-400 font-mono shrink-0">
                    {step.channel.toUpperCase()}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 space-y-1 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
              <ShieldCheck className="size-3.5 text-emerald-600" />
              <span>Smart Engine Protection Rules Active</span>
              <HoverInfo
                title="Engine Protection Rules"
                content="Reminders pause automatically once an invoice is marked Paid or Disputed, respect brand opt-out preferences, and never send duplicate notices for the same milestone."
                align="left"
              />
            </div>
            <ul className="list-disc list-inside text-[11px] text-zinc-500 space-y-0.5 pl-1">
              <li>Reminders halt instantly when a milestone is marked as paid.</li>
              <li>Reminders pause immediately whenever a deal is flagged as disputed.</li>
              <li>Emails route directly to the sponsor&apos;s finance contact if present.</li>
            </ul>
          </div>
        </CardContent>

        <CardFooter className="flex justify-end pt-4 border-t border-zinc-100 dark:border-zinc-800">
          <Button
            type="submit"
            disabled={isSubmitting}
            size="sm"
            className="text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-xs"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-3.5 animate-spin mr-1.5" />
                Updating Schedule...
              </>
            ) : (
              'Save Reminder Cadence'
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
