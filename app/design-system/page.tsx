import { notFound } from 'next/navigation';
import { DesignSystemClient } from '@/components/design-system/design-system-client';

export default function DesignSystemPage() {
  // Never expose internal design tokens / UI kit showcase in production builds
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return <DesignSystemClient />;
}
