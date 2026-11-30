import { ConfirmEmailClient } from '@/components/auth/confirm-email-client';

export const metadata = {
  title: 'Verify Your Email | PayTrail',
  description: 'Confirm your email address to access your PayTrail creator dashboard.',
};

export default function ConfirmEmailPage() {
  return <ConfirmEmailClient />;
}
