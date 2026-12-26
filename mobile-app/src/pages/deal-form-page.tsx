import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatINR, rupeesToPaise } from '@/lib/utils';
import { splitDealIntoMilestones } from '@/lib/invoice-math';
import { getTodayDateString } from '@/lib/status-derivation';
import type { MilestoneLabel } from '@/lib/types/database';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import {
  createBrand,
  createDealWithMilestones,
  fetchBrands,
  fetchDealDetail,
  type BrandRow,
} from '@mobile/lib/queries';
import {
  BackHeader,
  ErrorBanner,
  Field,
  LoadingState,
} from '@mobile/components/ui-helpers';

type SplitPreset = '100' | '50_50' | '30_40_30';

const SPLIT_CONFIG: Record<
  SplitPreset,
  { label: string; weights: number[]; labels: MilestoneLabel[]; offsets: number[] }
> = {
  '100': {
    label: '100% on completion',
    weights: [100],
    labels: ['on_completion'],
    offsets: [30],
  },
  '50_50': {
    label: '50% advance / 50% final',
    weights: [50, 50],
    labels: ['advance', 'on_completion'],
    offsets: [0, 30],
  },
  '30_40_30': {
    label: '30% / 40% / 30%',
    weights: [30, 40, 30],
    labels: ['advance', 'on_posting', 'on_completion'],
    offsets: [0, 15, 30],
  },
};

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function DealFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [brands, setBrands] = React.useState<BrandRow[]>([]);

  const [brandId, setBrandId] = React.useState('');
  const [showNewBrand, setShowNewBrand] = React.useState(false);
  const [newBrandName, setNewBrandName] = React.useState('');
  const [newBrandCategory, setNewBrandCategory] = React.useState('Lifestyle');

  const [campaignName, setCampaignName] = React.useState('');
  const [deliverables, setDeliverables] = React.useState('');
  const [amountRupees, setAmountRupees] = React.useState('');
  const [paymentTermsDays, setPaymentTermsDays] = React.useState('30');
  const [dealDate, setDealDate] = React.useState(getTodayDateString());
  const [notes, setNotes] = React.useState('');
  const [splitPreset, setSplitPreset] = React.useState<SplitPreset>('50_50');

  React.useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    let active = true;

    const load = async () => {
      try {
        const brandList = await fetchBrands(supabase, user.id);
        if (!active) return;
        setBrands(brandList);

        if (isEdit && id) {
          const { deal } = await fetchDealDetail(supabase, user.id, id);
          if (!active) return;
          setBrandId(deal.brand_id);
          setCampaignName(deal.campaign_name);
          setDeliverables(deal.deliverables);
          setAmountRupees(String(deal.total_amount_paise / 100));
          setPaymentTermsDays(String(deal.payment_terms_days));
          setDealDate(deal.deal_date);
          setNotes(deal.notes || '');
        } else if (brandList.length > 0) {
          setBrandId(brandList[0].id);
        } else {
          setShowNewBrand(true);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load form.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [id, isEdit, user]);

  const parsedRupees = Number(amountRupees);
  const totalPaise = Number.isFinite(parsedRupees) && parsedRupees > 0 ? rupeesToPaise(parsedRupees) : 0;
  const preset = SPLIT_CONFIG[splitPreset];
  const splitAmounts = totalPaise > 0 ? splitDealIntoMilestones(totalPaise, preset.weights) : [];

  const handleQuickAddBrand = async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user || !newBrandName.trim()) return;
    setError(null);
    try {
      const created = await createBrand(supabase, user.id, {
        name: newBrandName,
        category: newBrandCategory,
      });
      setBrands((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setBrandId(created.id);
      setNewBrandName('');
      setShowNewBrand(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add brand.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setError(null);

    if (!brandId) {
      setError('Select or add a brand first.');
      return;
    }
    if (!campaignName.trim() || !deliverables.trim() || totalPaise <= 0) {
      setError('Enter campaign name, deliverables, and a positive deal amount.');
      return;
    }

    const terms = Math.max(0, Math.round(Number(paymentTermsDays) || 30));
    setSaving(true);

    try {
      if (isEdit && id) {
        const { error: updErr } = await supabase
          .from('deals')
          .update({
            brand_id: brandId,
            campaign_name: campaignName.trim(),
            deliverables: deliverables.trim(),
            total_amount_paise: totalPaise,
            payment_terms_days: terms,
            deal_date: dealDate,
            notes: notes.trim() || null,
          })
          .eq('id', id)
          .eq('user_id', user.id);
        if (updErr) throw new Error(updErr.message);
        navigate(`/deals/${id}`, { replace: true });
      } else {
        const milestones = preset.labels.map((label, idx) => ({
          label,
          amountPaise: splitAmounts[idx],
          dueDate: addDays(dealDate, idx === preset.labels.length - 1 ? terms : preset.offsets[idx]),
        }));

        const created = await createDealWithMilestones(supabase, user.id, {
          brandId,
          campaignName,
          deliverables,
          totalAmountPaise: totalPaise,
          paymentTermsDays: terms,
          dealDate,
          notes,
          milestones,
        });
        navigate(`/deals/${created.id}`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save deal.');
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading deal form…" />;

  return (
    <div className="space-y-4">
      <BackHeader title={isEdit ? 'Edit deal' : 'New brand deal'} fallbackTo="/deals" />

      <Card variant="neo" className="p-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <ErrorBanner message={error} />}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">
                Brand <span className="text-destructive">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowNewBrand((p) => !p)}
                className="text-xs font-semibold text-brand-dark dark:text-brand inline-flex items-center gap-0.5"
              >
                <Plus className="size-3" />
                {showNewBrand ? 'Cancel' : 'Quick add'}
              </button>
            </div>

            {showNewBrand ? (
              <div className="p-3 rounded-xl bg-secondary/50 border border-border space-y-2.5">
                <Input
                  placeholder="Brand name (e.g. Nike India)"
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                />
                <Input
                  placeholder="Category (e.g. Tech, Fashion)"
                  value={newBrandCategory}
                  onChange={(e) => setNewBrandCategory(e.target.value)}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={handleQuickAddBrand}
                  disabled={!newBrandName.trim()}
                >
                  Save brand
                </Button>
              </div>
            ) : (
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="h-11 min-h-[44px] w-full rounded-lg border border-input bg-card px-3 text-base md:text-sm outline-none focus-visible:border-ring"
                required
              >
                <option value="">Select a brand…</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.category})
                  </option>
                ))}
              </select>
            )}
          </div>

          <Field label="Campaign name" required>
            <Input
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              placeholder="Diwali Launch Reel Series"
              required
            />
          </Field>

          <Field label="Deliverables" required>
            <textarea
              value={deliverables}
              onChange={(e) => setDeliverables(e.target.value)}
              placeholder="2 Instagram Reels + 3 Stories + 30-day usage rights"
              rows={3}
              required
              className="w-full rounded-lg border border-input bg-transparent px-3.5 py-2.5 text-base md:text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Deal amount (₹)" required>
              <Input
                type="number"
                inputMode="decimal"
                min="1"
                step="0.01"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                placeholder="50000"
                required
              />
            </Field>
            <Field label="Payment terms (days)">
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                max="180"
                value={paymentTermsDays}
                onChange={(e) => setPaymentTermsDays(e.target.value)}
              />
            </Field>
          </div>

          <Field label="Deal date">
            <Input
              type="date"
              value={dealDate}
              onChange={(e) => setDealDate(e.target.value)}
            />
          </Field>

          {!isEdit && (
            <div className="space-y-2">
              <label className="text-xs font-semibold block">Milestone split</label>
              <div className="grid grid-cols-1 gap-2">
                {(Object.keys(SPLIT_CONFIG) as SplitPreset[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSplitPreset(key)}
                    className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold text-left transition-colors ${
                      splitPreset === key
                        ? 'border-brand bg-brand/15 text-brand-dark dark:text-brand'
                        : 'border-border bg-card text-foreground'
                    }`}
                  >
                    {SPLIT_CONFIG[key].label}
                  </button>
                ))}
              </div>
              {totalPaise > 0 && (
                <div className="p-3 rounded-xl bg-secondary/50 border border-border space-y-1 text-xs">
                  {preset.labels.map((lbl, idx) => (
                    <div key={`${lbl}-${idx}`} className="flex justify-between">
                      <span className="capitalize text-muted-foreground">
                        {lbl.replace(/_/g, ' ')}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatINR(splitAmounts[idx] || 0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <Field label="Notes (optional)">
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contract link, approval notes…"
            />
          </Field>

          <Button type="submit" variant="brand" size="lg" className="w-full" disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            <span>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create deal'}</span>
          </Button>
        </form>
      </Card>
    </div>
  );
}
