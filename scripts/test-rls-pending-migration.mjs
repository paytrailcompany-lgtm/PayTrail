import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

let supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
let supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
let supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (fs.existsSync(path.join(import.meta.dirname, '../.env.local'))) {
  const envContent = fs.readFileSync(path.join(import.meta.dirname, '../.env.local'), 'utf8');
  for (const line of envContent.split(/\r?\n/)) {
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const k = line.slice(0, line.indexOf('=')).trim();
    const v = line.slice(line.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '');
    if (k === 'NEXT_PUBLIC_SUPABASE_URL' && !supabaseUrl) supabaseUrl = v;
    if (k === 'NEXT_PUBLIC_SUPABASE_ANON_KEY' && !supabaseAnonKey) supabaseAnonKey = v;
    if (k === 'SUPABASE_SERVICE_ROLE_KEY' && !supabaseServiceRoleKey) supabaseServiceRoleKey = v;
  }
}

if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
  console.error('Missing Supabase env vars.');
  process.exit(1);
}

const anon = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
const service = createClient(supabaseUrl, supabaseServiceRoleKey, { auth: { persistSession: false } });

let failed = 0;
let passed = 0;

function check(ok, label, detail = '') {
  if (ok) {
    passed++;
    console.log(`  PASS: ${label}`);
  } else {
    failed++;
    console.error(`  FAIL: ${label} (${detail})`);
  }
}

async function main() {
  console.log('================================================================');
  console.log('PayTrail Group B Live DB Hardening Verification');
  console.log('Target:', supabaseUrl);
  console.log('================================================================');

  const ts = Date.now();
  const pw = `Hardened#${ts}!9x`;
  const emailA = `hardened_a_${ts}@paytrail.test`;
  const emailB = `hardened_b_${ts}@paytrail.test`;
  let idA = null;
  let idB = null;

  try {
    const uA = await service.auth.admin.createUser({ email: emailA, password: pw, email_confirm: true });
    const uB = await service.auth.admin.createUser({ email: emailB, password: pw, email_confirm: true });
    idA = uA.data.user.id;
    idB = uB.data.user.id;

    await service.from('profiles').upsert([
      { id: idA, full_name: 'Hardened Victim', handle: `hv_${ts}`, business_name: 'HV Studio', address: 'Mumbai' },
      { id: idB, full_name: 'Hardened Tester', handle: `ht_${ts}`, business_name: 'HT Studio', address: 'Delhi' },
    ]);

    const handleA = `lp_hard_${ts}`;
    await service.from('creator_link_pages').insert({
      user_id: idA,
      handle: handleA,
      display_name: 'Hardened Creator',
      upi_id: 'private@okaxis',
      show_upi: false,
      is_enabled: true,
    });

    const clientB = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
    await clientB.auth.signInWithPassword({ email: emailB, password: pw });

    // 1. Anon cannot execute anonymize_and_deactivate_creator_account
    const rAnonDel = await anon.rpc('anonymize_and_deactivate_creator_account', { target_user_id: idA });
    check(Boolean(rAnonDel.error), 'Anon CANNOT invoke anonymize_and_deactivate_creator_account', rAnonDel.error?.message || 'HTTP 204 succeeded');

    // 2. User B cannot execute anonymize_and_deactivate_creator_account on User A
    const rBDel = await clientB.rpc('anonymize_and_deactivate_creator_account', { target_user_id: idA });
    check(Boolean(rBDel.error), 'User B CANNOT invoke anonymize_and_deactivate_creator_account on User A', rBDel.error?.message || 'HTTP 204 succeeded');

    // 3. User B cannot invoke increment_studio_usage on User A
    const rStudio = await clientB.rpc('increment_studio_usage', {
      p_user_id: idA,
      p_feature: 'captions',
      p_period_start: '2026-11-01',
      p_max_allowed: 5,
    });
    check(Boolean(rStudio.error), 'User B CANNOT increment User A studio quota via RPC', rStudio.error?.message || 'HTTP 200 succeeded');

    // 4. Anon cannot read creator_link_pages directly from PostgREST
    const rLink = await anon.from('creator_link_pages').select('handle, upi_id, user_id').eq('handle', handleA).maybeSingle();
    check(Boolean(rLink.error) || !rLink.data, 'Anon CANNOT query creator_link_pages hidden upi_id or user_id', JSON.stringify(rLink));

    // 5. Anon cannot insert directly into support_inquiries or link_page_abuse_reports
    const rSup = await anon.from('support_inquiries').insert({
      user_id: null, name: 'Probe', email: 'probe@paytrail.test', subject: 'Probe', message: 'Automated probe',
    });
    if (!rSup.error) await service.from('support_inquiries').delete().eq('email', 'probe@paytrail.test');
    check(Boolean(rSup.error), 'Anon CANNOT insert support_inquiries directly via PostgREST', rSup.error?.message || 'HTTP 201 succeeded');

    const rAbuse = await anon.from('link_page_abuse_reports').insert({
      handle: handleA, reason: 'spam', details: 'probe', reporter_ip_hash: crypto.createHash('sha256').update('1.1.1.1').digest('hex'),
    });
    if (!rAbuse.error) await service.from('link_page_abuse_reports').delete().eq('handle', handleA);
    check(Boolean(rAbuse.error), 'Anon CANNOT insert link_page_abuse_reports directly via PostgREST', rAbuse.error?.message || 'HTTP 201 succeeded');

    // 6. Authenticated User B cannot insert spoofed admin_blocked_attempts or NULL audit_log rows
    const rBlocked = await clientB.from('admin_blocked_attempts').insert({
      path: '/admin/probe', ip_address: '1.2.3.4', attempt_type: 'probe',
    });
    if (!rBlocked.error) await service.from('admin_blocked_attempts').delete().eq('path', '/admin/probe');
    check(Boolean(rBlocked.error), 'User B CANNOT insert admin_blocked_attempts rows', rBlocked.error?.message || 'HTTP 201 succeeded');

    const rAudit = await clientB.from('audit_log').insert({
      user_id: null, action: 'forged_null_user_audit', entity_type: 'system',
    });
    if (!rAudit.error) await service.from('audit_log').delete().eq('action', 'forged_null_user_audit');
    check(Boolean(rAudit.error), 'User B CANNOT insert audit_log rows with user_id=NULL', rAudit.error?.message || 'HTTP 201 succeeded');
  } finally {
    if (idA) {
      await service.from('creator_link_pages').delete().eq('user_id', idA);
      await service.from('studio_usage_counters').delete().eq('user_id', idA);
      await service.auth.admin.deleteUser(idA);
    }
    if (idB) await service.auth.admin.deleteUser(idB);
  }

  console.log(`\nSummary: ${passed}/${passed + failed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main();
