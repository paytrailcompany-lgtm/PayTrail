import { redirect } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/server';
import { CheckoutSuccessView } from '@/components/checkout/checkout-success-view';
import { ThemeToggle } from '@/components/shared/theme-toggle';

export const metadata = {
  title: 'Subscription Status | PayTrail',
  description: 'Authoritative payment verification for your PayTrail subscription.',
};

interface SuccessPageProps {
  searchParams: Promise<{
    sub?: string;
  }>;
}

export default async function CheckoutSuccessPage({ searchParams }: SuccessPageProps) {
  const params = await searchParams;
  const subId = params.sub;

  if (!subId) {
    redirect('/dashboard');
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col justify-between py-6 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto w-full">
        {/* Header */}
        <header className="flex items-center justify-between pb-6 border-b-2 border-foreground/15">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="size-10 rounded-xl bg-white border-2 border-foreground shadow-hard flex items-center justify-center p-0.5 overflow-hidden">
              <Image
                src="/images/logo-mark.webp"
                alt="PayTrail"
                width={36}
                height={36}
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-display font-black text-xl tracking-tight text-foreground">
              PayTrail
            </span>
          </Link>
          <ThemeToggle variant="dropdown" />
        </header>

        {/* Status Polling View */}
        <main>
          <CheckoutSuccessView subscriptionId={subId} />
        </main>
      </div>

      {/* Footer */}
      <footer className="max-w-4xl mx-auto w-full text-center text-xs text-muted-foreground font-mono">
        PayTrail Creator Finance &bull; Cryptographically Verified Billing
      </footer>
    </div>
  );
}
