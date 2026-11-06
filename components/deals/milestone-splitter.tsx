'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  saveDealMilestonesAction,
} from '@/app/(dashboard)/deals/[id]/milestones/actions';
import {
  MILESTONE_LABELS,
  MILESTONE_PRESETS,
  calculateMilestonePreset,
  type SingleMilestoneInput,
} from '@/lib/validations/milestone';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/lib/utils';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Layers,
  Save,
  Check,
} from 'lucide-react';

export interface MilestoneItemData {
  id: string;
  deal_id: string;
  label: 'advance' | 'on_posting' | 'on_completion' | 'custom';
  custom_label: string | null;
  amount_paise: number;
  due_date: string;
  status: string;
  paid_amount_paise: number;
  paid_at: string | null;
}

interface MilestoneSplitterProps {
  dealId: string;
  dealTotalPaise: number;
  dealDate: string;
  existingMilestones: MilestoneItemData[];
}

export function MilestoneSplitter({
  dealId,
  dealTotalPaise,
  dealDate,
  existingMilestones,
}: MilestoneSplitterProps) {
  const router = useRouter();

  // Initialize with existing milestones or default 50/50 preset
  const initialList = useMemo<SingleMilestoneInput[]>(() => {
    if (existingMilestones && existingMilestones.length > 0) {
      return existingMilestones.map((m) => ({
        id: m.id,
        label: m.label,
        customLabel: m.custom_label || '',
        amountRupees: paiseToRupees(m.amount_paise),
        dueDate: m.due_date,
        status: (m.status as SingleMilestoneInput['status']) || 'pending',
      }));
    }
    return calculateMilestonePreset('50_50', dealTotalPaise, dealDate);
  }, [existingMilestones, dealTotalPaise, dealDate]);

  const [milestones, setMilestones] = useState<SingleMilestoneInput[]>(initialList);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Live total sum in paise to prevent float inaccuracies
  const currentTotalPaise = useMemo(() => {
    return milestones.reduce((sum, m) => {
      const amt = parseFloat(m.amountRupees.toString()) || 0;
      return sum + rupeesToPaise(amt);
    }, 0);
  }, [milestones]);

  const currentTotalRupees = paiseToRupees(currentTotalPaise);
  const differencePaise = dealTotalPaise - currentTotalPaise;
  const isExactMatch = differencePaise === 0;
  const percentageAllocated = Math.min(
    100,
    Math.max(0, Math.round((currentTotalPaise / dealTotalPaise) * 100))
  );

  const applyPreset = (presetId: string) => {
    const newSplits = calculateMilestonePreset(presetId, dealTotalPaise, dealDate);
    setMilestones(newSplits);
    setError(null);
    setSaveSuccess(false);
  };

  const addMilestone = () => {
    const remainingRupees = Math.max(0, paiseToRupees(differencePaise));
    const lastDate = milestones[milestones.length - 1]?.dueDate || dealDate;
    const nextDate = new Date(lastDate);
    nextDate.setDate(nextDate.getDate() + 15);

    setMilestones((prev) => [
      ...prev,
      {
        label: 'custom',
        customLabel: 'Milestone Stage ' + (prev.length + 1),
        amountRupees: remainingRupees > 0 ? remainingRupees : 0,
        dueDate: nextDate.toISOString().split('T')[0],
        status: 'pending',
      },
    ]);
    setError(null);
    setSaveSuccess(false);
  };

  const removeMilestone = (index: number) => {
    if (milestones.length <= 1) return;
    setMilestones((prev) => prev.filter((_, i) => i !== index));
    setError(null);
    setSaveSuccess(false);
  };

  const updateMilestone = (
    index: number,
    field: keyof SingleMilestoneInput,
    value: unknown
  ) => {
    setMilestones((prev) =>
      prev.map((m, i) => (i === index ? { ...m, [field]: value } : m))
    );
    setError(null);
    setSaveSuccess(false);
  };

  const handleSave = async () => {
    if (!isExactMatch) {
      setError(
        `Milestone amounts sum to ₹${currentTotalRupees.toLocaleString('en-IN')}, which does not match the deal total of ${formatINR(dealTotalPaise)}.`
      );
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSaveSuccess(false);

    const result = await saveDealMilestonesAction(dealId, milestones);

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
    } else {
      setSaveSuccess(true);
      router.refresh();
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  };

  return (
    <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs bg-white dark:bg-zinc-900">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Layers className="size-4 text-zinc-500" />
              Payment Milestone Tranches
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500 mt-0.5">
              Split this deal into Advance, On-Posting, or custom milestones. The sum must match the total contract value.
            </CardDescription>
          </div>

          <div className="text-right">
            <span className="text-[10px] text-zinc-400 uppercase font-mono block">Deal Total</span>
            <span className="text-base font-bold text-zinc-900 dark:text-zinc-100 font-mono">
              {formatINR(dealTotalPaise)}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Preset Splitting Shortcuts */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <Sparkles className="size-3.5 text-zinc-500" />
            <span>1-Click Milestone Presets:</span>
          </div>
            <div className="flex flex-wrap items-center gap-2">
            {MILESTONE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className="px-3 py-1.5 sm:py-1 text-xs rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-950 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors shadow-2xs min-h-[36px] sm:min-h-0 touch-manipulation"
                title={p.description}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* Live Allocation Summary Progress Bar */}
        <div className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                Allocated: {formatINR(currentTotalPaise)}
              </span>
              <span className="text-zinc-400">/</span>
              <span className="text-zinc-500">{formatINR(dealTotalPaise)}</span>
            </div>

            <div className="flex items-center gap-1.5">
              {isExactMatch ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="size-3.5" />
                  100% Balanced
                </span>
              ) : differencePaise > 0 ? (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                  <AlertCircle className="size-3.5" />
                  {formatINR(differencePaise)} remaining to allocate
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                  <AlertCircle className="size-3.5" />
                  {formatINR(Math.abs(differencePaise))} over deal total
                </span>
              )}
            </div>
          </div>

          {/* Progress visual bar */}
          <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                isExactMatch
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : differencePaise > 0
                  ? 'bg-amber-500'
                  : 'bg-red-500'
              }`}
              style={{ width: `${percentageAllocated}%` }}
            />
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="py-2.5 text-xs">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {saveSuccess && (
          <Alert className="py-2.5 text-xs border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200">
            <Check className="size-3.5 text-emerald-600 dark:text-emerald-400 mr-1.5" />
            <AlertDescription>Payment milestones saved successfully!</AlertDescription>
          </Alert>
        )}

        {/* Milestone Rows Table / List */}
        <div className="space-y-3">
          {milestones.map((milestone, index) => {
            const milestonePaise = rupeesToPaise(parseFloat(milestone.amountRupees.toString()) || 0);
            const percentOfTotal =
              dealTotalPaise > 0
                ? Math.round((milestonePaise / dealTotalPaise) * 100)
                : 0;

            return (
              <div
                key={milestone.id || index}
                className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-2xs space-y-3 sm:space-y-0 sm:flex sm:items-center sm:gap-3"
              >
                {/* Mobile top bar with stage index, badge, and delete */}
                <div className="flex sm:hidden items-center justify-between pb-2 border-b border-zinc-100 dark:border-zinc-800/80">
                  <div className="flex items-center gap-2">
                    <span className="size-6 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-[10px] font-bold text-zinc-500">
                      {index + 1}
                    </span>
                    <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                      Stage {index + 1}
                    </span>
                    <StatusBadge status={milestone.status} />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={milestones.length <= 1}
                    onClick={() => removeMilestone(index)}
                    className="size-10 text-zinc-400 hover:text-red-600 disabled:opacity-30 touch-manipulation"
                    title="Remove milestone stage"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>

                {/* Desktop Index badge */}
                <div className="hidden sm:flex size-6 rounded-full bg-zinc-100 dark:bg-zinc-800 items-center justify-center text-[10px] font-bold text-zinc-500 shrink-0">
                  {index + 1}
                </div>

                {/* Stage Label */}
                <div className="flex-1 space-y-1">
                  <Label className="text-[10px] text-zinc-400 uppercase font-mono">
                    Milestone Stage
                  </Label>
                  <select
                    value={milestone.label}
                    onChange={(e) =>
                      updateMilestone(
                        index,
                        'label',
                        e.target.value as SingleMilestoneInput['label']
                      )
                    }
                    className="w-full h-11 sm:h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-base sm:text-xs text-zinc-800 dark:text-zinc-200 shadow-2xs touch-manipulation"
                  >
                    {MILESTONE_LABELS.map((lbl) => (
                      <option key={lbl.value} value={lbl.value}>
                        {lbl.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Custom label if "custom" */}
                {milestone.label === 'custom' && (
                  <div className="flex-1 space-y-1">
                    <Label className="text-[10px] text-zinc-400 uppercase font-mono">
                      Custom Stage Name
                    </Label>
                    <Input
                      value={milestone.customLabel || ''}
                      onChange={(e) => updateMilestone(index, 'customLabel', e.target.value)}
                      placeholder="e.g. Script Approval"
                      className="h-11 sm:h-8 text-base sm:text-xs touch-manipulation"
                    />
                  </div>
                )}

                {/* Amount in Rupees */}
                <div className="w-full sm:w-36 space-y-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-[10px] text-zinc-400 uppercase font-mono">
                      Amount (₹)
                    </Label>
                    <span className="text-[10px] font-mono text-zinc-400">
                      {percentOfTotal}%
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 sm:pl-2.5 flex items-center text-xs text-zinc-400">
                      ₹
                    </span>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      value={milestone.amountRupees}
                      onChange={(e) =>
                        updateMilestone(index, 'amountRupees', e.target.value)
                      }
                      className="h-11 sm:h-8 pl-7 sm:pl-6 text-base sm:text-xs font-mono touch-manipulation"
                      required
                    />
                  </div>
                </div>

                {/* Due Date */}
                <div className="w-full sm:w-36 space-y-1">
                  <Label className="text-[10px] text-zinc-400 uppercase font-mono">
                    Due Date
                  </Label>
                  <Input
                    type="date"
                    value={milestone.dueDate}
                    onChange={(e) => updateMilestone(index, 'dueDate', e.target.value)}
                    className="h-11 sm:h-8 text-base sm:text-xs font-mono touch-manipulation"
                    required
                  />
                </div>

                {/* Desktop Status indicator */}
                <div className="hidden sm:block shrink-0 pt-4">
                  <StatusBadge status={milestone.status} />
                </div>

                {/* Desktop Remove button */}
                <div className="hidden sm:block shrink-0 pt-4">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={milestones.length <= 1}
                    onClick={() => removeMilestone(index)}
                    className="size-8 text-zinc-400 hover:text-red-600 disabled:opacity-30 touch-manipulation"
                    title="Remove milestone stage"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 border-t border-zinc-100 dark:border-zinc-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addMilestone}
            className="w-full sm:w-auto h-11 sm:h-8 text-sm sm:text-xs font-medium touch-manipulation"
          >
            <Plus className="size-3.5 mr-1" />
            Add Stage
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={!isExactMatch || isSubmitting}
            onClick={handleSave}
            className="w-full sm:w-auto h-11 sm:h-8 px-4 text-sm sm:text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-xs touch-manipulation"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                Saving Milestones...
              </>
            ) : (
              <>
                <Save className="mr-1.5 size-3.5" />
                Save Milestones
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
