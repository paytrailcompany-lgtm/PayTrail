import { NormalizedPlanId, BillingCycle } from '@/lib/plans';
import { BillingFormValues } from '@/lib/validations/billing';

export interface BillingProfileRecord extends BillingFormValues {
  id: string;
  userId: string;
  termsAcceptedAt: string;
  termsVersion: string;
  createdAt: string;
  updatedAt: string;
}

export type SubscriptionStatus =
  | 'created'
  | 'authenticated'
  | 'active'
  | 'pending'
  | 'halted'
  | 'cancelled'
  | 'completed'
  | 'expired';

export interface SubscriptionRecord {
  id: string;
  userId: string;
  razorpaySubscriptionId: string;
  razorpayCustomerId: string | null;
  plan: NormalizedPlanId;
  billingCycle: BillingCycle;
  status: SubscriptionStatus;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  cancelledAt: string | null;
  latestPaymentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PendingCheckoutRecord {
  id: string;
  userId: string;
  plan: NormalizedPlanId;
  billingCycle: BillingCycle;
  subscriptionId: string;
  amountPaise: number;
  gstPaise: number;
  totalPaise: number;
  status: 'pending' | 'completed' | 'expired' | 'failed';
  createdAt: string;
}

export interface RazorpaySubscriptionOptions {
  key: string;
  subscription_id: string;
  name: string;
  description: string;
  image?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
}
