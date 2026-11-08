/**
 * PayTrail - Local Razorpay Webhook Simulation Utility
 * 
 * Generates cryptographically authentic HMAC-SHA256 signed Razorpay webhooks
 * and posts them to your local running PayTrail instance (http://localhost:3000/api/webhooks/razorpay).
 * 
 * Usage:
 *   node scripts/test-webhook-simulation.js [event_name] [optional_user_id]
 * 
 * Supported events:
 *   - subscription.activated
 *   - subscription.charged
 *   - subscription.cancelled
 *   - subscription.halted
 *   - payment.failed
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Load .env.local
function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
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

loadEnv();

const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || 'mock_webhook_secret_test';
const targetUrl = process.env.NEXT_PUBLIC_APP_URL
  ? `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/razorpay`
  : 'http://localhost:3000/api/webhooks/razorpay';

const eventType = process.argv[2] || 'subscription.activated';
const targetUserId = process.argv[3] || 'test_user_uuid_here';

function buildPayload(event) {
  const eventId = `evt_sim_${Date.now()}`;
  const subId = `sub_sim_${Date.now().toString(36)}`;
  const payId = `pay_sim_${Date.now().toString(36)}`;
  const nowUnix = Math.floor(Date.now() / 1000);
  const periodEndUnix = nowUnix + 30 * 24 * 3600;

  switch (event) {
    case 'subscription.activated':
    case 'subscription.charged':
      return {
        entity: 'event',
        account_id: 'acc_paytrail_test',
        event: event,
        contains: ['subscription', 'payment'],
        payload: {
          subscription: {
            entity: {
              id: subId,
              plan_id: 'plan_test_basic_monthly',
              customer_id: 'cust_sim_123',
              status: 'active',
              current_start: nowUnix,
              current_end: periodEndUnix,
              charge_at: periodEndUnix,
              notes: {
                user_id: targetUserId,
                plan: 'basic',
                billing_cycle: 'monthly',
              },
            },
          },
          payment: {
            entity: {
              id: payId,
              amount: 47100, // ₹399 + 18% GST = ₹471
              currency: 'INR',
              status: 'captured',
              order_id: `order_sim_${Date.now()}`,
              subscription_id: subId,
              email: 'creator@example.com',
              contact: '9876543210',
            },
          },
        },
        created_at: nowUnix,
      };

    case 'subscription.cancelled':
      return {
        entity: 'event',
        account_id: 'acc_paytrail_test',
        event: 'subscription.cancelled',
        contains: ['subscription'],
        payload: {
          subscription: {
            entity: {
              id: subId,
              plan_id: 'plan_test_basic_monthly',
              customer_id: 'cust_sim_123',
              status: 'cancelled',
              current_start: nowUnix,
              current_end: periodEndUnix,
              notes: {
                user_id: targetUserId,
                plan: 'basic',
                billing_cycle: 'monthly',
              },
            },
          },
        },
        created_at: nowUnix,
      };

    case 'subscription.halted':
      return {
        entity: 'event',
        account_id: 'acc_paytrail_test',
        event: 'subscription.halted',
        contains: ['subscription'],
        payload: {
          subscription: {
            entity: {
              id: subId,
              plan_id: 'plan_test_basic_monthly',
              customer_id: 'cust_sim_123',
              status: 'halted',
              current_start: nowUnix,
              current_end: periodEndUnix,
              notes: {
                user_id: targetUserId,
                plan: 'basic',
              },
            },
          },
        },
        created_at: nowUnix,
      };

    case 'payment.failed':
      return {
        entity: 'event',
        account_id: 'acc_paytrail_test',
        event: 'payment.failed',
        contains: ['payment'],
        payload: {
          payment: {
            entity: {
              id: payId,
              amount: 47100,
              currency: 'INR',
              status: 'failed',
              subscription_id: subId,
              email: 'creator@example.com',
              contact: '9876543210',
              error_code: 'BAD_REQUEST_ERROR',
              error_description: 'Payment was declined by the issuing bank',
            },
          },
        },
        created_at: nowUnix,
      };

    default:
      throw new Error(`Unsupported event type: ${event}`);
  }
}

async function run() {
  console.log(`\n=============================================================`);
  console.log(`  PayTrail Razorpay Webhook Simulator`);
  console.log(`=============================================================`);
  console.log(`Target URL:      ${targetUrl}`);
  console.log(`Event:           ${eventType}`);
  console.log(`Webhook Secret:  ${webhookSecret.slice(0, 4)}••••`);

  const payload = buildPayload(eventType);
  const rawBody = JSON.stringify(payload);

  const signature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  console.log(`HMAC-SHA256:     ${signature.slice(0, 16)}...`);
  console.log(`\n⏳ Dispatching webhook request...\n`);

  try {
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': signature,
      },
      body: rawBody,
    });

    const status = res.status;
    const data = await res.text();

    if (res.ok) {
      console.log(`✅ Webhook dispatched successfully! (HTTP ${status})`);
      console.log(`Response: ${data}\n`);
    } else {
      console.log(`❌ Webhook returned error (HTTP ${status}):`);
      console.log(`Response: ${data}\n`);
    }
  } catch (err) {
    console.error(`❌ Connection failed. Ensure Next.js dev server is running on http://localhost:3000.`);
    console.error(`Details: ${err.message}\n`);
  }
}

run();
