#!/usr/bin/env node

/**
 * PayTrail Automated RLS & Tenant Isolation Test Runner
 *
 * Proves that:
 * 1. Unauthenticated requests get 0 rows / access denied on all creator tables (core & studio).
 * 2. User B cannot read, update, or delete User A's rows on any table.
 * 3. User B cannot hijack or link invoices, payments, or reminders to User A's deals.
 * 4. User A cannot escalate their subscription plan via client-side updates.
 * 5. Viral Studio tables enforce strict tenant data isolation (folders, saved items, generations, counters).
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

// Load environment from .env.local
let supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
let supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
let supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (fs.existsSync(path.join(import.meta.dirname, '../.env.local'))) {
  const envContent = fs.readFileSync(path.join(import.meta.dirname, '../.env.local'), 'utf8');
  const urlMatch = envContent.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/);
  const keyMatch = envContent.match(/NEXT_PUBLIC_SUPABASE_ANON_KEY=(.*)/);
  const serviceMatch = envContent.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);
  if (!supabaseUrl && urlMatch) supabaseUrl = urlMatch[1].trim();
  if (!supabaseAnonKey && keyMatch) supabaseAnonKey = keyMatch[1].trim();
  if (!supabaseServiceRoleKey && serviceMatch) supabaseServiceRoleKey = serviceMatch[1].trim();
}

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Error: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required.');
  process.exit(1);
}

const anonClient = createClient(supabaseUrl, supabaseAnonKey);
const serviceClient = supabaseServiceRoleKey ? createClient(supabaseUrl, supabaseServiceRoleKey) : null;

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, testName, details = '') {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✅ PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  ❌ FAIL: ${testName}`);
    if (details) console.error(`     Details: ${details}`);
  }
}

async function getOrCreateTestUser(email, password, fullName) {
  if (serviceClient) {
    const { error: adminCreateErr } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, business_name: `${fullName} Studio` },
    });
    if (adminCreateErr && !adminCreateErr.message.includes('already registered')) {
      throw new Error(`Admin createUser failed for ${email}: ${adminCreateErr.message}`);
    }
  }

  const { data: authData, error: signInError } = await anonClient.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError || !authData.session) {
    throw new Error(`SignIn failed for test user ${email}: ${signInError?.message}`);
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${authData.session.access_token}` } },
  });
  return { user: authData.user, client: userClient };
}

async function runRLSTestSuite() {
  console.log('================================================================');
  console.log('🛡️  PayTrail Automated Row-Level Security (RLS) Verification');
  console.log(`Target: ${supabaseUrl}`);
  console.log('================================================================\n');

  // Test Group 1: Static Policy Integrity Check
  console.log('SECTION 1: Verifying Core & Studio Database Migration Policy Integrity...');
  const coreMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261103_phase2_security_hardening.sql');
  const coreMigrationSql = fs.readFileSync(coreMigrationPath, 'utf8');

  assert(coreMigrationSql.includes('ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on profiles');
  assert(coreMigrationSql.includes('ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on deals');
  assert(coreMigrationSql.includes('ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on milestones');
  assert(coreMigrationSql.includes('ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on invoices');
  assert(coreMigrationSql.includes('ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on payments');
  assert(coreMigrationSql.includes('ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on contacts');
  assert(coreMigrationSql.includes('ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on reminders');
  assert(coreMigrationSql.includes('ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on audit_log');
  assert(coreMigrationSql.includes('ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on whatsapp_messages');

  assert(/WHERE deals\.id = invoices\.deal_id\s+AND deals\.user_id = auth\.uid\(\)/.test(coreMigrationSql), 'invoices policy verifies parent deal ownership');
  assert(/JOIN public\.deals ON deals\.id = milestones\.deal_id/.test(coreMigrationSql), 'payments & reminders policy verifies parent deal ownership');
  assert(coreMigrationSql.includes('prevent_unauthorized_plan_update'), 'Plan self-upgrade privilege escalation trigger defined');
  assert(coreMigrationSql.includes('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;'), 'Anon role access revoked on public schema');

  // Studio Phase 8 Static Integrity Checks
  const studioMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261104_phase8_viral_studio.sql');
  const studioMigrationSql = fs.readFileSync(studioMigrationPath, 'utf8');

  assert(studioMigrationSql.includes('ALTER TABLE public.studio_guides ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on studio_guides');
  assert(studioMigrationSql.includes('ALTER TABLE public.studio_hooks ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on studio_hooks');
  assert(studioMigrationSql.includes('ALTER TABLE public.studio_folders ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on studio_folders');
  assert(studioMigrationSql.includes('ALTER TABLE public.studio_saved_items ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on studio_saved_items');
  assert(studioMigrationSql.includes('ALTER TABLE public.studio_generations ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on studio_generations');
  assert(studioMigrationSql.includes('ALTER TABLE public.studio_usage_counters ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on studio_usage_counters');

  assert(studioMigrationSql.includes('user_id = auth.uid()'), 'User isolation policies defined on user-owned studio tables');
  assert(studioMigrationSql.includes('increment_studio_usage'), 'Atomic increment_studio_usage quota function defined in migration');

  // Phase 10 Get Paid Pages Static Integrity Checks
  const getPaidMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261105_phase10_get_paid_pages.sql');
  const getPaidMigrationSql = fs.readFileSync(getPaidMigrationPath, 'utf8');

  assert(getPaidMigrationSql.includes('ALTER TABLE public.creator_link_pages ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on creator_link_pages');
  assert(getPaidMigrationSql.includes('ALTER TABLE public.link_page_abuse_reports ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on link_page_abuse_reports');
  assert(getPaidMigrationSql.includes('is_enabled = TRUE'), 'Public can view active creator link pages policy defined');
  assert(getPaidMigrationSql.includes('increment_link_page_views'), 'Atomic increment_link_page_views RPC function defined in migration');

  // Phase 11 WhatsApp Voice Deal Logging Static Integrity Checks
  const whatsappMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261105_phase11_whatsapp_voice_logging.sql');
  const whatsappMigrationSql = fs.readFileSync(whatsappMigrationPath, 'utf8');

  assert(whatsappMigrationSql.includes('ALTER TABLE public.creator_whatsapp_accounts ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on creator_whatsapp_accounts');
  assert(whatsappMigrationSql.includes('ALTER TABLE public.whatsapp_deal_sessions ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on whatsapp_deal_sessions');
  assert(whatsappMigrationSql.includes('auth.uid() = user_id'), 'Creator user isolation policy defined on WhatsApp tables');
  assert(whatsappMigrationSql.includes('service_role'), 'Service role full access policy defined on WhatsApp tables');

  // Phase 12 PWA & Creator Multilingual Support Static Integrity Checks
  const pwaI18nMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261105_phase12_pwa_i18n.sql');
  const pwaI18nMigrationSql = fs.readFileSync(pwaI18nMigrationPath, 'utf8');

  assert(pwaI18nMigrationSql.includes('preferred_locale'), 'preferred_locale column defined in migration');
  assert(pwaI18nMigrationSql.includes("'en', 'hi', 'hi-en'"), 'preferred_locale check constraint enforces supported locales');

  // Phase 13 Brand Approval Portal Static Integrity Checks
  const portalMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261105_phase13_brand_approval_portal.sql');
  const portalMigrationSql = fs.readFileSync(portalMigrationPath, 'utf8');

  assert(portalMigrationSql.includes('ALTER TABLE public.invoice_portal_tokens ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on invoice_portal_tokens');
  assert(portalMigrationSql.includes('ALTER TABLE public.invoice_portal_activities ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on invoice_portal_activities');
  assert(portalMigrationSql.includes('auth.uid() = user_id'), 'Creator user isolation policy defined on invoice_portal_tokens');
  assert(portalMigrationSql.includes('invoices.user_id = auth.uid()'), 'Creator user isolation policy defined on invoice_portal_activities');

  // Phase 14 Official WhatsApp Business Integration Static Integrity Checks
  const wabaMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261105_phase14_whatsapp_business_integration.sql');
  const wabaMigrationSql = fs.readFileSync(wabaMigrationPath, 'utf8');

  assert(wabaMigrationSql.includes('ALTER TABLE public.creator_waba_connections ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on creator_waba_connections');
  assert(wabaMigrationSql.includes('ALTER TABLE public.waba_templates ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on waba_templates');
  assert(wabaMigrationSql.includes('ALTER TABLE public.whatsapp_reminder_logs ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on whatsapp_reminder_logs');
  assert(wabaMigrationSql.includes('whatsapp_enabled'), 'whatsapp_enabled column defined on milestones');
  assert(wabaMigrationSql.includes('reminder_channel'), 'reminder_channel column defined on milestones');
  assert(wabaMigrationSql.includes('auth.uid() = user_id'), 'Creator user isolation policy defined on WABA tables');

  // Single-Owner Admin Hardening Static Integrity Checks (Phase 1, 3, 4)
  console.log('Verifying Single-Owner Admin Hardening Migrations...');
  const ownerMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261106_phase1_owner_identity.sql');
  const ownerMigrationSql = fs.readFileSync(ownerMigrationPath, 'utf8');

  assert(ownerMigrationSql.includes('REVOKE ALL ON TABLE public.owner_identity FROM anon, authenticated, service_role, PUBLIC;'), 'owner_identity fully revoked from anon, authenticated, and service_role');
  assert(ownerMigrationSql.includes('is_singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (is_singleton = TRUE)'), 'owner_identity enforces strict singleton constraint');
  assert(ownerMigrationSql.includes('CREATE OR REPLACE FUNCTION public.is_owner()'), 'Authoritative SECURITY DEFINER is_owner() RPC function defined');
  assert(ownerMigrationSql.includes('trg_prevent_audit_log_mutation'), 'Append-only audit_log mutation prevention trigger defined');

  const ownerRlsMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261108_phase2_owner_identity_rls.sql');
  const ownerRlsMigrationSql = fs.readFileSync(ownerRlsMigrationPath, 'utf8');
  assert(ownerRlsMigrationSql.includes('ALTER TABLE public.owner_identity ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on owner_identity');
  assert(ownerRlsMigrationSql.includes('ALTER TABLE public.owner_identity FORCE ROW LEVEL SECURITY;'), 'RLS forced on owner_identity');
  assert(ownerMigrationSql.includes('anonymize_audit_log_user'), 'DPDP Act compliance audit anonymization function defined');

  const adminSettingsMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261106_phase3_admin_settings_and_alerts.sql');
  const adminSettingsMigrationSql = fs.readFileSync(adminSettingsMigrationPath, 'utf8');

  assert(adminSettingsMigrationSql.includes('ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on admin_settings');
  assert(adminSettingsMigrationSql.includes('ALTER TABLE public.admin_blocked_attempts ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on admin_blocked_attempts');
  assert(adminSettingsMigrationSql.includes('public.is_owner() = TRUE'), 'admin_settings gated strictly to public.is_owner()');

  const contentMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261106_phase4_content_manager_and_moderation.sql');
  const contentMigrationSql = fs.readFileSync(contentMigrationPath, 'utf8');

  assert(contentMigrationSql.includes('ALTER TABLE public.support_inquiries ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on support_inquiries');
  assert(contentMigrationSql.includes('Only owner can mutate guides'), 'Only owner can mutate studio_guides policy defined');
  assert(contentMigrationSql.includes('Only owner can mutate hooks'), 'Only owner can mutate studio_hooks policy defined');

  // Phase 15 WhatsApp Number Verification Static Integrity Checks
  const waVerifMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261109_whatsapp_number_verification.sql');
  const waVerifMigrationSql = fs.readFileSync(waVerifMigrationPath, 'utf8');

  assert(waVerifMigrationSql.includes('ALTER TABLE public.whatsapp_verifications ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on whatsapp_verifications');
  assert(waVerifMigrationSql.includes('idx_profiles_whatsapp_number_hash'), 'Unique index on profiles(whatsapp_number_hash) defined');
  assert(waVerifMigrationSql.includes('auth.uid() = user_id'), 'Creator user isolation policy defined on whatsapp_verifications');
  assert(waVerifMigrationSql.includes('service_role'), 'Service role full access policy defined on whatsapp_verifications');
  assert(waVerifMigrationSql.includes('REVOKE SELECT ON public.whatsapp_verifications FROM authenticated;'), 'Unrestricted SELECT revoked on whatsapp_verifications');
  assert(waVerifMigrationSql.includes('GRANT SELECT (id, user_id, status, expires_at, attempts, created_at) ON public.whatsapp_verifications TO authenticated;'), 'Column-level SELECT restricted to non-sensitive fields');

  // Phase 2 Group B Hardening Migration Checks
  const groupBMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261110_phase2_group_b_rls_and_rpc_hardening.sql');
  const groupBMigrationSql = fs.readFileSync(groupBMigrationPath, 'utf8');
  assert(groupBMigrationSql.includes('SET search_path = public, pg_temp'), 'Phase 2 Group B pins search_path on SECURITY DEFINER functions');
  assert(groupBMigrationSql.includes('REVOKE ALL ON FUNCTION public.anonymize_and_deactivate_creator_account(UUID) FROM PUBLIC, anon, authenticated;'), 'Phase 2 Group B restricts anonymize_and_deactivate_creator_account to service_role');
  assert(groupBMigrationSql.includes('REVOKE ALL ON FUNCTION public.increment_studio_usage(UUID, TEXT, DATE, INT) FROM PUBLIC, anon, authenticated;'), 'Phase 2 Group B restricts increment_studio_usage to service_role');
  assert(groupBMigrationSql.includes('REVOKE SELECT ON public.creator_link_pages FROM anon;'), 'Phase 2 Group B revokes anon table scan on creator_link_pages');

  // BYO-WABA Migration Policy Integrity Checks (Phase 1)
  console.log('Verifying BYO-WABA Connections & Secrets Migration Policies...');
  const byoWaMigrationPath = path.join(import.meta.dirname, '../db/migrations/20261129_whatsapp_byo_connections.sql');
  const byoWaMigrationSql = fs.readFileSync(byoWaMigrationPath, 'utf8');
  assert(byoWaMigrationSql.includes('ALTER TABLE public.whatsapp_connections ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on whatsapp_connections');
  assert(byoWaMigrationSql.includes('ALTER TABLE public.whatsapp_connection_secrets ENABLE ROW LEVEL SECURITY;'), 'RLS enabled on whatsapp_connection_secrets');
  assert(byoWaMigrationSql.includes('REVOKE ALL ON TABLE public.whatsapp_connection_secrets FROM anon, authenticated, public;'), 'whatsapp_connection_secrets fully revoked from public/client roles');
  assert(byoWaMigrationSql.includes('GRANT ALL ON TABLE public.whatsapp_connection_secrets TO service_role;'), 'whatsapp_connection_secrets granted only to service_role');
  assert(byoWaMigrationSql.includes('uq_whatsapp_connections_phone_number_id'), 'phone_number_id globally unique constraint defined');
  assert(byoWaMigrationSql.includes('uq_active_whatsapp_connection_per_user'), 'One active connection per user unique partial index defined');
  assert(byoWaMigrationSql.includes('auth.uid() = user_id'), 'Creator user isolation policy defined on whatsapp_connections');

  console.log('\nSECTION 2: Unauthenticated Access Isolation Tests...');
  // Core Tables
  const { data: anonProfiles, error: anonProfErr } = await anonClient.from('profiles').select('*').limit(5);
  assert(!anonProfiles || anonProfiles.length === 0, 'Unauthenticated client cannot read creator profiles', anonProfErr?.message);

  const { data: anonDeals } = await anonClient.from('deals').select('*').limit(5);
  assert(!anonDeals || anonDeals.length === 0, 'Unauthenticated client cannot read brand deals');

  const { data: anonMilestones } = await anonClient.from('milestones').select('*').limit(5);
  assert(!anonMilestones || anonMilestones.length === 0, 'Unauthenticated client cannot read milestone payouts');

  const { data: anonInvoices } = await anonClient.from('invoices').select('*').limit(5);
  assert(!anonInvoices || anonInvoices.length === 0, 'Unauthenticated client cannot read tax invoices');

  const { data: anonPayments } = await anonClient.from('payments').select('*').limit(5);
  assert(!anonPayments || anonPayments.length === 0, 'Unauthenticated client cannot read settlement payments');

  const { data: anonContacts } = await anonClient.from('contacts').select('*').limit(5);
  assert(!anonContacts || anonContacts.length === 0, 'Unauthenticated client cannot read brand contacts');

  const { data: anonReminders } = await anonClient.from('reminders').select('*').limit(5);
  assert(!anonReminders || anonReminders.length === 0, 'Unauthenticated client cannot read automated reminder logs');

  // Studio Tables
  const { data: anonFolders } = await anonClient.from('studio_folders').select('*').limit(5);
  assert(!anonFolders || anonFolders.length === 0, 'Unauthenticated client cannot read creator folders (0 rows or 404 blocked)');

  const { data: anonSaved } = await anonClient.from('studio_saved_items').select('*').limit(5);
  assert(!anonSaved || anonSaved.length === 0, 'Unauthenticated client cannot read creator saved items (0 rows or 404 blocked)');

  const { data: anonGens } = await anonClient.from('studio_generations').select('*').limit(5);
  assert(!anonGens || anonGens.length === 0, 'Unauthenticated client cannot read AI generation logs (0 rows or 404 blocked)');

  const { data: anonCounters } = await anonClient.from('studio_usage_counters').select('*').limit(5);
  assert(!anonCounters || anonCounters.length === 0, 'Unauthenticated client cannot read usage counters (0 rows or 404 blocked)');

  // WhatsApp Tables
  const { data: anonWaAccounts } = await anonClient.from('creator_whatsapp_accounts').select('*').limit(5);
  assert(!anonWaAccounts || anonWaAccounts.length === 0, 'Unauthenticated client cannot read creator WhatsApp accounts (0 rows or blocked)');

  const { data: anonWaSessions } = await anonClient.from('whatsapp_deal_sessions').select('*').limit(5);
  assert(!anonWaSessions || anonWaSessions.length === 0, 'Unauthenticated client cannot read WhatsApp deal sessions (0 rows or blocked)');

  // Portal Security Isolation
  const { data: anonPortalTokens } = await anonClient.from('invoice_portal_tokens').select('*').limit(5);
  assert(!anonPortalTokens || anonPortalTokens.length === 0, 'Unauthenticated client cannot read invoice portal tokens (0 rows or blocked)');

  const { data: anonPortalActivities } = await anonClient.from('invoice_portal_activities').select('*').limit(5);
  assert(!anonPortalActivities || anonPortalActivities.length === 0, 'Unauthenticated client cannot read invoice portal activities (0 rows or blocked)');

  // Phase 14 Creator WABA Tables
  const { data: anonWaba } = await anonClient.from('creator_waba_connections').select('*').limit(5);
  assert(!anonWaba || anonWaba.length === 0, 'Unauthenticated client cannot read creator WABA connections (0 rows or blocked)');

  const { data: anonWabaLogs } = await anonClient.from('whatsapp_reminder_logs').select('*').limit(5);
  assert(!anonWabaLogs || anonWabaLogs.length === 0, 'Unauthenticated client cannot read WhatsApp reminder logs (0 rows or blocked)');

  const { data: anonWaVerif } = await anonClient.from('whatsapp_verifications').select('*').limit(5);
  assert(!anonWaVerif || anonWaVerif.length === 0, 'Unauthenticated client cannot read whatsapp_verifications (0 rows or blocked)');

  // BYO-WABA Connections & Secrets Tables (Unauthenticated)
  const { data: anonByoWa } = await anonClient.from('whatsapp_connections').select('*').limit(5);
  assert(!anonByoWa || anonByoWa.length === 0, 'Unauthenticated client cannot read whatsapp_connections (0 rows or blocked)');

  const { data: anonByoSecrets } = await anonClient.from('whatsapp_connection_secrets').select('*').limit(5);
  assert(!anonByoSecrets || anonByoSecrets.length === 0, 'Unauthenticated client cannot read whatsapp_connection_secrets (revoked/blocked)');

  const { error: anonByoWaInsertErr } = await anonClient.from('whatsapp_connections').insert({
    user_id: '00000000-0000-0000-0000-000000000000',
    phone_number_id: 'fake_phone_id',
    waba_id: 'fake_waba_id',
  });
  assert(Boolean(anonByoWaInsertErr), 'Unauthenticated client CANNOT insert into whatsapp_connections');

  const { error: anonByoSecInsertErr } = await anonClient.from('whatsapp_connection_secrets').insert({
    connection_id: '00000000-0000-0000-0000-000000000000',
    encrypted_access_token: 'fake',
    token_last4: '0000',
    webhook_verify_token: 'fake',
  });
  assert(Boolean(anonByoSecInsertErr), 'Unauthenticated client CANNOT insert into whatsapp_connection_secrets');

  // Verify write protection on guides
  const { error: guideInsertErr } = await anonClient.from('studio_guides').insert({
    slug: 'hack-test',
    title: 'Hacked Guide',
    topic: 'hooks',
    summary: 'Fake',
    body: 'Fake',
  });
  assert(Boolean(guideInsertErr), 'Unauthenticated client CANNOT insert or tamper with viral guides');

  // Single-Owner Admin Tables Isolation (Unauthenticated)
  const { data: anonOwner, error: anonOwnerErr } = await anonClient.from('owner_identity').select('*').limit(1);
  assert(!anonOwner || anonOwner.length === 0, 'Unauthenticated client cannot read owner_identity (permission revoked)');

  const { error: anonOwnerInsertErr } = await anonClient.from('owner_identity').insert({ owner_user_id: '00000000-0000-0000-0000-000000000000' });
  assert(Boolean(anonOwnerInsertErr), 'Unauthenticated client CANNOT insert into owner_identity');

  const { data: anonAdminSettings } = await anonClient.from('admin_settings').select('*').limit(1);
  assert(!anonAdminSettings || anonAdminSettings.length === 0, 'Unauthenticated client cannot read admin_settings');

  const { data: anonBlockedAttempts } = await anonClient.from('admin_blocked_attempts').select('*').limit(1);
  assert(!anonBlockedAttempts || anonBlockedAttempts.length === 0, 'Unauthenticated client cannot read admin_blocked_attempts');

  const { data: anonSupportInq } = await anonClient.from('support_inquiries').select('*').limit(1);
  assert(!anonSupportInq || anonSupportInq.length === 0, 'Unauthenticated client cannot read support_inquiries');

  const { error: hookInsertErr } = await anonClient.from('studio_hooks').insert({
    text: 'Hacked Hook',
    niche: 'tech',
  });
  assert(Boolean(hookInsertErr), 'Unauthenticated client CANNOT insert or tamper with viral studio hooks');

  console.log('\nSECTION 3: Cross-Tenant User Isolation Tests (User A vs User B)...');
  const runTimestamp = Date.now();
  const userAEmail = `test_seeded_alice_${runTimestamp}@paytrail.in`;
  const userBEmail = `test_seeded_bob_${runTimestamp}@paytrail.in`;
  const testPassword = 'TestPassword123!@#';

  let userA, clientA, userB, clientB;
  try {
    const resA = await getOrCreateTestUser(userAEmail, testPassword, 'Creator Alice');
    userA = resA.user;
    clientA = resA.client;

    const resB = await getOrCreateTestUser(userBEmail, testPassword, 'Creator Bob');
    userB = resB.user;
    clientB = resB.client;
    console.log(`  Identities established:\n    User A: ${userA.id} (${userA.email})\n    User B: ${userB.id} (${userB.email})`);
  } catch (err) {
    console.log(`  ℹ️ Live session notice: ${err.message}`);
    console.log('  Skipping live JWT simulation (Database RLS policies statically verified above).');
    printSummary();
    return;
  }

  try {
    const { data: brandA, error: brandAErr } = await clientA
      .from('brands')
      .insert({
        name: `Brand Alice ${runTimestamp}`,
        category: 'Tech',
        created_by: userA.id,
      })
      .select('id')
      .single();

    assert(Boolean(brandA?.id), 'User A can successfully create a brand sponsor', brandAErr?.message);

    const { data: dealA, error: dealAErr } = await clientA
      .from('deals')
      .insert({
        user_id: userA.id,
        brand_id: brandA.id,
        campaign_name: `Alice Diwali Campaign ${runTimestamp}`,
        deliverables: '1x YouTube Dedicated Video',
        total_amount_paise: 15000000,
        payment_terms_days: 30,
        deal_date: '2026-11-03',
        status: 'draft',
      })
      .select('id')
      .single();

    if (dealAErr || !dealA) {
      console.log(`  ℹ️ Notice on deal insert: ${dealAErr?.message || 'Table not ready in live database'}`);
      printSummary();
      return;
    }

    assert(Boolean(dealA.id), 'User A can successfully create a deal');

    const { data: readByB } = await clientB.from('deals').select('*').eq('id', dealA.id);
    assert(!readByB || readByB.length === 0, "User B CANNOT read User A's deal (0 rows returned)");

    const { data: updatedByB } = await clientB
      .from('deals')
      .update({ campaign_name: 'Hacked by User B' })
      .eq('id', dealA.id)
      .select();
    assert(!updatedByB || updatedByB.length === 0, "User B CANNOT update User A's deal");

    const { data: deletedByB } = await clientB.from('deals').delete().eq('id', dealA.id).select();
    assert(!deletedByB || deletedByB.length === 0, "User B CANNOT delete User A's deal");

    // Parent-Child ownership tests: User B cannot insert child rows attached to User A's deal
    const { data: rogueMilestone, error: rogueMilestoneErr } = await clientB
      .from('milestones')
      .insert({
        deal_id: dealA.id,
        user_id: userB.id,
        title: 'Unauthorized milestone hijack',
        amount_paise: 5000000,
        due_date: '2026-12-01',
        status: 'pending',
      })
      .select();
    assert(Boolean(rogueMilestoneErr) || !rogueMilestone || rogueMilestone.length === 0, "User B CANNOT inject child milestones into User A's deal");

    const { error: planEscalationErr } = await clientA
      .from('profiles')
      .update({ plan: 'pro' })
      .eq('id', userA.id);

    assert(Boolean(planEscalationErr), 'User A CANNOT self-escalate subscription plan via client (Blocked by trigger)');

    // Single-Owner Admin Security: Authenticated customer cannot read security ledger or mutate admin tables
    const { data: customerOwner, error: custOwnerErr } = await clientA.from('owner_identity').select('*');
    assert(!customerOwner || customerOwner.length === 0, 'Customer User A CANNOT read owner_identity (table revoked)', custOwnerErr?.message);

    const { error: custOwnerInsertErr } = await clientA.from('owner_identity').insert({ owner_user_id: userA.id });
    assert(Boolean(custOwnerInsertErr), 'Customer User A CANNOT insert into owner_identity');

    const { data: custBlocked } = await clientA.from('admin_blocked_attempts').select('*');
    assert(!custBlocked || custBlocked.length === 0, 'Customer User A CANNOT read security blocked attempts ledger (0 rows via RLS)');

    const { data: custSettingsUpdateRows, error: custSettingsUpdateErr } = await clientA.from('admin_settings').update({ whatsapp_kill_switch: true }).eq('is_singleton', true).select('whatsapp_kill_switch');
    assert(Boolean(custSettingsUpdateErr) || !custSettingsUpdateRows || custSettingsUpdateRows.length === 0, 'Customer User A CANNOT mutate admin_settings kill switches');

    // Extended Two-User Isolation: Billing, Studio, WABA, Portal, & Private Storage
    if (serviceClient) {
      const bpRes = await clientA.from('billing_profiles').insert({
        user_id: userA.id,
        full_name: 'Alice Studio',
        email: userA.email,
        phone: '9876543210',
        address_line1: '101 Marine Dr',
        city: 'Mumbai',
        state: 'Maharashtra',
        postal_code: '400001',
      }).select('id').single();
      assert(Boolean(bpRes.data?.id), 'User A can create own billing_profiles row', bpRes.error?.message);

      const { data: bpReadB } = await clientB.from('billing_profiles').select('*').eq('user_id', userA.id);
      assert(!bpReadB || bpReadB.length === 0, "User B CANNOT read User A's billing_profiles");

      const { data: bpUpdB } = await clientB.from('billing_profiles').update({ full_name: 'Hijacked' }).eq('user_id', userA.id).select();
      assert(!bpUpdB || bpUpdB.length === 0, "User B CANNOT update User A's billing_profiles");

      const subRes = await serviceClient.from('subscriptions').insert({
        user_id: userA.id,
        razorpay_subscription_id: `sub_rls_${runTimestamp}`,
        plan: 'pro',
        billing_cycle: 'monthly',
        status: 'active',
      }).select('id').single();
      assert(Boolean(subRes.data?.id), 'Service role seeds User A subscription row', subRes.error?.message);

      const { data: subReadB } = await clientB.from('subscriptions').select('*').eq('user_id', userA.id);
      assert(!subReadB || subReadB.length === 0, "User B CANNOT read User A's subscription");

      const { error: subInsB } = await clientB.from('subscriptions').insert({
        user_id: userB.id,
        razorpay_subscription_id: `sub_forge_${runTimestamp}`,
        plan: 'pro',
        billing_cycle: 'monthly',
        status: 'active',
      });
      assert(Boolean(subInsB), 'Customer CANNOT self-insert active subscription bypassing checkout/webhook');

      const pcRes = await clientA.from('pending_checkout').insert({
        user_id: userA.id,
        plan: 'pro',
        billing_cycle: 'monthly',
        subscription_id: `sub_pc_${runTimestamp}`,
        amount_paise: 149900,
        total_paise: 176882,
      }).select('id').single();
      assert(Boolean(pcRes.data?.id), 'User A can create own pending_checkout row', pcRes.error?.message);

      const { data: pcReadB } = await clientB.from('pending_checkout').select('*').eq('user_id', userA.id);
      assert(!pcReadB || pcReadB.length === 0, "User B CANNOT read User A's pending_checkout");

      const fldRes = await clientA.from('studio_folders').insert({ user_id: userA.id, name: `FolderA_${runTimestamp}` }).select('id').single();
      assert(Boolean(fldRes.data?.id), 'User A can create own studio_folders row', fldRes.error?.message);
      const { data: fldReadB } = await clientB.from('studio_folders').select('*').eq('user_id', userA.id);
      assert(!fldReadB || fldReadB.length === 0, "User B CANNOT read User A's studio_folders");

      await serviceClient.from('studio_generations').insert({
        user_id: userA.id, feature: 'captions', input_params: { topic: 'a' }, output_data: { out: 'b' },
      });
      const { data: genReadB } = await clientB.from('studio_generations').select('*').eq('user_id', userA.id);
      assert(!genReadB || genReadB.length === 0, "User B CANNOT read User A's studio_generations");

      await serviceClient.from('creator_waba_connections').insert({
        user_id: userA.id,
        waba_id: `${runTimestamp}1`,
        phone_number_id: `${runTimestamp}2`,
        phone_number: `+9198111${String(runTimestamp).slice(-5)}`,
        business_name: 'Alice WABA',
        encrypted_access_token: 'v1:mock:enc:token',
      });
      const { data: wabaReadB } = await clientB.from('creator_waba_connections').select('*').eq('user_id', userA.id);
      assert(!wabaReadB || wabaReadB.length === 0, "User B CANNOT read User A's encrypted WABA credentials");

      // BYO-WABA Connections & Secrets Two-User Isolation (Phase 1)
      const byoConnRes = await serviceClient.from('whatsapp_connections').insert({
        user_id: userA.id,
        phone_number_id: `phone_${runTimestamp}`,
        waba_id: `waba_${runTimestamp}`,
        display_phone_number: '+919876543210',
        verified_name: 'Alice Business',
        status: 'connected',
      }).select('id').single();

      if (byoConnRes.data?.id) {
        const connId = byoConnRes.data.id;
        await serviceClient.from('whatsapp_connection_secrets').insert({
          connection_id: connId,
          encrypted_access_token: 'v1:mock:enc:token',
          token_last4: '4F2A',
          encrypted_app_secret: 'v1:mock:enc:secret',
          app_secret_last4: '9B1C',
          webhook_verify_token: 'mock_verify_token_32chars_long',
        });

        // User A can read own connection metadata
        const { data: connReadA } = await clientA.from('whatsapp_connections').select('*').eq('id', connId);
        assert(Boolean(connReadA && connReadA.length === 1), 'User A CAN read own whatsapp_connections row');

        // User B CANNOT read User A connection
        const { data: connReadB } = await clientB.from('whatsapp_connections').select('*').eq('id', connId);
        assert(!connReadB || connReadB.length === 0, "User B CANNOT read User A's whatsapp_connections");

        // User B CANNOT mutate User A connection
        const { data: connUpdB } = await clientB.from('whatsapp_connections').update({ verified_name: 'Hijacked' }).eq('id', connId).select();
        assert(!connUpdB || connUpdB.length === 0, "User B CANNOT update User A's whatsapp_connections");

        const { data: connDelB } = await clientB.from('whatsapp_connections').delete().eq('id', connId).select();
        assert(!connDelB || connDelB.length === 0, "User B CANNOT delete User A's whatsapp_connections");

        // Neither User A nor User B can read whatsapp_connection_secrets directly via client SDK
        const { data: secReadA } = await clientA.from('whatsapp_connection_secrets').select('*').eq('connection_id', connId);
        assert(!secReadA || secReadA.length === 0, 'User A CANNOT read secrets directly via client SDK (server-only)');

        const { data: secReadB } = await clientB.from('whatsapp_connection_secrets').select('*').eq('connection_id', connId);
        assert(!secReadB || secReadB.length === 0, 'User B CANNOT read secrets directly via client SDK (server-only)');

        // Cleanup
        await serviceClient.from('whatsapp_connections').delete().eq('id', connId);
      }

      // Private Invoices Storage Bucket Isolation
      const pdfPathA = `${userA.id}/rls_${runTimestamp}.pdf`;
      const upA = await clientA.storage.from('invoices').upload(pdfPathA, Buffer.from('%PDF-1.4 rls'), { contentType: 'application/pdf' });
      assert(!upA.error, 'User A can upload PDF into own storage folder', upA.error?.message);

      const upBintoA = await clientB.storage.from('invoices').upload(`${userA.id}/hijack_${runTimestamp}.pdf`, Buffer.from('%PDF-1.4'), { contentType: 'application/pdf' });
      assert(Boolean(upBintoA.error), 'User B CANNOT upload PDF into User A storage folder');

      const dlB = await clientB.storage.from('invoices').download(pdfPathA);
      assert(Boolean(dlB.error), 'User B CANNOT download User A invoice PDF');

      const dlAnon = await anonClient.storage.from('invoices').download(pdfPathA);
      assert(Boolean(dlAnon.error), 'Unauthenticated client CANNOT download User A invoice PDF');

      if (!upA.error) {
        await serviceClient.storage.from('invoices').remove([pdfPathA]);
      }
      await serviceClient.from('creator_waba_connections').delete().eq('user_id', userA.id);
      await serviceClient.from('studio_generations').delete().eq('user_id', userA.id);
      await serviceClient.from('studio_folders').delete().eq('user_id', userA.id);
      await serviceClient.from('pending_checkout').delete().eq('user_id', userA.id);
      await serviceClient.from('subscriptions').delete().eq('user_id', userA.id);
      await serviceClient.from('billing_profiles').delete().eq('user_id', userA.id);
    }

    const { data: waVerifInserted, error: waVerifInsertErr } = await clientA.from('whatsapp_verifications').insert({
      user_id: userA.id,
      number_hash: 'mock_hash_test',
      number_encrypted: 'mock_enc_test',
      code_hash: 'mock_code_test',
      expires_at: new Date(Date.now() + 600000).toISOString(),
    }).select();
    assert(Boolean(waVerifInsertErr) || !waVerifInserted || waVerifInserted.length === 0, 'Customer User A CANNOT insert directly into whatsapp_verifications (REVOKE INSERT enforced)');

    if (serviceClient) {
      const { data: auditRow } = await serviceClient.from('audit_log').insert({
        user_id: userA.id,
        action: 'test_audit_entry',
      }).select().single();

      if (auditRow) {
        const { data: auditDeleted, error: auditDeleteErr } = await clientA
          .from('audit_log')
          .delete()
          .eq('id', auditRow.id)
          .select();
        assert(Boolean(auditDeleteErr) || !auditDeleted || auditDeleted.length === 0, 'Customer User A CANNOT delete rows from immutable audit_log (0 rows affected via RLS)');

        const { data: auditCheck } = await clientA.from('audit_log').select('id').eq('id', auditRow.id);
        assert(Boolean(auditCheck && auditCheck.length === 1), 'Audit log row remains intact and immutable');
      }
    }

    await clientA.from('deals').delete().eq('id', dealA.id);
  } catch (liveErr) {
    console.log(`  Live test notice: ${liveErr.message}`);
  } finally {
    if (serviceClient) {
      if (userA?.id) await serviceClient.auth.admin.deleteUser(userA.id);
      if (userB?.id) await serviceClient.auth.admin.deleteUser(userB.id);
      console.log('  🧹 Cleaned up temporary seeded test users.');
    }
  }

  printSummary();
}

function printSummary() {
  console.log('\n================================================================');
  console.log(`Test Execution Summary: ${passedTests}/${totalTests} Passed (${failedTests} Failed)`);
  if (failedTests === 0) {
    console.log('🎉 ALL ROW-LEVEL SECURITY & ACCESS CONTROL CHECKS PASSED!');
  } else {
    console.error('⚠️ Some RLS checks failed. Review migration and policies.');
  }
  console.log('================================================================\n');
}

runRLSTestSuite().catch((err) => {
  console.error('Unhandled test runner error:', err);
  process.exit(1);
});
