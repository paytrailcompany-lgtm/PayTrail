# PayTrail Subscriptions & Billing Runbook

This guide covers local end-to-end testing, webhook simulation, and the manual production steps required by the platform owner (Razorpay configuration, Chartered Accountant GST confirmation, and Resend domain verification).

---

## Part 1: Local Testing Runbook

### 1.1 Local Credentials Configuration (`.env.local`)
To test in Razorpay TEST mode, ensure your [`.env.local`](file:///d:/paytrail/.env.local) has:
```bash
# Razorpay Test Mode Credentials
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret

# Plan IDs (Generated via node scripts/create-razorpay-plans.js)
RAZORPAY_PLAN_BASIC_MONTHLY=plan_...
RAZORPAY_PLAN_BASIC_YEARLY=plan_...
RAZORPAY_PLAN_PRO_MONTHLY=plan_...
RAZORPAY_PLAN_PRO_YEARLY=plan_...

# Owner Notifications
OWNER_NOTIFY_EMAIL=your_email@domain.com
```

> [!NOTE]
> If live test keys are not configured yet, PayTrail will automatically operate in **Mock Test Mode**, allowing you to click "Simulate Test Payment" in the checkout UI to test the entire flow end-to-end without an active Razorpay account.

### 1.2 Testing Checkout Locally
1. Start the local server:
   ```bash
   npm run dev
   ```
2. Open your browser and navigate to:
   - Basic Monthly: `http://localhost:3000/checkout?plan=basic&billing=monthly`
   - Basic Annual: `http://localhost:3000/checkout?plan=basic&billing=yearly`
   - Pro Monthly: `http://localhost:3000/checkout?plan=pro&billing=monthly`
   - Pro Annual: `http://localhost:3000/checkout?plan=pro&billing=yearly`
3. Sign in or sign up when prompted (your plan selection will be preserved).
4. Fill out the billing details (State dropdown, 6-digit PIN code, optional GSTIN).
5. Click **Proceed to Secure Payment**.

### 1.3 Razorpay Test Payment Credentials
When the Razorpay modal opens in TEST mode:
- **Test UPI**:
  - VPA: `success@razorpay` (always succeeds)
  - VPA: `failure@razorpay` (simulates payment failure)
- **Test Cards**:
  - Card Number: `4111 1111 1111 1111` (Visa) or `5123 4567 8901 2345` (Mastercard)
  - Expiry: Any future date (e.g., `12/30`)
  - CVV: `123`
  - OTP on bank screen: `123456`
- **Test NetBanking**:
  - Select "HDFC Bank" or "ICICI Bank" &rarr; Click "Success" on the simulated bank page.

### 1.4 Simulating Webhook Lifecycle Locally
PayTrail includes a webhook simulation utility with cryptographic HMAC-SHA256 signature generation:

```bash
# 1. Simulate Subscription Activation
node scripts/test-webhook-simulation.js subscription.activated <your_user_uuid>

# 2. Simulate Recurring Charge
node scripts/test-webhook-simulation.js subscription.charged <your_user_uuid>

# 3. Simulate Subscription Cancellation
node scripts/test-webhook-simulation.js subscription.cancelled <your_user_uuid>

# 4. Simulate Payment Failure
node scripts/test-webhook-simulation.js payment.failed <your_user_uuid>

# 5. Simulate Subscription Halted (Grace period)
node scripts/test-webhook-simulation.js subscription.halted <your_user_uuid>
```

---

## Part 2: Manual Steps for the Platform Owner

### 2.1 Razorpay Dashboard Setup
1. Log in to [Razorpay Dashboard](https://dashboard.razorpay.com).
2. **Switch to Live Mode** (after business KYC verification is approved):
   - Navigate to **Account & Settings &rarr; API Keys**.
   - Click **Generate Key** to obtain your `RAZORPAY_KEY_ID` (starts with `rzp_live_`) and `RAZORPAY_KEY_SECRET`.
3. **Configure Webhook**:
   - Go to **Account & Settings &rarr; Webhooks**.
   - Click **Add New Webhook**.
   - **Webhook URL**: `https://yourdomain.com/api/webhooks/razorpay` (e.g. `https://pay-trail-three.vercel.app/api/webhooks/razorpay` or custom domain).
   - **Secret**: Generate a random 32+ character hex string (store as `RAZORPAY_WEBHOOK_SECRET`).
   - **Alert Email**: Enter your notification email.
   - **Active Events to Select**:
     - `subscription.authenticated`
     - `subscription.activated`
     - `subscription.charged`
     - `subscription.pending`
     - `subscription.halted`
     - `subscription.cancelled`
     - `subscription.completed`
     - `payment.failed`
     - `payment.captured`
     - `order.paid`
4. **Provision Live Plans**:
   - Run `node scripts/create-razorpay-plans.js` with your live credentials in your local environment, or create the 4 plans manually in **Subscriptions &rarr; Plans**:
     - Basic Monthly: ₹399/month
     - Basic Yearly: ₹3,990/year
     - Pro Monthly: ₹799/month
     - Pro Yearly: ₹7,990/year
   - Copy the resulting Plan IDs (`plan_...`).

---

### 2.2 Production Environment Variables (Vercel)
Add the following variables to **Vercel Dashboard &rarr; Project Settings &rarr; Environment Variables**:

| Variable Name | Description | Environment |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Public Key ID (`rzp_live_...` or `rzp_test_...`) | Production, Preview |
| `RAZORPAY_KEY_ID` | Server Key ID | Production, Preview |
| `RAZORPAY_KEY_SECRET` | Server Secret | Production, Preview |
| `RAZORPAY_WEBHOOK_SECRET` | Secret configured in Razorpay Webhook settings | Production, Preview |
| `RAZORPAY_PLAN_BASIC_MONTHLY` | Razorpay Plan ID for Basic Monthly | Production, Preview |
| `RAZORPAY_PLAN_BASIC_YEARLY` | Razorpay Plan ID for Basic Yearly | Production, Preview |
| `RAZORPAY_PLAN_PRO_MONTHLY` | Razorpay Plan ID for Pro Monthly | Production, Preview |
| `RAZORPAY_PLAN_PRO_YEARLY` | Razorpay Plan ID for Pro Yearly | Production, Preview |
| `OWNER_NOTIFY_EMAIL` | Email to receive new subscriber and billing alerts | Production, Preview |
| `RESEND_API_KEY` | Resend production API key (`re_...`) | Production, Preview |
| `RESEND_FROM_EMAIL` | Sender address (e.g. `PayTrail <billing@notifications.paytrail.today>`) | Production, Preview |

---

### 2.3 Chartered Accountant (CA) GST Rate Confirmation
1. **Service Accounting Code (SAC)**:
   - PayTrail qualifies as an **Online Information and Database Access or Retrieval (OIDAR)** / SaaS software service under **SAC 998314** (*Information technology software services*).
   - Standard GST rate is **18%**.
2. **Pricing Structure (Inclusive vs. Exclusive)**:
   - PayTrail is currently configured with `pricesIncludeGst: false` in [`lib/plans.ts`](file:///d:/paytrail/lib/plans.ts#L6), adding 18% GST at checkout (e.g. ₹399 + ₹72 GST = ₹471 total).
   - **If your CA advises GST-inclusive pricing** (e.g., ₹399 all-inclusive), simply toggle:
     ```ts
     // lib/plans.ts
     export const PRICING_CONFIG = {
       pricesIncludeGst: true, // Change to true
       gstRatePercent: 18,
       currency: 'INR',
       currencySymbol: '₹',
     };
     ```
   - PayTrail's UI, checkout math, comparison table, and invoices will adapt automatically with zero other code changes.
3. **Mandatory GST Registration Threshold**:
   - In India, service providers are generally exempt from mandatory GST registration until annual turnover exceeds **₹20 Lakhs** (or ₹10 Lakhs in Special Category States).
   - Once registered, provide your business GSTIN to Razorpay under **Account & Settings &rarr; Business Profile** so that your monthly gateway fee invoices include GST input tax credits.

---

### 2.4 Resend Sending Domain Verification (Namecheap DNS)
To ensure reliable delivery of welcome emails and payment receipts to customer inboxes (avoiding spam folders):

1. Log in to [Resend Dashboard](https://resend.com/domains).
2. Click **Add Domain** and enter your sending subdomain (e.g., `notifications.paytrail.today` or `paytrail.today`).
3. Resend will provide 3 DNS records:
   - **DKIM (CNAME or TXT)**: Verifies domain cryptographic authorship.
   - **SPF (TXT)**: Authorizes Resend's mail servers (`v=spf1 include:amazonses.com ~all`).
   - **DMARC (TXT)**: Enforces email policy (`v=DMARC1; p=none;`).
4. Log in to **Namecheap**:
   - Go to **Domain List &rarr; Manage &rarr; Advanced DNS**.
   - Click **Add New Record** for each of the 3 records provided by Resend.
5. Return to Resend and click **Verify DNS Records**. Once the status turns green (**Verified**), your transactional emails will dispatch with 100% SPF/DKIM alignment.
