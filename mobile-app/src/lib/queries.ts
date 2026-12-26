import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  BankDetails,
  Database,
  DealStatus,
  InvoiceStatus,
  MilestoneLabel,
  MilestoneStatus,
  PaymentMethod,
  ContactRole,
} from '@/lib/types/database';
import {
  deriveDealStatus,
  deriveMilestoneStatus,
  getTodayDateString,
} from '@/lib/status-derivation';
import type {
  MetricContact,
  MetricDeal,
  MetricMilestone,
  MetricPayment,
} from '@/lib/dashboard-metrics';
import { getStartOfMonthString } from '@/lib/dashboard-metrics';

export type MobileSupabase = SupabaseClient<Database>;

export type BrandRow = Database['public']['Tables']['brands']['Row'];
export type ContactRow = Database['public']['Tables']['contacts']['Row'];
export type DealRow = Database['public']['Tables']['deals']['Row'];
export type MilestoneRow = Database['public']['Tables']['milestones']['Row'];
export type PaymentRow = Database['public']['Tables']['payments']['Row'];
export type InvoiceRow = Database['public']['Tables']['invoices']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export interface DealWithRelations extends DealRow {
  brands: Pick<BrandRow, 'id' | 'name' | 'category' | 'website'> | null;
  milestones: MilestoneRow[];
}

export interface InvoiceWithRelations extends InvoiceRow {
  deals: {
    id: string;
    campaign_name: string;
    brand_id: string;
    brands: Pick<BrandRow, 'id' | 'name' | 'category'> | null;
  } | null;
}

export async function fetchDashboardData(supabase: MobileSupabase, userId: string) {
  const today = getTodayDateString();
  const startOfMonth = getStartOfMonthString(today);

  const [dealsRes, paymentsRes, contactsRes] = await Promise.all([
    supabase
      .from('deals')
      .select(
        `
        id, brand_id, campaign_name, total_amount_paise, currency,
        payment_terms_days, status, deal_date,
        brands ( id, name, category ),
        milestones (
          id, deal_id, label, custom_label, amount_paise,
          due_date, status, paid_amount_paise, paid_at
        )
      `
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('payments')
      .select('id, milestone_id, amount_paise, paid_on, method')
      .eq('user_id', userId)
      .gte('paid_on', startOfMonth),
    supabase
      .from('contacts')
      .select('id, brand_id, role, name, email')
      .eq('user_id', userId),
  ]);

  if (dealsRes.error) throw new Error(dealsRes.error.message);
  if (paymentsRes.error) throw new Error(paymentsRes.error.message);
  if (contactsRes.error) throw new Error(contactsRes.error.message);

  const rawDeals = (dealsRes.data || []) as unknown as Array<
    MetricDeal & { milestones?: MetricMilestone[] }
  >;

  const milestones: MetricMilestone[] = rawDeals
    .flatMap((d) => d.milestones || [])
    .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));

  return {
    today,
    deals: rawDeals as MetricDeal[],
    milestones,
    payments: (paymentsRes.data || []) as MetricPayment[],
    contacts: (contactsRes.data || []) as MetricContact[],
  };
}

export async function fetchDeals(supabase: MobileSupabase, userId: string): Promise<DealWithRelations[]> {
  const { data, error } = await supabase
    .from('deals')
    .select(
      `
      *,
      brands ( id, name, category, website ),
      milestones ( * )
    `
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return ((data || []) as unknown as DealWithRelations[]).map((deal) => ({
    ...deal,
    milestones: (deal.milestones || []).sort((a, b) =>
      (a.due_date || '').localeCompare(b.due_date || '')
    ),
  }));
}

export async function fetchDealDetail(
  supabase: MobileSupabase,
  userId: string,
  dealId: string
): Promise<{ deal: DealWithRelations; payments: PaymentRow[]; invoices: InvoiceRow[] }> {
  const { data: deal, error } = await supabase
    .from('deals')
    .select(
      `
      *,
      brands ( id, name, category, website ),
      milestones ( * )
    `
    )
    .eq('id', dealId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!deal) throw new Error('Deal not found.');

  const typed = deal as unknown as DealWithRelations;
  const milestones = (typed.milestones || []).sort((a, b) =>
    (a.due_date || '').localeCompare(b.due_date || '')
  );
  const milestoneIds = milestones.map((m) => m.id);

  const [paymentsRes, invoicesRes] = await Promise.all([
    milestoneIds.length > 0
      ? supabase
          .from('payments')
          .select('*')
          .eq('user_id', userId)
          .in('milestone_id', milestoneIds)
          .order('paid_on', { ascending: false })
      : Promise.resolve({ data: [] as PaymentRow[], error: null }),
    supabase
      .from('invoices')
      .select('*')
      .eq('user_id', userId)
      .eq('deal_id', dealId)
      .order('created_at', { ascending: false }),
  ]);

  if (paymentsRes.error) throw new Error(paymentsRes.error.message);
  if (invoicesRes.error) throw new Error(invoicesRes.error.message);

  return {
    deal: { ...typed, milestones },
    payments: (paymentsRes.data || []) as PaymentRow[],
    invoices: (invoicesRes.data || []) as InvoiceRow[],
  };
}

export async function fetchBrands(supabase: MobileSupabase, userId: string) {
  const [brandsRes, dealsRes, contactsRes] = await Promise.all([
    supabase.from('brands').select('*').order('name', { ascending: true }),
    supabase.from('deals').select('id, brand_id, status, total_amount_paise').eq('user_id', userId),
    supabase.from('contacts').select('id, brand_id, role').eq('user_id', userId),
  ]);

  if (brandsRes.error) throw new Error(brandsRes.error.message);
  if (dealsRes.error) throw new Error(dealsRes.error.message);
  if (contactsRes.error) throw new Error(contactsRes.error.message);

  const brands = (brandsRes.data || []) as BrandRow[];
  const deals = dealsRes.data || [];
  const contacts = contactsRes.data || [];

  const dealCount = new Map<string, number>();
  const dealValue = new Map<string, number>();
  for (const d of deals) {
    dealCount.set(d.brand_id, (dealCount.get(d.brand_id) || 0) + 1);
    dealValue.set(d.brand_id, (dealValue.get(d.brand_id) || 0) + (d.total_amount_paise || 0));
  }

  const contactCount = new Map<string, number>();
  const hasFinance = new Set<string>();
  for (const c of contacts) {
    contactCount.set(c.brand_id, (contactCount.get(c.brand_id) || 0) + 1);
    if (c.role === 'finance') hasFinance.add(c.brand_id);
  }

  return brands.map((b) => ({
    ...b,
    dealCount: dealCount.get(b.id) || 0,
    totalValuePaise: dealValue.get(b.id) || 0,
    contactCount: contactCount.get(b.id) || 0,
    hasFinanceContact: hasFinance.has(b.id),
  }));
}

export async function createBrand(
  supabase: MobileSupabase,
  userId: string,
  input: { name: string; category: string; website?: string }
): Promise<BrandRow> {
  const cleanWebsite = input.website?.trim();
  const { data, error } = await supabase
    .from('brands')
    .insert({
      name: input.name.trim(),
      category: input.category.trim() || 'General',
      website: cleanWebsite ? cleanWebsite : null,
      created_by: userId,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as BrandRow;
}

export async function createContact(
  supabase: MobileSupabase,
  userId: string,
  input: {
    brandId: string;
    name: string;
    role: ContactRole;
    email: string;
    phone?: string;
  }
): Promise<ContactRow> {
  const { data, error } = await supabase
    .from('contacts')
    .insert({
      user_id: userId,
      brand_id: input.brandId,
      name: input.name.trim(),
      role: input.role,
      email: input.email.trim(),
      phone: input.phone?.trim() || null,
      consent_warranty_confirmed: true,
      consent_warranty_at: new Date().toISOString(),
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as ContactRow;
}

export async function createDealWithMilestones(
  supabase: MobileSupabase,
  userId: string,
  input: {
    brandId: string;
    campaignName: string;
    deliverables: string;
    totalAmountPaise: number;
    paymentTermsDays: number;
    dealDate: string;
    notes?: string;
    milestones: Array<{
      label: MilestoneLabel;
      customLabel?: string;
      amountPaise: number;
      dueDate: string;
    }>;
  }
): Promise<DealRow> {
  const { data: deal, error: dealErr } = await supabase
    .from('deals')
    .insert({
      user_id: userId,
      brand_id: input.brandId,
      campaign_name: input.campaignName.trim(),
      deliverables: input.deliverables.trim(),
      total_amount_paise: input.totalAmountPaise,
      currency: 'INR',
      payment_terms_days: input.paymentTermsDays,
      status: 'pending',
      deal_date: input.dealDate,
      notes: input.notes?.trim() || null,
    })
    .select('*')
    .single();

  if (dealErr) throw new Error(dealErr.message);

  const today = getTodayDateString();
  const rows = input.milestones.map((m) => ({
    deal_id: deal.id,
    label: m.label,
    custom_label: m.label === 'custom' ? m.customLabel?.trim() || 'Milestone' : null,
    amount_paise: m.amountPaise,
    due_date: m.dueDate,
    status: deriveMilestoneStatus(
      { amount_paise: m.amountPaise, paid_amount_paise: 0, due_date: m.dueDate },
      today
    ) as MilestoneStatus,
    paid_amount_paise: 0,
  }));

  if (rows.length > 0) {
    const { error: msErr } = await supabase.from('milestones').insert(rows);
    if (msErr) {
      // Roll back the parent deal so we never leave an orphan deal with zero milestones
      await supabase.from('deals').delete().eq('id', deal.id).eq('user_id', userId);
      throw new Error(msErr.message);
    }

    const derivedDealStatus = deriveDealStatus(
      {
        milestones: rows.map((r) => ({
          status: r.status,
          amount_paise: r.amount_paise,
          paid_amount_paise: 0,
          due_date: r.due_date,
        })),
      },
      'pending',
      today
    );
    if (derivedDealStatus !== 'pending') {
      await supabase
        .from('deals')
        .update({ status: derivedDealStatus })
        .eq('id', deal.id)
        .eq('user_id', userId);
    }
  }

  return deal as DealRow;
}

export async function recordMilestonePayment(
  supabase: MobileSupabase,
  userId: string,
  input: {
    dealId: string;
    milestone: MilestoneRow;
    allMilestones: MilestoneRow[];
    amountPaise: number;
    paidOn: string;
    method: PaymentMethod;
    reference?: string;
    notes?: string;
  }
) {
  const { error: payErr } = await supabase.from('payments').insert({
    user_id: userId,
    milestone_id: input.milestone.id,
    amount_paise: input.amountPaise,
    paid_on: input.paidOn,
    method: input.method,
    reference: input.reference?.trim() || null,
    notes: input.notes?.trim() || null,
  });
  if (payErr) throw new Error(payErr.message);

  const today = getTodayDateString();
  const nextPaidPaise = (input.milestone.paid_amount_paise || 0) + input.amountPaise;
  const nextMilestoneStatus = deriveMilestoneStatus(
    {
      amount_paise: input.milestone.amount_paise,
      paid_amount_paise: nextPaidPaise,
      due_date: input.milestone.due_date,
      is_disputed: input.milestone.status === 'disputed',
    },
    today
  );

  const { error: msErr } = await supabase
    .from('milestones')
    .update({
      paid_amount_paise: nextPaidPaise,
      status: nextMilestoneStatus,
      paid_at: nextMilestoneStatus === 'paid' ? new Date().toISOString() : input.milestone.paid_at,
    })
    .eq('id', input.milestone.id);
  if (msErr) throw new Error(msErr.message);

  const updatedMilestones = input.allMilestones.map((m) =>
    m.id === input.milestone.id
      ? { ...m, paid_amount_paise: nextPaidPaise, status: nextMilestoneStatus }
      : m
  );

  const nextDealStatus: DealStatus = deriveDealStatus(
    { milestones: updatedMilestones },
    'pending',
    today
  );

  await supabase
    .from('deals')
    .update({ status: nextDealStatus })
    .eq('id', input.dealId)
    .eq('user_id', userId);
}

export async function fetchInvoices(
  supabase: MobileSupabase,
  userId: string
): Promise<InvoiceWithRelations[]> {
  const { data, error } = await supabase
    .from('invoices')
    .select(
      `
      *,
      deals (
        id, campaign_name, brand_id,
        brands ( id, name, category )
      )
    `
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data || []) as unknown as InvoiceWithRelations[];
}

export async function updateInvoiceStatus(
  supabase: MobileSupabase,
  userId: string,
  invoiceId: string,
  status: InvoiceStatus
) {
  const { error } = await supabase
    .from('invoices')
    .update({ status })
    .eq('id', invoiceId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function updateCreatorProfile(
  supabase: MobileSupabase,
  userId: string,
  input: {
    full_name: string;
    handle: string;
    business_name: string;
    pan: string;
    gstin: string | null;
    address: string;
    upi_id: string;
    bank_details?: BankDetails | null;
    onboarding_completed?: boolean;
  }
) {
  const payload: Database['public']['Tables']['profiles']['Update'] = {
    full_name: input.full_name.trim(),
    handle: input.handle.trim().toLowerCase().replace(/^@+/, ''),
    business_name: input.business_name.trim(),
    pan: input.pan.trim().toUpperCase(),
    gstin: input.gstin ? input.gstin.trim().toUpperCase() : null,
    address: input.address.trim(),
    upi_id: input.upi_id.trim(),
    ...(input.bank_details !== undefined ? { bank_details: input.bank_details } : {}),
    ...(input.onboarding_completed !== undefined
      ? { onboarding_completed: input.onboarding_completed }
      : {}),
  };

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as ProfileRow;
}
