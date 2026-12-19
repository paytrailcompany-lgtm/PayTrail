import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  HelpCircle,
  Mail,
  Clock,
  CreditCard,
  MessageSquare,
  Wrench,
  FileQuestion,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { siteConfig } from '@/lib/site-config';
import { ContactForm } from '@/components/contact/contact-form';
import { SupportEmailLink } from '@/components/shared/support-email-link';
import { WhatsAppIcon } from '@/components/shared/social-icons';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { HELP_ARTICLES } from '@/lib/help-articles';
import { formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Help & Support | PayTrail',
  description: 'Creator support desk, direct WhatsApp assistance, billing help, and platform guides.',
};

export default async function InAppHelpPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?redirectTo=/help');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name, plan')
    .eq('id', user.id)
    .single();

  // Load creator's recent support inquiries if any
  const { data: pastInquiries } = await supabase
    .from('support_inquiries')
    .select('id, subject, status, created_at, replied_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(5);

  const creatorName = profile?.full_name || profile?.business_name || '';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-8">
      {/* 1. Header */}
      <div className="pb-6 border-b border-border/80">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-tint border border-brand/30 text-[11px] font-mono font-bold text-brand-dark uppercase tracking-wider mb-2">
          <HelpCircle className="size-3.5" />
          Creator Support Desk
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground font-display">
          Help &amp; Support Center
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          Have a question about invoices, brand payment follow-ups, or your {profile?.plan || 'Free'} plan? We&apos;re here to assist.
        </p>
      </div>

      {/* 2. Direct Support Channels (3 Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: WhatsApp Support */}
        {siteConfig.hasWhatsApp && siteConfig.defaultWhatsAppUrl ? (
          <div className="p-5 rounded-2xl border-2 border-emerald-600/30 bg-emerald-500/10 dark:bg-emerald-950/20 shadow-hard flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="size-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                <WhatsAppIcon className="size-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-sm text-foreground">
                  Official WhatsApp Desk
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Fastest for active creator deals
                </p>
              </div>
            </div>
            <a
              href={siteConfig.defaultWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 w-full px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors shadow-xs touch-manipulation"
            >
              <WhatsAppIcon className="size-4 shrink-0" />
              <span>Chat on WhatsApp</span>
            </a>
          </div>
        ) : (
          <div className="p-5 rounded-2xl border-2 border-foreground/15 bg-card shadow-hard space-y-2">
            <div className="size-10 rounded-xl bg-brand-tint border border-brand/30 text-brand-dark flex items-center justify-center">
              <MessageSquare className="size-5" />
            </div>
            <h3 className="font-display font-bold text-sm text-foreground">
              Direct Support
            </h3>
            <p className="text-xs text-muted-foreground">
              Submit your inquiry below and we&apos;ll reply via email.
            </p>
          </div>
        )}

        {/* Card 2: Support Email */}
        <div className="p-5 rounded-2xl border-2 border-foreground/15 bg-card shadow-hard flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="size-10 rounded-xl bg-brand-tint border border-brand/30 text-brand-dark flex items-center justify-center">
              <Mail className="size-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-sm text-foreground">
                Email Support
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {siteConfig.responseTimeNote}
              </p>
            </div>
          </div>
          <div>
            <SupportEmailLink variant="pill" allowCopy={true} />
          </div>
        </div>

        {/* Card 3: Operating Hours */}
        <div className="p-5 rounded-2xl border-2 border-foreground/15 bg-card shadow-hard flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="size-10 rounded-xl bg-muted border border-border text-foreground flex items-center justify-center">
              <Clock className="size-5 text-brand" />
            </div>
            <div>
              <h3 className="font-display font-bold text-sm text-foreground">
                Operating Hours
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Indian Standard Time (IST)
              </p>
            </div>
          </div>
          <div className="text-xs font-semibold text-foreground">
            {siteConfig.supportHours}
          </div>
        </div>
      </div>

      {/* 3. Quick Resource Shortcuts */}
      <div className="space-y-3">
        <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground">
          Quick Self-Service Resources
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            href="/settings?tab=billing"
            className="p-4 rounded-xl border border-border bg-card hover:border-brand transition-colors flex items-center justify-between group"
          >
            <div className="flex items-center gap-2.5">
              <CreditCard className="size-4 text-brand" />
              <div className="text-xs">
                <div className="font-bold text-foreground">Billing &amp; Plans</div>
                <div className="text-[11px] text-muted-foreground">Manage subscription</div>
              </div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground group-hover:text-brand transition-colors" />
          </Link>

          <Link
            href="/settings"
            className="p-4 rounded-xl border border-border bg-card hover:border-brand transition-colors flex items-center justify-between group"
          >
            <div className="flex items-center gap-2.5">
              <MessageSquare className="size-4 text-brand" />
              <div className="text-xs">
                <div className="font-bold text-foreground">WhatsApp Rules</div>
                <div className="text-[11px] text-muted-foreground">Reminder schedules</div>
              </div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground group-hover:text-brand transition-colors" />
          </Link>

          <Link
            href="/tools"
            className="p-4 rounded-xl border border-border bg-card hover:border-brand transition-colors flex items-center justify-between group"
          >
            <div className="flex items-center gap-2.5">
              <Wrench className="size-4 text-brand" />
              <div className="text-xs">
                <div className="font-bold text-foreground">Creator Tools</div>
                <div className="text-[11px] text-muted-foreground">TDS &amp; GST calculators</div>
              </div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground group-hover:text-brand transition-colors" />
          </Link>

          <Link
            href="/#faq"
            className="p-4 rounded-xl border border-border bg-card hover:border-brand transition-colors flex items-center justify-between group"
          >
            <div className="flex items-center gap-2.5">
              <FileQuestion className="size-4 text-brand" />
              <div className="text-xs">
                <div className="font-bold text-foreground">Creator FAQ</div>
                <div className="text-[11px] text-muted-foreground">Common questions</div>
              </div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground group-hover:text-brand transition-colors" />
          </Link>
        </div>
      </div>

      {/* 4. Help Center Knowledge Base (12 Starter Articles) */}
      <div className="space-y-4 pt-2">
        <div className="space-y-1">
          <h2 className="text-lg font-bold font-display text-foreground">
            Guides &amp; Documentation ({HELP_ARTICLES.length} articles)
          </h2>
          <p className="text-xs text-muted-foreground">
            Step-by-step answers covering WhatsApp consent, GST vs Bill of Supply, TDS, and DPDP controls.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {HELP_ARTICLES.map((article) => (
            <details
              key={article.id}
              className="group rounded-xl border border-border bg-card p-4 open:border-brand/50 transition-colors"
            >
              <summary className="cursor-pointer list-none space-y-1">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-brand-dark">
                  {article.category}
                </div>
                <div className="font-display font-bold text-sm text-foreground flex items-center justify-between gap-2">
                  <span>{article.title}</span>
                  <ChevronRight className="size-4 text-muted-foreground shrink-0 transition-transform group-open:rotate-90" />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {article.summary}
                </p>
              </summary>
              <ul className="mt-3 pt-3 border-t border-border space-y-1.5 text-xs text-foreground/85 list-disc pl-4">
                {article.steps.map((step, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </div>

      {/* 5. Contact Form Section */}
      <div className="space-y-4 pt-2">
        <div className="space-y-1">
          <h2 className="text-lg font-bold font-display text-foreground">
            Send a Support Message
          </h2>
          <p className="text-xs text-muted-foreground">
            Our team will review your account details and reply to{' '}
            <strong className="text-foreground">{user.email}</strong> within {siteConfig.responseTimeNote.toLowerCase()}.
          </p>
        </div>

        <ContactForm
          initialEmail={user.email || ''}
          initialName={creatorName}
          defaultTopic="technical"
        />
      </div>

      {/* 5. Past Inquiries (if any exist) */}
      {pastInquiries && pastInquiries.length > 0 && (
        <Card className="border border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold font-display">
              Your Recent Support Tickets
            </CardTitle>
            <CardDescription className="text-xs">
              Previous messages submitted from your account.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {pastInquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-1">
                    <div className="font-semibold text-foreground">
                      {inq.subject}
                    </div>
                    <div className="text-[11px] font-mono text-muted-foreground">
                      Ticket: {inq.id} &bull; Submitted {formatDate(inq.created_at)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase',
                        inq.status === 'replied'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : inq.status === 'open'
                          ? 'bg-brand/10 text-brand'
                          : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {inq.status === 'replied' ? 'Replied' : inq.status === 'open' ? 'In Review' : 'Closed'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
