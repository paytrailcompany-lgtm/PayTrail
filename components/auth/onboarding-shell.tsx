'use client';

import * as React from 'react';
import { AuthLayout } from '@/components/auth/auth-layout';
import { AuthProductPreview } from '@/components/auth/auth-product-preview';
import { getAuthStrings } from '@/lib/i18n/auth';
import type { Locale } from '@/lib/i18n/types';

export function OnboardingShell({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = React.useState<Locale>('en');
  const t = getAuthStrings(locale);

  return (
    <AuthLayout
      headerAction="login"
      headerActionLabel={t.header.logIn}
      currentLocale={locale}
      onLocaleChange={setLocale}
      leftPanel={<AuthProductPreview strings={t.brandPanel} mascotPose="neutral" />}
      cardAriaLabel="Complete your creator profile"
      cardMaxWidthClassName="max-w-[560px]"
    >
      {children}
    </AuthLayout>
  );
}
