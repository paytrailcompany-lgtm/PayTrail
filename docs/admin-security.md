# PayTrail Single-Owner Security Architecture & Operator Runbook

> **Classification:** Internal Operator Runbook & Security Specification  
> **Platform Version:** PayTrail 2.0 (Single-Owner Hardened)  
> **Target Audience:** Platform Owner & Operator  
> **Date:** November 2026

---

## 1. Architectural Philosophy: The Single-Owner Paradigm

PayTrail operates on an absolute **Single-Owner Access Model**. There are **no secondary admins**, no team management hierarchy, no content managers, and no customer support roles. 

There are strictly two classes of user on the platform:
1. **Creators (Customers)**: Standard authenticated users bound by strict PostgreSQL Row-Level Security (RLS) isolating their own deals, milestones, invoices, and link pages.
2. **Platform Owner (You)**: The sole administrator, identified exclusively by an immutable Supabase Auth UUID verified across three independent, redundant enforcement boundaries.

```mermaid
flowchart TD
    Req[Incoming Request to /admin/* or /api/admin/*] --> L1{Layer 1: Edge Middleware}
    
    L1 -- Not Verified Owner --> S404[Rewrite to /not-found: Stealth 404]
    S404 --> RateLimit[Rate Limit IP & Dispatch Summarized Alert]
    
    L1 -- Owner UUID Matched --> MFA{AAL2 Session Cookie Valid?}
    MFA -- No / Expired --> VMFA[Redirect to /admin/verify-mfa]
    
    MFA -- Yes (AAL2 Active) --> L2{Layer 2: Server Action / Route Guard}
    L2 -- Mismatch with OWNER_USER_ID --> FailClosed[Deny Access: Fail Closed]
    
    L2 -- Passed --> L3{Layer 3: Database RLS}
    L3 -- is_owner() RPC Call --> DB[(PostgreSQL)]
    DB -- TRUE --> AdminData[Access Admin Module]
    DB -- FALSE --> Blocked[0 Rows Returned / Permission Denied]
```

---

## 2. Three-Layer Defense-in-Depth Architecture

Every administrative request is evaluated independently at three discrete isolation boundaries:

### Layer 1: Edge Middleware & Stealth 404 Rewrite
- **No Information Disclosure**: Any request to `/admin/*` or `/api/admin/*` by a logged-out visitor, a customer, or an attacker with forged tokens/headers (`x-user-role`, `role: admin`, `x-supabase-role`) receives a **plain 404 rewrite to `/not-found`**.
- It **never returns a 403 Forbidden**, never exposes redirect headers to `/login`, and never reveals that the route exists.
- Non-owner scan attempts increment a persistent sliding window counter in `public.admin_blocked_attempts`, triggering rate limiting and summarized security alerts to prevent notification fatigue.
- Excluded from search indexing via [`app/robots.ts`](file:///d:/paytrail/app/robots.ts) (`Disallow: /admin/`, `Disallow: /api/admin/`).

### Layer 2: Authoritative Server Guard (`admin-guard.ts`)
- Executed on every Server Action and Admin API Route via [`getVerifiedAdminContext()`](file:///d:/paytrail/lib/security/admin-guard.ts).
- Enforces an authoritative double-verification:
  1. Checks `user.id === process.env.OWNER_USER_ID.trim()`.
  2. Executes `supabase.rpc('is_owner')` using the logged-in session credentials.
- **Fail-Closed Architecture**: If `OWNER_USER_ID` is missing from the environment, empty, or does not match the database singleton, access is immediately halted with a security exception.

### Layer 3: Database Row-Level Security (`is_owner()`)
- Database tables (`admin_settings`, `admin_blocked_attempts`, `support_inquiries`, `studio_guides`, `studio_hooks`) enforce RLS policies calling `public.is_owner() = TRUE`.
- The `owner_identity` table is completely stripped of privileges:
  ```sql
  REVOKE ALL ON TABLE public.owner_identity FROM anon, authenticated, service_role, PUBLIC;
  ```
- Because privileges are revoked from `service_role`, client-side code and hijacked API keys cannot read or tamper with `owner_identity`. Only PostgreSQL `SECURITY DEFINER` functions owned by `postgres` or direct SQL executed by you in the Supabase Dashboard SQL Editor can evaluate the table.

---

## 3. Singleton Database Relational Design

To eliminate any vulnerability where an additional administrator row could be created, `public.owner_identity` enforces a strict mathematical singleton constraint:

```sql
CREATE TABLE IF NOT EXISTS public.owner_identity (
    is_singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (is_singleton = TRUE),
    owner_user_id UUID NOT NULL,
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    notes TEXT DEFAULT 'Immutable PayTrail Platform Owner'
);
```

- Any attempt to insert a second row fails with a primary key collision (`is_singleton` cannot take any value other than `TRUE`).
- Tested and verified in [`test/owner-singleton.test.ts`](file:///d:/paytrail/test/owner-singleton.test.ts).

---

## 4. Owner Session Security & Multi-Factor Assurance (AAL2)

| Security Control | Policy Specification | Enforcement Mechanism |
|---|---|---|
| **Assurance Level** | **AAL2 Required** | Supabase Auth TOTP Authenticator challenge required before unlocking session |
| **Absolute Session Cap** | **4 Hours Maximum** | Encrypted `__Host-pt-admin-session` cookie rejected if `now - session_started_at > 4h` |
| **Idle Inactivity Timeout** | **30 Minutes** | Cookie timestamp refreshed on activity; rejected if idle for > 30 minutes |
| **Sensitive Action Re-Check** | **5-Minute Freshness** | Operations modifying state or unmasking data require MFA verification within 5m |
| **Cookie Cryptography** | **AES-256-GCM** | Sealed using 256-bit `ENCRYPTION_KEY`, tamper-proof authentication tag |

### Sensitive Operations Requiring Fresh MFA (≤ 5 minutes):
1. **Sensitive PII Reveal**: Unmasking creator PAN, bank coordinates, or UPI VPA.
2. **Emergency Kill Switches**: Arming or disarming the WhatsApp dispatcher or reminder engine.
3. **Subscription Plan Overrides**: Granting manual tier modifications.
4. **Account Freeze**: Freezing or unfreezing a creator account.
5. **View-As Mode**: Launching a read-only creator inspection session.

---

## 5. Creator Data Protection & Privacy Guard

### Default Masking
- The owner panel masks all PII and banking coordinates by default:
  - **PAN**: `••••••••••`
  - **Bank Account Number**: `••••••••••••`
  - **UPI VPA**: `user***@upi`
  - **Phone Number**: `+91 ••••• ••123`
- Database encryption: PAN and bank details are encrypted at rest using AES-256-GCM ([`lib/security/encryption.ts`](file:///d:/paytrail/lib/security/encryption.ts)). The owner never sees unencrypted credentials without an explicit action.

### Unmasking Protocol
- Revealing masked credentials requires:
  1. A typed audit justification (min 5 characters) explaining the compliance or dispute reason.
  2. Verified MFA within the preceding 5 minutes.
- When unmasked:
  - An append-only audit log entry is written to `public.audit_log`.
  - A `CRITICAL` severity alert is dispatched immediately to your email and WhatsApp.
  - The unmasked data is held only in ephemeral client state (never persisted to browser storage).

### Read-Only View-As Session
- Enables inspecting a creator's dashboard, deals, and invoices without password sharing.
- Constrained by:
  - **15-Minute Expiration**: Managed via a secure, HTTP-only `pt-view-as` cookie.
  - **Persistent Warning Banner**: Sticky amber banner across top of dashboard displaying remaining time and an instant exit button.
  - **Mutation Lockout**: Deal and invoice Server Actions execute [`assertNotViewAsReadOnly()`](file:///d:/paytrail/lib/security/view-as.ts). Any write attempt throws an error: `Action blocked: Read-only View-As session is active`.

---

## 6. Multi-Channel Security Alerting Pipeline

The platform dispatches multi-channel security alerts via **Resend Email** (primary) and **Meta WhatsApp Cloud API** across 10 security event triggers:

| Alert Trigger | Severity | Channels | Description |
|---|---|---|---|
| `ADMIN_LOGIN_SUCCESS` | INFO | Email, WhatsApp | Successful admin unlock with AAL2 verification |
| `ADMIN_LOGIN_FAILED` | HIGH | Email, WhatsApp | Failed password or TOTP attempt on owner account |
| `ADMIN_UNAUTHORIZED_ACCESS` | HIGH | Email (Summarized) | Non-owner probe on `/admin/*` or `/api/admin/*` |
| `ADMIN_SENSITIVE_REVEAL` | CRITICAL | Email, WhatsApp | Financial credentials unmasked with typed reason |
| `ADMIN_KILL_SWITCH_ARMED` | CRITICAL | Email, WhatsApp | Automated message or reminder dispatch paused |
| `ADMIN_KILL_SWITCH_DISARMED`| HIGH | Email, WhatsApp | Automated message or reminder dispatch resumed |
| `ADMIN_PLAN_OVERRIDE` | HIGH | Email | Manual subscription tier modification applied |
| `ADMIN_VIEW_AS_ACTIVATED` | HIGH | Email | 15-minute read-only customer inspection started |
| `ADMIN_SETTINGS_CHANGED` | MEDIUM | Email | Announcement banner or feature flags toggled |
| `ADMIN_SESSION_TERMINATED` | INFO | Email | Owner logged out or session expired |

### Anti-Spam Sliding Window Summarizer
- Unauthorized route scans and failed MFA attempts are aggregated over a **15-minute sliding window**.
- The first occurrence triggers an alert; subsequent attempts within 15 minutes increment a counter and dispatch a single summary digest when the window elapses, preventing attacker denial-of-service via email flooding.

---

## 7. Append-Only Audit Trail & DPDP Act Compliance

- All administrative mutations are recorded in `public.audit_log`.
- **Database Trigger Protection**: The table is protected by a trigger preventing mutations:
  ```sql
  CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
  RETURNS TRIGGER AS $$
  BEGIN
      RAISE EXCEPTION 'Audit log entries are immutable and cannot be updated or deleted.';
  END;
  $$ LANGUAGE plpgsql;
  ```
- **PII Scrubbing**: [`sanitizeAuditMetadata()`](file:///d:/paytrail/lib/audit.ts) redacts PAN, bank account numbers, IFSC codes, UPI VPAs, phone numbers, auth tokens, and message contents before logging.
- **DPDP Act Anonymization**: When a creator exercises their right to erasure under the Indian Digital Personal Data Protection Act, the controlled function `public.anonymize_audit_log_user(target_user_id)` replaces the `user_id` and personal identifiers with `'[ANONYMIZED_PER_DPDP_ACT]'` while preserving the immutable timestamp and audit action sequence.

---

## 8. Emergency Disaster Recovery Procedures

### Scenario A: Lost MFA Device / Authenticator App
If you lose your mobile device, phone number, or TOTP authenticator app, follow this verified offline recovery process:

> [!CAUTION]
> There are **NO backdoors, bypass codes, or recovery API endpoints** built into the application codebase. Any recovery must be executed directly via the secure Supabase Dashboard.

1. Log in to your [Supabase Organization Dashboard](https://supabase.com/dashboard) using your master database credentials.
2. Navigate to **Authentication** &rarr; **Users**.
3. Locate your owner account by email.
4. Click on **View User Details** &rarr; **Multi-Factor Authentication**.
5. Select **Delete Factor** (or run the SQL snippet below in the SQL Editor to reset factors):
   ```sql
   -- Removes enrolled TOTP MFA factors for the owner account:
   DELETE FROM auth.mfa_factors
   WHERE user_id = 'YOUR_OWNER_UUID_HERE';
   ```
6. Sign in to PayTrail with your owner email and password.
7. Navigate to `/admin/verify-mfa`.
8. The setup view will automatically display a **fresh QR code and secret key** allowing you to re-enroll a new authenticator device.
9. Store the offline recovery codes in an encrypted password manager or physical safe.

---

## 9. Operator Checklist: Manual Setup Instructions

Follow this checklist to provision your single-owner administrative account.

> [!IMPORTANT]
> None of these manual steps are performed automatically by scripts or deployment hooks. You must execute them manually in the sequence described.

### Step 1: Create Your Owner Account First
1. Start the application or navigate to your production deployment at `https://your-domain.com/signup`.
2. Register your personal account using your primary administrative email address.
3. Confirm your email via the link sent to your inbox.
4. Log in to your [Supabase Dashboard](https://supabase.com/dashboard) &rarr; **Authentication** &rarr; **Users**.
5. Copy your **User UID** (a UUID string like `d3b07384-d113-4944-9345-312f5a019ac1`).

---

### Step 2: Run the One-Time Owner Provisioning SQL
Open the **SQL Editor** in your Supabase project dashboard and execute the following SQL script, replacing the placeholder with your actual UUID from Step 1:

```sql
-- ==============================================================================
-- PayTrail One-Time Platform Owner Identity Provisioning Script
-- ==============================================================================

-- 1. Ensure table and constraints exist
CREATE TABLE IF NOT EXISTS public.owner_identity (
    is_singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (is_singleton = TRUE),
    owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    notes TEXT DEFAULT 'Immutable PayTrail Platform Owner'
);

-- 2. Fully revoke all privileges from public application roles
REVOKE ALL ON TABLE public.owner_identity FROM anon, authenticated, service_role, PUBLIC;

-- 3. Insert your Owner UUID into the singleton row
-- REPLACE THIS UUID WITH YOUR ACTUAL SUPABASE USER UID:
INSERT INTO public.owner_identity (is_singleton, owner_user_id, notes)
VALUES (TRUE, 'd3b07384-d113-4944-9345-312f5a019ac1', 'Official PayTrail Owner')
ON CONFLICT (is_singleton) DO UPDATE
SET owner_user_id = EXCLUDED.owner_user_id,
    claimed_at = now();

-- 4. Verify insertion
SELECT is_singleton, owner_user_id, claimed_at, notes
FROM public.owner_identity;
```

---

### Step 3: Set Server-Only Environment Variables on Vercel
In your Vercel Project Dashboard &rarr; **Settings** &rarr; **Environment Variables**, configure the following variables for the **Production** environment:

| Variable Name | Environment | Value Description |
|---|---|---|
| `OWNER_USER_ID` | Production | Your Supabase User UUID (e.g., `d3b07384-...`) |
| `OWNER_EMAIL` | Production | Your administrative email address for security alerts |
| `OWNER_WHATSAPP_PHONE` | Production | Your WhatsApp phone number with country code (e.g., `+919876543210`) |
| `ENCRYPTION_KEY` | Production | 64-character hex string (256-bit symmetric encryption key) |
| `ADMIN_ALLOWED_IPS` | Optional | Comma-separated list of static IP addresses (leave unset if using dynamic IPs) |
| `SUPPORT_REPLY_EMAIL` | Production | Your verified domain sender (e.g., `PayTrail Support <support@yourdomain.com>`) |

> [!WARNING]
> Do NOT set `OWNER_USER_ID` as a `NEXT_PUBLIC_` variable. It must remain strictly server-only.

---

### Step 4: Enroll TOTP MFA and Store Recovery Codes Offline
1. Log in to PayTrail with your owner account.
2. In your browser, navigate to `/admin` (or `/admin/verify-mfa`).
3. Scan the displayed QR code using Google Authenticator, 1Password, or Apple Keychain.
4. Enter the 6-digit verification code.
5. Save the generated recovery codes in a secure, offline password manager.
6. Verify that you are redirected to `/admin/overview` and the green **AAL2 • Owner Only** pill appears in the top navigation rail.

---

### Step 5: Optional Extra Perimeter Security (IP Allowlisting & Cloudflare Access)

#### Option A: Native IP Allowlisting (`ADMIN_ALLOWED_IPS`)
If you have a static residential or office IP address:
1. Determine your public IP at `https://api.ipify.org`.
2. Add `ADMIN_ALLOWED_IPS="203.0.113.50, 198.51.100.22"` in your Vercel Environment Variables.
3. Requests to `/admin/*` from any other IP will receive an immediate stealth 404 rewrite, even if logged in with your owner password.
- *Trade-off*: If your home or mobile ISP rotates your IP, you will need to update the Vercel variable before accessing `/admin`.

#### Option B: Cloudflare Zero Trust Access Gate
For defense against DDoS and zero-day vulnerabilities:
1. In Cloudflare Dashboard &rarr; **Zero Trust** &rarr; **Access** &rarr; **Applications**.
2. Add an application protecting the path: `https://your-domain.com/admin*`.
3. Add a policy allowing only your personal email via Cloudflare OTP or Google Workspace SSO.
- *Trade-off*: Requires routing your primary domain DNS through Cloudflare with proxy mode enabled (`Orange Cloud`).
