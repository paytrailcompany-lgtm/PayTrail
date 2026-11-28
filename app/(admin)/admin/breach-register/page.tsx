import React from 'react';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { listBreachIncidents } from '@/lib/dpdp/breach-register';
import { BreachRegisterClient } from '@/components/admin/breach-register-client';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Personal Data Breach Register | PayTrail Admin',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminBreachRegisterPage() {
  await getVerifiedAdminContext();
  const incidents = await listBreachIncidents();

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Page Header */}
      <div className="pb-6 border-b border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100 flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
          Personal Data Breach Incident Register
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Statutory incident log supporting Section 8(6) of the Digital Personal Data Protection Act, 2023,
          DPDP Rules, 2025, and CERT-In cybersecurity incident reporting obligations.
        </p>
      </div>

      <BreachRegisterClient initialIncidents={incidents} />
    </div>
  );
}
