import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { getPrivacyCenterOverviewAction } from '@/lib/dpdp/user-rights-actions';
import { PrivacyCenterClient } from '@/components/privacy/privacy-center-client';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Center | PayTrail',
  description:
    'Exercise your data rights under India’s Digital Personal Data Protection Act, 2023. Download data, manage consents, nominate a representative, or close your account.',
};

export default async function PrivacyCenterPage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/login?redirectTo=/privacy-center');
  }

  const overview = await getPrivacyCenterOverviewAction();
  const data =
    overview.success && overview.data
      ? overview.data
      : ({} as NonNullable<typeof overview.data>);

  return (
    <div className="flex-1 space-y-6 p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className="inline-flex items-center text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors mr-2"
            >
              <ArrowLeft className="mr-1 size-3.5" />
              Settings
            </Link>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="size-3.5" />
              <span>DPDP Act 2023 Controls</span>
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight text-foreground">
            Privacy Center &amp; Data Rights
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Full statutory control over your personal data, unbundled consents, data portability, and grievance redressal.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/privacy"
            target="_blank"
            className="text-xs font-semibold px-3 py-2 rounded-xl border border-border bg-secondary hover:bg-secondary/80 text-foreground transition-colors"
          >
            View Full Policy &rarr;
          </Link>
        </div>
      </div>

      {/* Main Privacy Center Client */}
      <PrivacyCenterClient
        initialProfile={data.profile || null}
        initialNomination={data.nomination || null}
        initialActiveDeletion={data.activeDeletion || null}
        initialRequests={data.recentRequests || []}
        initialGrievanceTickets={data.grievanceTickets || []}
      />
    </div>
  );
}
