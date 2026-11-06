import { ErrorStateView } from '@/components/errors/error-state-view';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "You're Offline | PayTrail",
  description: 'Internet connection is unavailable. Cached PayTrail resources remain active.',
};

export default function OfflinePage() {
  return (
    <main className="min-h-dvh flex items-center justify-center p-4 bg-background">
      <ErrorStateView
        type="network"
        title="You're currently offline."
        description="We couldn't establish an internet connection. PayTrail cached tools remain active, but live financial updates require network access."
        showDashboard={true}
        showBack={true}
      />
    </main>
  );
}
