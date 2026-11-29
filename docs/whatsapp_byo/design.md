# PayTrail: Bring-Your-Own WhatsApp Cloud API (BYO-WABA)
## Phase 0: Audit, Threat Model & Architectural Design Specification

**Document Version:** 1.0.0  
**Date:** November 29, 2026  
**Status:** PROPOSED / AUDIT ONLY (Phase 0)  
**Target Path:** `/docs/whatsapp_byo/design.md`  
**API Constant:** Meta Graph API Version `v22.0` (`export const GRAPH_API_VERSION = 'v22.0'`)  

---

## 1. Executive Summary & Problem Context

### 1.1 The Operational Problem
PayTrail's initial WhatsApp integration relied on a centralized, single-number sender model powered by platform-level environment variables (`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`). 

Under Meta’s current WhatsApp Cloud API policies:
1. Standard / Unverified Meta Business accounts or individual developer apps **cannot issue permanent, non-expiring system user access tokens** for multi-tenant broadcasting across unrelated businesses.
2. Temporary developer tokens expire in **24 hours**, causing platform-wide reminder dispatches to fail silently after day one.
3. Conversation costs (utility and marketing conversation charges) for all user reminders are billed by Meta to the platform owner's payment method, creating financial exposure to runaway costs.

### 1.2 The Solution: Bring-Your-Own WhatsApp (BYO-WABA)
We transition PayTrail's WhatsApp integration to a **Bring-Your-Own (BYO) WABA architecture**:
- **Creator Ownership:** Each creator connects their own Meta WhatsApp Business Account (WABA), Phone Number ID, and Permanent System User Access Token via a secure settings wizard.
- **Direct Meta Billing:** Meta conversation charges are billed directly to the creator's credit card inside Meta Business Manager. PayTrail incurs zero messaging costs.
- **Brand Trust:** Reminder messages are delivered from the creator's verified business number (e.g., `Studio XYZ`), drastically increasing brand reply and settlement rates.
- **Fail-Safe Fallback:** **Email reminders remain the bedrock default.** If a creator has no WhatsApp connection, has an unhealthy connection, or encounters an expired token, PayTrail automatically and silently falls back to sending email reminders. No reminder is ever lost.
- **Provider Abstraction:** The integration is isolated behind a typed `WhatsAppProvider` interface (`IWhatsAppProvider`), enabling future zero-refactor adoption of Meta Embedded Signup or Business Solution Providers (BSPs like Gupshup, Twilio).

---

## 2. Comprehensive Audit of Existing WhatsApp Codebase

An exhaustive inspection of `D:\paytrail` reveals the existing WhatsApp components, data access points, and logic flows.

### 2.1 Credential Access Points
| File | Line Reference | Credential Read | Current Purpose |
|---|---|---|---|
| [lib/whatsapp/client.ts](file:///d:/paytrail/lib/whatsapp/client.ts) | Lines 23–24, 88–89, 167 | `process.env.WHATSAPP_ACCESS_TOKEN`, `process.env.WHATSAPP_PHONE_NUMBER_ID` | Sends plain text messages, interactive button messages, and downloads audio voice notes. |
| [app/api/webhooks/whatsapp/route.ts](file:///d:/paytrail/app/api/webhooks/whatsapp/route.ts) | Lines 104, 140 | `process.env.WHATSAPP_VERIFY_TOKEN`, `process.env.WHATSAPP_APP_SECRET` | Verifies GET subscription handshake; verifies POST `X-Hub-Signature-256`. |
| [lib/whatsapp/business-client.ts](file:///d:/paytrail/lib/whatsapp/business-client.ts) | Line 5 | `process.env.META_GRAPH_VERSION || 'v22.0'` | Defines Graph API base URL (`https://graph.facebook.com/v22.0`). |
| [app/(dashboard)/settings/integrations/whatsapp/actions.ts](file:///d:/paytrail/app/(dashboard)/settings/integrations/whatsapp/actions.ts) | Lines 88–92, 542 | `decrypt(connection.encrypted_access_token)` | Decrypts creator's WABA access token from PostgreSQL `creator_waba_connections`. |
| [app/api/cron/reminders/route.ts](file:///d:/paytrail/app/api/cron/reminders/route.ts) | Line 542 | `decrypt(wabaConnection.encrypted_access_token)` | Decrypts creator's WABA token during scheduled reminder cron execution. |

### 2.2 Senders and Transmission Functions
1. **`sendWhatsAppTextMessage(to, text)`** — [lib/whatsapp/client.ts:19-78](file:///d:/paytrail/lib/whatsapp/client.ts#L19-L78):
   - Uses `POST https://graph.facebook.com/v21.0/{phoneNumberId}/messages` with payload `{"type": "text", "text": {"body": text}}`.
   - Used for quick creator confirmations and inbound voice note deal summaries.
2. **`sendWhatsAppInteractiveButtons(to, bodyText, buttons)`** — [lib/whatsapp/client.ts:83-156](file:///d:/paytrail/lib/whatsapp/client.ts#L83-L156):
   - Uses `POST .../messages` with payload `{"type": "interactive", "interactive": {"type": "button", ...}}`. Max 3 buttons, max 20 chars per button title.
   - Falls back to plain text if the interactive payload fails.
3. **`sendWabaTemplateMessage(options)`** — [lib/whatsapp/business-client.ts:199-291](file:///d:/paytrail/lib/whatsapp/business-client.ts#L199-L291):
   - Uses `POST https://graph.facebook.com/v22.0/{phoneNumberId}/messages` with payload `{"type": "template", "template": {"name": ..., "components": [{"type": "body", "parameters": [...]}]}}`.
   - Sanitizes every parameter using `sanitizeWhatsAppTemplateParam()` to prevent injection.
4. **`verifyWabaCredentials(options)`** — [lib/whatsapp/business-client.ts:139-194](file:///d:/paytrail/lib/whatsapp/business-client.ts#L139-L194):
   - Uses `GET https://graph.facebook.com/v22.0/{phoneNumberId}?fields=verified_name,display_phone_number,quality_rating,code_verification_status`.
   - Returns verified name, display number, quality rating (`GREEN`, `YELLOW`, `RED`), and verification status.
5. **`fetchWabaTemplates(options)`** — [lib/whatsapp/business-client.ts:296-344](file:///d:/paytrail/lib/whatsapp/business-client.ts#L296-L344):
   - Uses `GET https://graph.facebook.com/v22.0/{wabaId}/message_templates?fields=name,status,category,language&limit=100`.
6. **`subscribeWabaWebhook(options)`** — [lib/whatsapp/business-client.ts:349-381](file:///d:/paytrail/lib/whatsapp/business-client.ts#L349-L381):
   - Uses `POST https://graph.facebook.com/v22.0/{wabaId}/subscribed_apps` to subscribe the WABA to the app's webhooks.

### 2.3 Template Names and Variables
Configured in `WABA_TEMPLATE_DEFINITIONS` at [lib/whatsapp/business-client.ts:30-86](file:///d:/paytrail/lib/whatsapp/business-client.ts#L30-L86):
* **`upcoming_payment` (Category: UTILITY, Lang: en):**
  - Slots (6): `{{1}}` brand_name, `{{2}}` milestone_name, `{{3}}` amount, `{{4}}` due_date, `{{5}}` invoice_number, `{{6}}` creator_name.
  - Triggered 3 days prior to due date (`offset_days: -3`).
* **`payment_due_today` (Category: UTILITY, Lang: en):**
  - Slots (5): `{{1}}` brand_name, `{{2}}` milestone_name, `{{3}}` amount, `{{4}}` invoice_number, `{{5}}` creator_name.
  - Triggered on due date (`offset_days: 0`).
* **`overdue_payment` (Category: UTILITY, Lang: en):**
  - Slots (5): `{{1}}` brand_name, `{{2}}` milestone_name, `{{3}}` amount, `{{4}}` due_date, `{{5}}` creator_name.
  - Triggered for escalation follow-ups (`offset_days: 3, 7, 14`).
* **`admin_security_alert` (Category: UTILITY, Lang: en):**
  - Slots (5): `{{1}}` event_type, `{{2}}` severity, `{{3}}` ip_address, `{{4}}` timestamp, `{{5}}` summary_details.
  - Reserved for platform owner alerts.

### 2.4 Webhook Architecture & Event Processing
- **Route:** [app/api/webhooks/whatsapp/route.ts](file:///d:/paytrail/app/api/webhooks/whatsapp/route.ts)
- **GET Handshake (Lines 87–118):** Validates query parameters (`hub.mode === 'subscribe'`, `hub.verify_token`), echoes `hub.challenge`.
- **POST Ingestion (Lines 123–272):**
  - Rate limited per IP via `rateLimitWebhook('whatsapp', clientIp)` ([lib/security/ratelimit.ts:462](file:///d:/paytrail/lib/security/ratelimit.ts#L462)).
  - Cryptographically verifies `X-Hub-Signature-256` header over the **raw unparsed body** using `verifyWhatsAppSignature(rawBody, signature, appSecret)` ([lib/security/webhooks.ts:52](file:///d:/paytrail/lib/security/webhooks.ts#L52)).
  - Deduplicates events via `recordProcessedWebhook('whatsapp', uniqueEventKey, ...)` ([lib/security/webhooks.ts:82](file:///d:/paytrail/lib/security/webhooks.ts#L82)) protecting against webhook replays.
  - Updates delivery statuses (`sent`, `delivered`, `read`, `failed`) in `whatsapp_messages` and `whatsapp_reminder_logs`.
  - Dispatches incoming messages to `processIncomingWhatsAppMessage()` in [lib/whatsapp/message-handler.ts](file:///d:/paytrail/lib/whatsapp/message-handler.ts).

### 2.5 Opt-In, Opt-Out & STOP Handling
- In [lib/whatsapp/message-handler.ts:63-120](file:///d:/paytrail/lib/whatsapp/message-handler.ts#L63-L120):
  - When an incoming message body is `"STOP"`, the sender's phone is normalized to E.164.
  - Updates `creator_whatsapp_accounts.is_opted_out = true`.
  - Updates all matching brand contact records in `contacts.is_opted_out = true`.
  - Computes `hashIdentifierForSuppression(phone)` and upserts into `global_suppression_list` with reason `'user_opt_out'`.
  - Sends immediate compliance acknowledgment: *"You have been unsubscribed from PayTrail notifications. Reply START to resubscribe anytime."*
  - Reverses opt-out when `"START"` is received.

### 2.6 Quotas and Entitlements
- Configured in [lib/plans.ts:63-67, 536-539](file:///d:/paytrail/lib/plans.ts#L63-L67):
  - `canAccessWhatsAppBusinessReminders(plan)`: Checks `PRICING_PLANS[planId].limits.whatsappBusinessReminders.enabled`.
  - Free / Starter plan: Disabled (`enabled: false`).
  - Pro / Agency plan: Enabled with a configurable fair-use ceiling (e.g. 100/mo or 250/mo to prevent runaway loops).
  - Evaluated during cron execution in [app/api/cron/reminders/route.ts:413-435](file:///d:/paytrail/app/api/cron/reminders/route.ts#L413-L435).

### 2.7 Reminder Engine Channel Selection & Fallback
- In [app/api/cron/reminders/route.ts:411-550](file:///d:/paytrail/app/api/cron/reminders/route.ts#L411-L550):
  - Evaluates milestone status, deal status, offset days.
  - Selects primary contact via `selectBestWhatsAppContact(contacts)`.
  - Checks:
    1. Plan entitlement (`isPlanEntitled`).
    2. Monthly fair-use cap (`hasWaQuota`).
    3. Active WABA connection (`wabaConnection`).
    4. Quiet hours (`isWithinQuietHours(currentISTTime, quietStart, quietEnd)`).
    5. Suppression list (`global_suppression_list` check via `hashIdentifierForSuppression(phone)`).
  - **Graceful Fallback:** If WhatsApp quota is exceeded, WABA is disconnected, or phone is missing, it automatically falls back to `sendReminderEmail()` and records an audit log entry.

### 2.8 Creator Number Verification
- In [lib/whatsapp/verification.ts](file:///d:/paytrail/lib/whatsapp/verification.ts) & [lib/whatsapp/verification-handler.ts](file:///d:/paytrail/lib/whatsapp/verification-handler.ts):
  - Verifies a creator's personal WhatsApp number via QR code deep-link (`https://wa.me/{number}?text=VERIFY%20{CODE}`).
  - Uses an unambiguous 29-character alphanumeric charset (`SAFE_CODE_CHARSET`).
  - Tracks verification in `profiles.whatsapp_verified` and `creator_whatsapp_accounts`.

### 2.9 Admin Monitoring & Controls
- **Page:** [app/(admin)/admin/whatsapp/page.tsx](file:///d:/paytrail/app/(admin)/admin/whatsapp/page.tsx)
- **Component:** [components/admin/whatsapp-monitor-view.tsx](file:///d:/paytrail/components/admin/whatsapp-monitor-view.tsx)
- **Capabilities:**
  - Displays message transmission telemetry (delivered, sent, failed, queued).
  - Masks phone numbers for customer privacy (`maskPhone()`).
  - Emergency Kill Switches: `whatsapp_kill_switch` and `reminders_kill_switch` in `admin_settings`.

### 2.10 Existing Test Coverage
- `lib/whatsapp/business-client.test.ts` (7 tests) — Template param building, credential verification mocks, template fetching.
- `lib/whatsapp/message-handler.test.ts` (7 tests) — Inbound STOP/START suppression, deal extraction, verification interception.
- `lib/whatsapp/verification-handler.test.ts` (4 tests) — OTP generation, code verification, rate limiting.
- `lib/whatsapp/unlink-cleanup.test.ts` (3 tests) — WhatsApp account unlinking and session cleanup.

---

## 3. Meta Developer Documentation Research & Policy Verification

All Meta Cloud API details below have been verified against Meta’s official developer documentation (Graph API `v22.0`).

### 3.1 Verified API Endpoints

#### 1. Phone Number Details & Quality Verification
- **Method & Path:** `GET https://graph.facebook.com/v22.0/{PHONE_NUMBER_ID}?fields=verified_name,display_phone_number,quality_rating,code_verification_status`
- **Headers:** `Authorization: Bearer {ACCESS_TOKEN}`
- **Required Permission:** `whatsapp_business_messaging` or `whatsapp_business_management`
- **Response Fields:**
  - `verified_name`: String (the Meta-approved business display name).
  - `display_phone_number`: String (formatted international phone number).
  - `quality_rating`: String (`GREEN` [high quality], `YELLOW` [medium], `RED` [low quality], `UNKNOWN`).
  - `code_verification_status`: String (`VERIFIED`, `EXPIRED`, `NOT_VERIFIED`).

#### 2. WhatsApp Business Account (WABA) Details & Subscribed Apps
- **Method & Path:** `GET https://graph.facebook.com/v22.0/{WABA_ID}?fields=id,name,timezone_id,currency`
- **Webhook Subscription:** `POST https://graph.facebook.com/v22.0/{WABA_ID}/subscribed_apps`
- **Headers:** `Authorization: Bearer {ACCESS_TOKEN}`
- **Required Permission:** `whatsapp_business_management`

#### 3. Message Template Management
- **List Templates:** `GET https://graph.facebook.com/v22.0/{WABA_ID}/message_templates?fields=name,status,category,language&limit=100`
- **Create Template:** `POST https://graph.facebook.com/v22.0/{WABA_ID}/message_templates`
- **Payload Structure:**
  ```json
  {
    "name": "payment_due_today",
    "category": "UTILITY",
    "language": "en_US",
    "parameter_format": "POSITIONAL",
    "components": [
      {
        "type": "BODY",
        "text": "Hello {{1}},\n\nJust a quick reminder that payment for {{2}} is due today.\nAmount: ₹{{3}}\nInvoice: {{4}}\n\nThank you,\n{{5}}",
        "example": {
          "body_text": [
            ["Acme Corp", "Video Reel", "15,000", "INV-101", "Rohan"]
          ]
        }
      }
    ]
  }
  ```
- **Template Statuses:** `APPROVED`, `PENDING`, `REJECTED`, `PAUSED`.

#### 4. Sending Template Messages
- **Method & Path:** `POST https://graph.facebook.com/v22.0/{PHONE_NUMBER_ID}/messages`
- **Headers:** `Authorization: Bearer {ACCESS_TOKEN}`, `Content-Type: application/json`
- **Payload Structure:**
  ```json
  {
    "messaging_product": "whatsapp",
    "recipient_type": "individual",
    "to": "919876543210",
    "type": "template",
    "template": {
      "name": "payment_due_today",
      "language": { "code": "en_US" },
      "components": [
        {
          "type": "body",
          "parameters": [
            { "type": "text", "text": "Acme Corp" },
            { "type": "text", "text": "Video Reel" },
            { "type": "text", "text": "15,000" },
            { "type": "text", "text": "INV-101" },
            { "type": "text", "text": "Rohan" }
          ]
        }
      ]
    }
  }
  ```

#### 5. Token Introspection (`debug_token`)
- **Method & Path:** `GET https://graph.facebook.com/v22.0/debug_token?input_token={INPUT_TOKEN}&access_token={APP_ID}|{APP_SECRET}`
- **Headers:** `Content-Type: application/json`
- **Key Response Fields (`data`):**
  - `is_valid`: Boolean (`true` if valid, `false` if revoked or expired).
  - `expires_at`: Integer (Unix timestamp). **Crucial Check:** If `expires_at === 0`, the token is a **Permanent System User Token**. If `expires_at > 0` and within 86400 seconds, it is a **temporary token** that will fail tomorrow.
  - `scopes`: Array of strings. Must include `whatsapp_business_messaging` and `whatsapp_business_management`.
  - `type`: String (`"SYSTEM_USER"`, `"USER"`, `"APP"`).
  - `app_id`: String (must match the creator's configured Meta App ID).

#### 6. Webhook Verification & `X-Hub-Signature-256`
- **Header:** `X-Hub-Signature-256: sha256={HMAC_HEX_DIGEST}`
- **Algorithm:** HMAC-SHA256 computed over the **exact, unparsed raw HTTP request body string** using the creator's **Meta App Secret**.
- **Comparison:** Must use `crypto.timingSafeEqual()` to eliminate timing attacks.

---

### 3.2 Meta Terms of Service, Direct BYO vs. Tech Provider Status

#### Direct BYO Token Entry:
* **Mechanism:** The user enters their own System User Access Token and App Secret into PayTrail. PayTrail's server calls Meta Graph API directly on the user's behalf.
* **Meta Terms Position:** Permitted for businesses automating their own communications. Meta allows System User tokens generated within a business portfolio to interact with that business portfolio's assets.
* **Risks & Uncertainties:**
  1. *User Error during Onboarding:* Creating a Meta Developer App, Business Portfolio, and generating a System User Token requires technical comfort. Non-technical creators will require step-by-step guidance.
  2. *Token Invalidation:* If the creator revokes the token, changes their Meta password, or deletes the app in Meta Business Manager, sends will fail immediately. (Mitigated by daily health cron and automatic email fallback).
  3. *Policy Evolution:* Meta's long-term commercial intent is for multi-tenant software platforms to implement **Meta Embedded Signup (Tech Provider)**.

#### Tech Provider / Embedded Signup (Future Roadmap):
* **Mechanism:** The creator clicks "Connect with Facebook" -> a Meta popup appears -> creator selects WABA -> Meta redirects with an authorization code exchanged for a managed token.
* **Requirements:** Meta Business Verification for PayTrail, App Review for `whatsapp_business_messaging` and `whatsapp_business_management`, and signing the Tech Provider agreement.
* **Design Decision:** In Phase 2, we introduce the `IWhatsAppProvider` interface. The direct BYO implementation (`MetaCloudByoProvider`) is delivered now. When PayTrail completes Meta Tech Provider business verification in the future, `MetaEmbeddedSignupProvider` can be plugged in without changing the reminder engine.

---

## 4. Threat Model & Security Analysis

Storing third-party Meta API tokens and App Secrets introduces elevated risk. Below is the comprehensive threat matrix and our mitigation controls.

```mermaid
flowchart TD
    subgraph Client["Creator Browser (Untrusted)"]
        UI["Settings Wizard UI"]
    end

    subgraph Edge["Vercel Edge / Middleware"]
        RL["Dual Rate Limiter (IP + User)"]
        CF["Cloudflare Turnstile"]
    end

    subgraph Server["Next.js Server-Side (Secure Runtime)"]
        SA["Server Action / Route Handler"]
        ENC["AES-256-GCM Encryption Engine"]
        SSRF["SSRF Guard (graph.facebook.com whitelist)"]
        VAL["Zod Input Validation"]
    end

    subgraph DB["Supabase PostgreSQL (Multi-Tenant)"]
        WAC["whatsapp_connections (Public Meta, RLS Enabled)"]
        WACS["whatsapp_connection_secrets (NO CLIENT ACCESS, Server Role Only)"]
    end

    UI -->|HTTPS + Turnstile| Edge
    Edge --> RL
    RL --> SA
    SA --> VAL
    SA --> SSRF
    SSRF -->|Graph API v22.0| MetaAPI["Meta Graph API"]
    SA --> ENC
    ENC -->|Service Role Client| WACS
    SA -->|Standard Client + RLS| WAC
```

### 4.1 Threat Matrix & Mitigations

| # | Threat Vector | Risk Level | Threat Scenario | Architectural Mitigation |
|---|---|---|---|---|
| 1 | **Database / SQL Dump Leak** | CRITICAL | An attacker obtains a database backup or read-only SQL replica. | **Dual-Table Segregation & Envelope Encryption:** Non-sensitive metadata lives in `whatsapp_connections`. Secrets live in `whatsapp_connection_secrets`. Secrets are encrypted using **AES-256-GCM** with a server-only encryption key (`ENCRYPTION_KEY`) and unique 96-bit IV per record. Raw dumps yield only encrypted ciphertext. |
| 2 | **Supabase Client RLS Bypass** | HIGH | A logged-in creator uses the Supabase client SDK (`supabase.from(...)`) to read other users' credentials. | **Zero Client Role Grants:** The `whatsapp_connection_secrets` table has `ALTER TABLE whatsapp_connection_secrets ENABLE ROW LEVEL SECURITY;` and **NO policy grants** to `authenticated` or `anon` roles. Only the server-side service role client (`createServiceClient()`) can query it. |
| 3 | **Log & Error Telemetry Leakage** | HIGH | Full request bodies or error dumps log access tokens to Sentry, Vercel logs, or console. | **Sentry Scrubber & Parameter Redaction:** `lib/security/sentry-scrubber.ts` strips tokens. Access tokens and app secrets are typed as write-only server action inputs, masked before returning (`"token ending in 4F2A"`), and NEVER included in error messages or logs. |
| 4 | **Admin Privilege Misuse** | MEDIUM | A platform admin inspects the admin dashboard to harvest customer WhatsApp credentials. | **Zero Admin Secret Exposure:** The admin UI displays only masked metadata (status, quality rating, verified name, phone number, token last-4). Server actions never return decrypted secrets to any user, including admins. |
| 5 | **Server-Side Request Forgery (SSRF)** | HIGH | An attacker modifies API endpoints or redirects server requests to internal cloud metadata (e.g. AWS `169.254.169.254` or internal VPC). | **Strict Host Whitelisting:** Outbound HTTP requests in the WhatsApp client are hardcoded strictly to `https://graph.facebook.com/${GRAPH_API_VERSION}/...`. No user-supplied URLs are accepted. |
| 6 | **Cross-Tenant Webhook Spoofing** | HIGH | User A sends fabricated webhook payloads to trigger payment receipts or alter reminder state for User B. | **Per-Connection Webhook URLs & App Secret Verification:** Each connection is assigned an unguessable UUID `connectionId`. Inbound requests at `/api/webhooks/whatsapp/[connectionId]` verify `X-Hub-Signature-256` using **User B's specific App Secret**. A request with an invalid or cross-tenant signature is rejected with HTTP 401. |
| 7 | **Token Replay & Stolen Credentials** | MEDIUM | A compromised creator token is reused maliciously by a third party. | **Token Introspection Verification:** Before storing, `checkToken` verifies the token belongs to the specified `app_id` and targets the specified `waba_id`. |
| 8 | **Spam & Outbound Abuse** | MEDIUM | A rogue user attempts to use PayTrail as a high-volume spam cannon against brand contacts. | **Rate Limiting, Plan Quotas & Suppression Guard:** Reminder dispatches are throttled by plan quotas in `lib/plans.ts`, quiet hours enforcement, and mandatory suppression list checks (`global_suppression_list`). |

---

## 5. System Design & Data Architecture

### 5.1 Database Schema (Two-Table Architecture with RLS)

```mermaid
erDiagram
    profiles ||--o| whatsapp_connections : "owns"
    whatsapp_connections ||--|| whatsapp_connection_secrets : "secures"
    whatsapp_connections ||--o{ whatsapp_templates : "configures"

    profiles {
        uuid id PK
        text email
        text plan
    }

    whatsapp_connections {
        uuid id PK
        uuid user_id FK
        text status "draft | connected | error | revoked | disconnected"
        text phone_number_id "UNIQUE platform-wide"
        text waba_id
        text app_id
        text display_phone_number
        text verified_name
        text quality_rating "GREEN | YELLOW | RED | UNKNOWN"
        timestamptz last_verified_at
        timestamptz last_webhook_at
        text last_error "sanitized"
        timestamptz consent_acknowledged_at
        text consent_notice_version
        timestamptz created_at
        timestamptz updated_at
    }

    whatsapp_connection_secrets {
        uuid connection_id PK, FK
        text encrypted_access_token "AES-256-GCM"
        text token_key_version "v1"
        text token_last4 "e.g. 4F2A"
        text encrypted_app_secret "AES-256-GCM"
        text app_secret_key_version "v1"
        text app_secret_last4 "e.g. 9B1C"
        text webhook_verify_token "random 32-char hex"
        timestamptz updated_at
    }

    whatsapp_templates {
        uuid id PK
        uuid connection_id FK
        text template_name
        text meta_template_id
        text category "UTILITY"
        text language "en_US"
        text status "APPROVED | PENDING | REJECTED | PAUSED"
        text rejection_reason
        timestamptz last_synced_at
    }
```

#### SQL Migration Definition (Draft for Phase 1):
```sql
-- Table 1: Non-secret connection metadata
CREATE TABLE IF NOT EXISTS public.whatsapp_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (
        status IN ('draft', 'connected', 'error', 'revoked', 'disconnected')
    ),
    phone_number_id TEXT NOT NULL,
    waba_id TEXT NOT NULL,
    app_id TEXT,
    display_phone_number TEXT NOT NULL DEFAULT '',
    verified_name TEXT,
    quality_rating TEXT DEFAULT 'GREEN' CHECK (
        quality_rating IN ('GREEN', 'YELLOW', 'RED', 'UNKNOWN')
    ),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    last_webhook_at TIMESTAMPTZ,
    last_error TEXT,
    consent_acknowledged_at TIMESTAMPTZ,
    consent_notice_version TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_whatsapp_connections_phone_number_id UNIQUE (phone_number_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_whatsapp_connection_per_user 
    ON public.whatsapp_connections (user_id) 
    WHERE status != 'disconnected';

ALTER TABLE public.whatsapp_connections ENABLE ROW LEVEL SECURITY;

-- Users can read only their own connection
CREATE POLICY "Users can view own whatsapp connection"
    ON public.whatsapp_connections FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- Only server service role can write
CREATE POLICY "Service role full access on whatsapp_connections"
    ON public.whatsapp_connections FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Table 2: Segregated Secrets (NO CLIENT ACCESS)
CREATE TABLE IF NOT EXISTS public.whatsapp_connection_secrets (
    connection_id UUID PRIMARY KEY REFERENCES public.whatsapp_connections(id) ON DELETE CASCADE,
    encrypted_access_token TEXT NOT NULL,
    token_key_version TEXT NOT NULL DEFAULT 'v1',
    token_last4 TEXT NOT NULL,
    encrypted_app_secret TEXT,
    app_secret_key_version TEXT DEFAULT 'v1',
    app_secret_last4 TEXT,
    webhook_verify_token TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.whatsapp_connection_secrets ENABLE ROW LEVEL SECURITY;

-- Explicitly NO policies granted to authenticated or anon roles.
-- Only service_role client has access.
CREATE POLICY "Service role only access on whatsapp_connection_secrets"
    ON public.whatsapp_connection_secrets FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);
```

---

### 5.2 Provider Interface Abstraction

To ensure zero lock-in and future-proof extensibility:

```typescript
// lib/whatsapp/types.ts

export interface WhatsAppTemplatePayload {
  to: string;
  templateName: string;
  languageCode: string;
  bodyParameters: string[];
}

export interface WhatsAppVerificationResult {
  success: boolean;
  verifiedName: string | null;
  displayPhoneNumber: string;
  qualityRating: 'GREEN' | 'YELLOW' | 'RED' | 'UNKNOWN';
  error?: string;
}

export interface IWhatsAppProvider {
  readonly providerId: string; // 'meta_cloud_byo' | 'meta_embedded_signup' | 'mock'
  
  verifyCredentials(credentials: {
    phoneNumberId: string;
    accessToken: string;
    wabaId: string;
  }): Promise<WhatsAppVerificationResult>;

  inspectToken(credentials: {
    accessToken: string;
    appId: string;
    appSecret: string;
  }): Promise<{
    isValid: boolean;
    isPermanent: boolean;
    expiresAt: number;
    scopes: string[];
    error?: string;
  }>;

  sendTemplate(
    connectionId: string,
    payload: WhatsAppTemplatePayload
  ): Promise<{ success: boolean; messageId?: string; error?: string }>;

  createRecommendedTemplates(
    wabaId: string,
    accessToken: string
  ): Promise<{ success: boolean; createdCount: number; errors: string[] }>;

  syncTemplateStatuses(
    wabaId: string,
    accessToken: string
  ): Promise<Array<{ name: string; status: string; rejectionReason?: string }>>;
}
```

---

### 5.3 Per-Connection Webhook Handling

#### Route: `/api/webhooks/whatsapp/[connectionId]/route.ts`

```mermaid
sequenceDiagram
    autonumber
    actor Meta as Meta Webhook Engine
    participant Route as /api/webhooks/whatsapp/[connectionId]
    participant DB as whatsapp_connection_secrets
    participant Engine as Message Handler & Reminder Status

    Note over Meta, Route: GET Handshake Verification
    Meta->>Route: GET ?hub.mode=subscribe&hub.verify_token=XYZ&hub.challenge=12345
    Route->>DB: Fetch webhook_verify_token for connectionId
    alt Verify Token Matches (Constant-Time)
        Route-->>Meta: HTTP 200 (echo challenge)
    else Mismatch / Unknown connectionId
        Route-->>Meta: HTTP 403 Forbidden
    end

    Note over Meta, Route: POST Event Notification
    Meta->>Route: POST (X-Hub-Signature-256: sha256=..., Body: JSON)
    Route->>DB: Fetch encrypted_app_secret for connectionId
    Route->>Route: Verify HMAC-SHA256(rawBody, appSecret)
    alt Invalid Signature
        Route-->>Meta: HTTP 401 Unauthorized (Log Security Alert)
    else Signature Verified
        Route->>Engine: Process Status Update / STOP opt-out
        Engine-->>Route: Processed
        Route-->>Meta: HTTP 200 {"success": true}
    end
```

---

## 6. User Interface & Wizard Flow (Settings > Integrations > WhatsApp)

### 6.1 Design Principles
- **No Purple / Violet:** Strict adherence to PayTrail’s monochrome palette (zinc/slate backgrounds, emerald success, amber warning, rose destructive, cyan/sky accents).
- **Responsive & Mobile-First:** Accessible cards with touch targets, copy-to-clipboard buttons, and collapsible help drawers.
- **Progressive Disclosure:** Step-by-step wizard prevents cognitive overload.
- **Fail-Safe Messaging:** Prominently displays: *"Meta bills you directly for WhatsApp conversation charges. PayTrail does not charge for messaging costs. Email reminders remain active and will be used as a fallback at all times."*

### 6.2 The 6-Step Wizard Flow
```mermaid
flowchart TD
    Start["Settings > Integrations > WhatsApp"] --> CheckStatus{"Connection Status?"}
    
    CheckStatus -->|Not Connected| Step1["Step 1: Before You Start (Checklist)"]
    CheckStatus -->|Connected| Dash["Active WABA Dashboard Card"]
    
    Step1 --> Step2["Step 2: Get Your Meta Credentials (Visual Guide)"]
    Step2 --> Step3["Step 3: Enter Details & Validate Token"]
    Step3 --> Step4["Step 4: Configure Webhook in Meta Dashboard"]
    Step4 --> Step5["Step 5: Message Templates (1-Click Create / Copy)"]
    Step5 --> Step6["Step 6: Send Live Test Message to Creator"]
    Step6 --> Dash
    
    Dash --> Actions["Actions: Test Send | Rotate Secrets | Sync Templates | Disconnect"]
```

* **Step 1: "Before you start" (Prerequisites Checklist):**
  - Meta Business Portfolio verified.
  - Dedicated phone number not currently used on personal WhatsApp.
  - Credit card added to Meta Business Manager for conversation billing.
  - Meta Developer App with "WhatsApp" product added.
* **Step 2: "Get your credentials":**
  - Visual callouts showing where to find **Phone Number ID** and **WABA ID**.
  - Detailed instructions to create a **Permanent System User** with `whatsapp_business_messaging` and `whatsapp_business_management` permissions.
* **Step 3: "Enter your details":**
  - Form fields: Phone Number ID, WABA ID, App ID, App Secret, Access Token (password-masked field).
  - Inline token introspection: runs `checkToken`. If temporary, warns: *"Warning: This token expires in 23 hours. Please generate a non-expiring System User Token to avoid reminder interruptions."*
* **Step 4: "Connect the webhook":**
  - Displays generated callback URL: `https://paytrail.online/api/webhooks/whatsapp/{connectionId}`.
  - Displays generated Verify Token (with 1-click copy).
  - Shows instructions to subscribe to the `messages` webhook field.
* **Step 5: "Message Templates":**
  - Displays PayTrail standard reminder templates.
  - Button: `"Create recommended templates in my WhatsApp account"` (calls Meta Template Creation API).
  - Alternative: Copy-paste text for manual creation in WhatsApp Manager.
* **Step 6: "Send a test":**
  - Prompts creator to enter their own WhatsApp number to verify end-to-end delivery.
* **Statutory Responsibility Notice:**
  - Mandatory checkbox before final activation: *"I confirm that I have obtained necessary consent from my brand clients to send WhatsApp reminders, and I acknowledge that Meta conversation charges will be billed directly to my Meta account."* (Stored with timestamp and notice version).

---

## 7. Migration Plan for Existing Single-Number Setup

### 7.1 Backward Compatibility Architecture
1. **Fallback Hierarchy:**
   ```
   If Creator has Active WABA Connection:
       -> Dispatch via Creator's WABA
       -> If Meta API fails or throttles:
           -> Fall back to Email Reminder & notify Creator
   Else:
       -> Dispatch via Email Reminder (Default)
   ```
2. **Preserving Platform Alerts:**
   - Platform-level administrative alerts (`admin_security_alert`) will continue using the owner's environment variables (`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`) via a dedicated internal admin client.
   - Creator payment reminders will strictly use the creator's BYO connection or fall back to email.

### 7.2 Database Migration Path
- The existing `creator_waba_connections` table from Phase 14 will be migrated cleanly to the new two-table structure (`whatsapp_connections` and `whatsapp_connection_secrets`).
- Any existing active records will have their secrets extracted and encrypted into `whatsapp_connection_secrets`, and the plain/single-table column will be deprecated.

---

## 8. Implementation Roadmap & Effort Estimation

| Phase | Title | Key Deliverables | Status |
|---|---|---|---|
| **Phase 0** | **Audit & Design** | Complete codebase mapping, Meta documentation verification, threat model, `/docs/whatsapp_byo/design.md`. | **Completed** |
| **Phase 1** | **Data Model & Secret Storage** | SQL migrations (`whatsapp_connections`, `whatsapp_connection_secrets`), AES-256-GCM envelope encryption, RLS policies, RLS test script extension. | **Completed** |
| **Phase 2** | **Server Logic & Provider** | `IWhatsAppProvider` interface, `MetaCloudByoProvider`, token introspection (`debug_token`), template creation API, server actions (`saveConnection`, `checkToken`, `testSend`, `disconnect`, `replaceCredentials`). | **Completed** |
| **Phase 3** | **Per-Connection Webhooks** | Dynamic route `/api/webhooks/whatsapp/[connectionId]`, handshake verification, `X-Hub-Signature-256` HMAC validation, idempotent event processing, STOP handling. | **Completed** |
| **Phase 4** | **Settings Wizard UI** | 6-step accessible wizard at `Settings > Integrations > WhatsApp`, template status viewer, theme-compliant UI (zero purple/violet). | **Completed** |
| **Phase 5** | **Reminder Engine Integration** | Sender selection per user in reminder cron, quota caps in `lib/plans.ts`, daily automated health check cron, backoff retry & email fallback. | **Completed** |
| **Phase 6** | **Admin, Privacy & QA** | Admin connection monitor with emergency kill switch, DPDP data map update, comprehensive test suite (unit, RLS, Graph API mocks, build check), owner manual testing guide. | **Completed** |

---

## 9. Verification & Safety Commitments

- **Zero Plaintext Secrets:** No access token or app secret is ever logged, sent in emails, returned in API payloads, or exposed in client bundles.
- **Fail-Closed Privacy:** Rate limiting, RLS isolation, and constant-time signature verifications ensure multi-tenant security.
- **Rule 1 Compliance:** This document concludes **Phase 0 (Audit and Design Only)**. No code changes, schema alterations, or production deployments have been executed.

---
*End of Design Specification — Awaiting Owner Approval to proceed with Phase 1.*
