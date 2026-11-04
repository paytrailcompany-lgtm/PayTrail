import { ErrorStateView } from '@/components/errors/error-state-view';

export const metadata = {
  title: '404 - Lost Your Trail | PayTrail',
  description: "The page you're looking for doesn't exist, has been moved, or is no longer available.",
};

export default function NotFound() {
  return <ErrorStateView type="404" />;
}
