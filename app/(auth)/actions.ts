'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { hashIpForAudit } from '@/lib/dpdp/hashing';
import {
  loginSchema,
  signupSchema,
  forgotPasswordSchema,
  updatePasswordSchema,
} from '@/lib/validations/auth';
import { sanitizeRedirectUrl } from '@/lib/security/redirect';
import { rateLimitAuth, checkRateLimit } from '@/lib/security/ratelimit';
import { logAuditEvent } from '@/lib/audit';
import { sendSecurityAlert } from '@/lib/security/alerts';
import { getAdminSessionCookieName } from '@/lib/security/admin-session';

function extractClientIp(headerList: Headers): string {
  const realIp = headerList.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwardedFor = headerList.get('x-forwarded-for');
  return forwardedFor ? forwardedFor.split(',')[0].trim() : 'unknown';
}

export type AuthActionResult = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
};

export async function loginAction(
  prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  const rawData = {
    email: formData.get('email'),
    password: formData.get('password'),
  };

  const validation = loginSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please correct the highlighted fields.',
    };
  }

  const { email, password } = validation.data;

  // Rate Limiting & Brute-Force Guard (Per-IP & Per-Account dispatched concurrently)
  const headerList = await headers();
  const clientIp = extractClientIp(headerList);

  const [ipLimit, rateLimit] = await Promise.all([
    checkRateLimit(`auth:ip:${clientIp}`, 10, 60, { isSensitive: true }),
    rateLimitAuth(`${clientIp}:${email.toLowerCase()}`),
  ]);

  if (!ipLimit.success) {
    return {
      error: 'Too many authentication attempts from this network. Please wait 60 seconds before trying again.',
    };
  }

  if (!rateLimit.success) {
    return {
      error: 'Too many authentication attempts. Please wait 60 seconds before trying again.',
    };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes('placeholder')) {
    return {
      error:
        'Supabase is not configured yet. Please add your real Supabase Project URL and Anon Key in .env.local to sign in.',
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    const isOwnerTarget = Boolean(
      process.env.OWNER_EMAIL &&
      email.trim().toLowerCase() === process.env.OWNER_EMAIL.trim().toLowerCase()
    );

    // Asynchronous non-blocking security alert: never block user response
    void sendSecurityAlert({
      type: 'FAILED_LOGIN_SPIKE',
      severity: isOwnerTarget ? 'HIGH' : 'MEDIUM',
      source: isOwnerTarget ? 'auth_owner_password_attempt' : 'auth_password_login',
      details: isOwnerTarget
        ? { target: 'owner_account' }
        : { emailAttempt: email.replace(/(?<=^.).*(?=@)/, '***') },
      ip: clientIp,
    }).catch(console.error);

    return {
      error:
        'Invalid email or password. If you originally registered with Google, please use the "Continue with Google" button above.',
    };
  }

  if (data.user) {
    // Enforce email confirmation before allowing dashboard access (when required)
    if (!data.user.email_confirmed_at && process.env.NODE_ENV === 'production') {
      return {
        error: 'Please verify your email address via the link sent to your inbox before accessing PayTrail.',
      };
    }

    // Record login audit event asynchronously without blocking user navigation
    void logAuditEvent({
      userId: data.user.id,
      action: 'login',
      entityType: 'auth',
      entityId: data.user.id,
      metadata: { method: 'password' },
    }).catch(console.error);

    // Check if onboarding is completed
    const { data: profile } = await supabase
      .from('profiles')
      .select('onboarding_completed')
      .eq('id', data.user.id)
      .single();

    if (!profile || !profile.onboarding_completed) {
      redirect('/onboarding');
    }
  }

  const rawRedirect = formData.get('redirectTo') as string;
  const safeRedirect = sanitizeRedirectUrl(rawRedirect, '/dashboard');
  redirect(safeRedirect);
}

export async function signupAction(
  prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  const rawData = {
    fullName: formData.get('fullName'),
    businessName: formData.get('businessName'),
    email: formData.get('email'),
    password: formData.get('password'),
    isAdult: formData.get('isAdult'),
    acceptTermsAndPrivacy: formData.get('acceptTermsAndPrivacy'),
    optInMarketing: formData.get('optInMarketing'),
    optInWhatsApp: formData.get('optInWhatsApp'),
  };

  const validation = signupSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please review and fix the validation errors below.',
    };
  }

  const {
    fullName,
    businessName,
    email,
    password,
    optInMarketing,
    optInWhatsApp,
  } = validation.data;
  const rawPlan = formData.get('plan') as string;
  const plan =
    rawPlan === 'basic' || rawPlan === 'pro' || rawPlan === 'intermediate' || rawPlan === 'free'
      ? rawPlan
      : 'free';
  const rawBilling = formData.get('billing') as string;
  const billing = rawBilling === 'yearly' ? 'yearly' : 'monthly';

  // Rate Limiting on Signups
  const headerList = await headers();
  const clientIp = extractClientIp(headerList);

  const rateLimit = await rateLimitAuth(`signup:${clientIp}`);
  if (!rateLimit.success) {
    return {
      error: 'Account registration limit reached from this network. Please wait a minute before trying again.',
    };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes('placeholder')) {
    return {
      error:
        'Supabase is not configured yet. Please add your real Supabase Project URL and Anon Key in .env.local to create an account.',
    };
  }

  const supabase = await createClient();

  const baseAppUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const cleanIntendedPlan = plan === 'intermediate' ? 'pro' : plan;
  const emailCallbackUrl =
    cleanIntendedPlan === 'basic' || cleanIntendedPlan === 'pro'
      ? `${baseAppUrl}/auth/callback?next=${encodeURIComponent(`/checkout?plan=${cleanIntendedPlan}&billing=${billing}`)}`
      : `${baseAppUrl}/auth/callback`;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: emailCallbackUrl,
      data: {
        full_name: fullName,
        business_name: businessName || fullName || '',
        intended_plan: plan,
        intended_billing: billing,
        is_adult_confirmed: true,
        accepted_privacy_version: '1.0.0',
        accepted_terms_version: '1.0.0',
      },
    },
  });

  if (data?.user?.id) {
    try {
      const serviceClient = createServiceClient();
      const ipHash = hashIpForAudit(clientIp);
      const userAgent = headerList.get('user-agent') || 'unknown';
      const nowIso = new Date().toISOString();

      // Seed initial immutable consent records
      await serviceClient.from('consent_records').insert([
        {
          user_id: data.user.id,
          purpose: 'core_service',
          status: 'granted',
          notice_version: '1.0.0',
          channel: 'signup',
          ip_hash: ipHash,
          user_agent: userAgent,
          timestamp: nowIso,
        },
        {
          user_id: data.user.id,
          purpose: 'marketing_emails',
          status: optInMarketing ? 'granted' : 'withdrawn',
          notice_version: '1.0.0',
          channel: 'signup',
          ip_hash: ipHash,
          user_agent: userAgent,
          timestamp: nowIso,
        },
        {
          user_id: data.user.id,
          purpose: 'whatsapp_notifications',
          status: optInWhatsApp ? 'granted' : 'withdrawn',
          notice_version: '1.0.0',
          channel: 'signup',
          ip_hash: ipHash,
          user_agent: userAgent,
          timestamp: nowIso,
        },
      ]);
    } catch {
      // Non-blocking for registration flow
    }
  }

  if (error) {
    const isOwnerTarget = Boolean(
      process.env.OWNER_EMAIL &&
      email.trim().toLowerCase() === process.env.OWNER_EMAIL.trim().toLowerCase()
    );

    if (isOwnerTarget) {
      await sendSecurityAlert({
        type: 'FAILED_LOGIN_SPIKE',
        severity: 'HIGH',
        source: 'auth_signup_owner_impersonation',
        details: { target: 'owner_account_signup_attempt' },
        ip: clientIp,
      });
    } else {
      await sendSecurityAlert({
        type: 'FAILED_LOGIN_SPIKE',
        severity: 'MEDIUM',
        source: 'auth_signup',
        details: { emailAttempt: email.replace(/(?<=^.).*(?=@)/, '***') },
        ip: clientIp,
      });
    }

    // Anti-enumeration: Always return generic success when an email already exists or conflicts
    const lowerErr = (error.message || '').toLowerCase();
    if (
      isOwnerTarget ||
      lowerErr.includes('already registered') ||
      lowerErr.includes('already exists') ||
      error.code === 'user_already_exists'
    ) {
      return { success: true };
    }

    return {
      error: 'Unable to process registration right now. Please verify your details and try again.',
    };
  }

  // If session is already created (e.g. email confirmations disabled or instant session)
  if (data.session && data.user) {
    if (plan === 'basic' || plan === 'pro' || plan === 'intermediate') {
      const cleanPlan = plan === 'intermediate' ? 'pro' : plan;
      redirect(`/checkout?plan=${cleanPlan}&billing=${billing}`);
    }
    redirect('/onboarding');
  }

  return {
    success: true,
  };
}

export async function requestPasswordResetAction(
  prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  const validation = forgotPasswordSchema.safeParse({
    email: formData.get('email'),
  });

  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please enter a valid email address.',
    };
  }

  const headerList = await headers();
  const clientIp = extractClientIp(headerList);
  const { email } = validation.data;

  const ipLimit = await checkRateLimit(`auth:reset_ip:${clientIp}`, 10, 60, { isSensitive: true });
  if (!ipLimit.success) {
    return {
      error: 'Too many password reset requests from this network. Please wait a minute before trying again.',
    };
  }

  const rl = await rateLimitAuth(`reset:${clientIp}:${email.toLowerCase()}`);
  if (!rl.success) {
    return {
      error: 'Too many password reset requests. Please wait a minute before trying again.',
    };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes('placeholder')) {
    return {
      error: 'Authentication service is not configured.',
    };
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const supabase = await createClient();

  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${appUrl}/auth/callback?next=/update-password`,
  });

  // Anti-enumeration: ALWAYS return uniform success whether or not the account exists
  return { success: true };
}

export async function updatePasswordAction(
  prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  const validation = updatePasswordSchema.safeParse({
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please meet all password strength requirements.',
    };
  }

  const headerList = await headers();
  const clientIp = extractClientIp(headerList);
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your recovery link has expired or is invalid. Please request a new reset email.' };
  }

  const rl = await rateLimitAuth(`update_pw:${clientIp}:${user.id}`);
  if (!rl.success) {
    return { error: 'Too many attempts. Please try again shortly.' };
  }

  const { error } = await supabase.auth.updateUser({
    password: validation.data.password,
  });

  if (error) {
    return { error: 'Unable to update password. Please choose a stronger password or request a new link.' };
  }

  await logAuditEvent({
    userId: user.id,
    action: 'password_updated',
    entityType: 'auth',
    entityId: user.id,
  });

  redirect('/dashboard');
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();

  const cookieStore = await cookies();
  cookieStore.delete('pt-view-as');
  cookieStore.delete(getAdminSessionCookieName());

  redirect('/login');
}

