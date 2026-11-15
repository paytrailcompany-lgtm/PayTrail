import Image from 'next/image';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validations/common';
import { BrandDetailHeader } from '@/components/brands/brand-detail-header';
import { ContactCard, type ContactData } from '@/components/brands/contact-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, Landmark, Plus, FileText, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function BrandDetailPage({ params }: PageProps) {
  const { id } = await params;
  const idValidation = uuidSchema.safeParse(id);
  if (!idValidation.success) {
    notFound();
  }
  const cleanId = idValidation.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch brand details
  const { data: brand, error: brandError } = await supabase
    .from('brands')
    .select('*')
    .eq('id', cleanId)
    .single();

  if (brandError || !brand) {
    notFound();
  }

  // 2. Fetch contacts for this brand belonging to the creator
  const { data: contacts } = await supabase
    .from('contacts')
    .select('*')
    .eq('brand_id', cleanId)
    .eq('user_id', user.id)
    .order('role', { ascending: true }); // finance first, then marketing, etc.

  // 3. Fetch count of active deals for this brand
  const { count: dealCount } = await supabase
    .from('deals')
    .select('*', { count: 'exact', head: true })
    .eq('brand_id', cleanId)
    .eq('user_id', user.id);

  const typedContacts = (contacts || []) as ContactData[];
  const hasFinanceContact = typedContacts.some((c) => c.role === 'finance');
  const isOwner = brand.created_by === user.id;

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Brand Header & Quick Actions */}
      <BrandDetailHeader
        brand={{
          ...brand,
          contactCount: typedContacts.length,
          hasFinanceContact,
        }}
        isOwner={isOwner}
      />

      {/* Finance Contact Recommendation Callout if Missing */}
      {!hasFinanceContact && (
        <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <Landmark className="size-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Missing Accounts & Finance Contact</p>
              <p className="text-amber-800 dark:text-amber-300 mt-0.5">
                PayTrail sends automated follow-up emails directly to Finance. Without a finance contact, invoices and reminders will fall back to marketing contacts.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Contacts Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-zinc-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Brand Contacts ({typedContacts.length})
            </h2>
          </div>
        </div>

        {typedContacts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {typedContacts.map((contact) => (
              <ContactCard
                key={contact.id}
                contact={contact}
                brandName={brand.name}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center bg-white/50 dark:bg-zinc-900/30">
            <Users className="mx-auto size-8 text-zinc-400 mb-2" />
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              No contacts saved yet
            </h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1 mb-4">
              Add your point of contact at {brand.name} so you never have to search for their email again.
            </p>
          </div>
        )}
      </div>

      {/* Brand Payment Reliability Score (Coming Soon) */}
      <Card className="border-2 border-foreground shadow-hard bg-card overflow-hidden">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 gap-2">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline" className="bg-brand text-brand-foreground font-mono text-[10px] font-bold uppercase tracking-wider">
                Coming soon
              </Badge>
              <span className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider font-semibold">
                Network Intelligence
              </span>
            </div>
            <CardTitle className="text-base font-display font-bold text-foreground flex items-center gap-2">
              <ShieldCheck className="size-4 text-brand" />
              Brand Payment Reliability Score
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Crowdsourced payment promptness analytics across Indian creator collaborations.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pt-2">
            <div className="md:col-span-8 space-y-3 text-xs text-muted-foreground leading-relaxed">
              <p>
                PayTrail tracks real settlement timelines, invoice disputes, and TDS compliance across all participating creators to establish an objective promptness rating for <strong className="text-foreground">{brand.name}</strong>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div className="p-2.5 rounded-lg border border-border bg-muted/40 space-y-1">
                  <div className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Delay Index</div>
                  <div className="text-xs font-semibold text-foreground">Net 30/45 Adherence</div>
                  <div className="text-[10px] text-muted-foreground">Settlement delay avg</div>
                </div>
                <div className="p-2.5 rounded-lg border border-border bg-muted/40 space-y-1">
                  <div className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Tax Compliance</div>
                  <div className="text-xs font-semibold text-foreground">Form 16A Filing</div>
                  <div className="text-[10px] text-muted-foreground">TDS certificate punctuality</div>
                </div>
                <div className="p-2.5 rounded-lg border border-border bg-muted/40 space-y-1">
                  <div className="text-[10px] font-mono text-muted-foreground uppercase font-bold">Dispute Ratio</div>
                  <div className="text-xs font-semibold text-foreground">Revision Friction</div>
                  <div className="text-[10px] text-muted-foreground">Scope creep &amp; deductions</div>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground pt-1">
                Reliability scoring unlocks automatically once 3 or more verified creator invoices are finalized for this brand.
              </p>
            </div>
            <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-border bg-muted/20 text-center space-y-2">
              <div className="relative w-36 h-20 rounded-lg overflow-hidden border border-border">
                <Image
                  src="/images/brand-score.webp"
                  alt="Verified brand reliability score inspection"
                  fill
                  className="object-cover"
                />
              </div>
              <div className="text-xs font-bold text-foreground">Scoring In Calibration</div>
              <p className="text-[10px] text-muted-foreground max-w-[180px]">
                Collecting anonymized settlement data across creator invoices.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Associated Deals Overview */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <FileText className="size-4 text-zinc-500" />
              Brand Deals & Campaigns
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500 mt-0.5">
              Commercial sponsorships logged with {brand.name}.
            </CardDescription>
          </div>

          <Link
            href={`/deals/new?brandId=${brand.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-xs transition-colors"
          >
            <Plus className="size-3.5" />
            <span>Log Deal</span>
          </Link>
        </CardHeader>
        <CardContent>
          {dealCount && dealCount > 0 ? (
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              You have {dealCount} deal{dealCount === 1 ? '' : 's'} logged with {brand.name}.
            </p>
          ) : (
            <div className="py-4 text-center text-xs text-zinc-500">
              No brand deals logged for {brand.name} yet. In Step 3, you will log campaigns, deliverables, and payment terms.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
