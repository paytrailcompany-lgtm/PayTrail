/**
 * PayTrail - Razorpay Subscription Plan Generator
 * 
 * Generates official Razorpay subscription plans in TEST mode for PayTrail's
 * updated subscription pricing:
 * - Basic Monthly: ₹399 / month (39,900 paise)
 * - Basic Yearly: ₹3,990 / year (399,000 paise)
 * - Pro Monthly: ₹799 / month (79,900 paise)
 * - Pro Yearly: ₹7,990 / year (799,000 paise)
 * 
 * Usage:
 *   node scripts/create-razorpay-plans.js
 */

import fs from 'node:fs';
import path from 'node:path';

// Try to load .env.local or .env
function loadEnv() {
  const envFiles = ['.env.local', '.env'];
  for (const file of envFiles) {
    const fullPath = path.resolve(process.cwd(), file);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');
      for (const line of content.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
          const key = trimmed.substring(0, eqIdx).trim();
          const val = trimmed.substring(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
          if (!process.env[key]) {
            process.env[key] = val;
          }
        }
      }
    }
  }
}

loadEnv();

const keyId = process.env.RAZORPAY_KEY_ID;
const keySecret = process.env.RAZORPAY_KEY_SECRET;

const PLANS_TO_CREATE = [
  {
    key: 'RAZORPAY_PLAN_BASIC_MONTHLY',
    name: 'PayTrail Basic Monthly',
    period: 'monthly',
    interval: 1,
    amountPaise: 39900, // ₹399
    currency: 'INR',
    description: 'PayTrail Basic Plan - Monthly recurring subscription for creator invoice & deal tracking.',
  },
  {
    key: 'RAZORPAY_PLAN_BASIC_YEARLY',
    name: 'PayTrail Basic Yearly',
    period: 'yearly',
    interval: 1,
    amountPaise: 399000, // ₹3,990 (~2 months free)
    currency: 'INR',
    description: 'PayTrail Basic Plan - Annual recurring subscription for creator invoice & deal tracking.',
  },
  {
    key: 'RAZORPAY_PLAN_PRO_MONTHLY',
    name: 'PayTrail Pro Monthly',
    period: 'monthly',
    interval: 1,
    amountPaise: 79900, // ₹799
    currency: 'INR',
    description: 'PayTrail Pro Plan - Monthly recurring subscription with full Viral Studio AI suite & WhatsApp follow-ups.',
  },
  {
    key: 'RAZORPAY_PLAN_PRO_YEARLY',
    name: 'PayTrail Pro Yearly',
    period: 'yearly',
    interval: 1,
    amountPaise: 799000, // ₹7,990 (~2 months free)
    currency: 'INR',
    description: 'PayTrail Pro Plan - Annual recurring subscription with full Viral Studio AI suite & WhatsApp follow-ups.',
  },
];

async function createPlanViaRazorpayApi(plan) {
  const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  
  const payload = {
    period: plan.period,
    interval: plan.interval,
    item: {
      name: plan.name,
      amount: plan.amountPaise,
      currency: plan.currency,
      description: plan.description,
    },
    notes: {
      platform: 'paytrail',
      plan_key: plan.key,
      environment: 'test',
    },
  };

  const res = await fetch('https://api.razorpay.com/v1/plans', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Razorpay API Error (${res.status}): ${errorBody}`);
  }

  const data = await res.json();
  return data.id;
}

async function main() {
  console.log('\n=============================================================');
  console.log('  PayTrail Razorpay Subscription Plan Provisioner');
  console.log('=============================================================\n');

  const hasLiveKeys =
    keyId &&
    keySecret &&
    !keyId.includes('placeholder') &&
    !keySecret.includes('placeholder') &&
    keyId.startsWith('rzp_test_');

  if (!hasLiveKeys) {
    console.log('⚠️  Valid RAZORPAY_KEY_ID (rzp_test_...) and RAZORPAY_KEY_SECRET not found in environment.');
    console.log('   Generating mock plan IDs for local test harness:\n');
    const mockEnvLines = [];
    for (const plan of PLANS_TO_CREATE) {
      const mockId = `plan_test_${plan.key.toLowerCase().replace('razorpay_plan_', '')}`;
      console.log(`   ${plan.name} (${plan.currency} ${plan.amountPaise / 100}): ${mockId}`);
      mockEnvLines.push(`${plan.key}=${mockId}`);
    }
    console.log('\nAdd these to your .env.local for local testing without active Razorpay credentials:');
    console.log('-------------------------------------------------------------');
    console.log(mockEnvLines.join('\n'));
    console.log('-------------------------------------------------------------\n');
    return;
  }

  console.log(`🔑 Connected with Key ID: ${keyId}`);
  console.log('⏳ Creating Razorpay plans via REST API...\n');

  const results = [];

  for (const plan of PLANS_TO_CREATE) {
    try {
      const planId = await createPlanViaRazorpayApi(plan);
      console.log(`✅ [CREATED] ${plan.name} -> ${planId}`);
      results.push({ key: plan.key, id: planId });
    } catch (err) {
      console.error(`❌ [FAILED] ${plan.name}:`, err.message);
    }
  }

  if (results.length > 0) {
    console.log('\n🎉 Copy and paste the following into your .env.local and Vercel Dashboard:');
    console.log('=============================================================');
    for (const r of results) {
      console.log(`${r.key}=${r.id}`);
    }
    console.log('=============================================================\n');
  }
}

main().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
