# PayTrail Bring-Your-Own WhatsApp (BYO-WABA)
## Owner Manual Testing & Operational Runbook

This guide provides end-to-end instructions for the platform owner to manually test, verify, and operate the Bring-Your-Own WhatsApp Business Account (WABA) integration using Meta's Cloud API.

---

## 1. Prerequisites Checklist

To test with real Meta Cloud API endpoints, ensure you have:
1. **Meta Developer Account:** Accessible at [developers.facebook.com](https://developers.facebook.com).
2. **Meta Business Portfolio:** With a payment method attached in Meta Business Manager (required by Meta for WhatsApp conversation charges).
3. **Meta Developer App:** An app with type **Business**, with the **WhatsApp** product added.
4. **Sender Phone Number:**
   - **Option A (Free Sandbox Testing):** Use the free Meta **Test Phone Number** provided under *WhatsApp > API Setup* (requires adding your personal WhatsApp number to the test recipient allowlist).
   - **Option B (Production Testing):** A dedicated phone number registered and verified on WhatsApp Business Platform.

---

## 2. Obtaining Your Meta Credentials

### A. Phone Number ID and WhatsApp Business Account (WABA) ID
1. Navigate to **Meta Developer Portal > [Your App] > WhatsApp > API Setup**.
2. Under **Step 1: Select phone numbers**:
   - Locate **Phone number ID** (e.g., `102938475612345`).
   - Locate **WhatsApp Business Account ID** (e.g., `556677889901234`).
3. Note these down (never commit them to version control).

### B. App ID and App Secret
1. In your Meta Developer App, go to **App settings > Basic**.
2. Copy the **App ID** (public identifier).
3. Click **Show** next to **App Secret** (enter your Meta password if prompted) and copy the secret.

### C. Creating a Permanent System User Access Token
> [!IMPORTANT]
> The temporary token in *API Setup* expires in 23 hours. For uninterrupted payment reminders, you must generate a **Permanent System User Token**.

1. Go to [business.facebook.com/settings](https://business.facebook.com/settings).
2. Select your Business Portfolio.
3. In the left navigation, click **Users > System users**.
4. Click **Add**, name the user (e.g., `PayTrail Integration`), and select the role **Admin**.
5. Click **Assign assets**:
   - Under **WhatsApp Accounts**, select your WABA.
   - Toggle **Full control (Manage WhatsApp Business Account)** on and save changes.
6. Click **Generate new token**:
   - Select your Meta App from the dropdown.
   - Select token expiration: **Never** (Permanent).
   - Check the required permission scopes:
     - `whatsapp_business_messaging`
     - `whatsapp_business_management`
7. Click **Generate Token** and copy the resulting string (starts with `EAAG...`).

---

## 3. Connecting via the PayTrail Settings Wizard

1. Log in to PayTrail as a creator on a **Basic** or **Pro** plan.
2. Navigate to **Settings > Integrations > WhatsApp** (`/settings/integrations/whatsapp`).
3. If no account is connected, the 6-step guided wizard will appear:
   - **Step 1 (Checklist):** Verify your prerequisites and click *Next*.
   - **Step 2 (Guide):** Review visual credential instructions and click *Next*.
   - **Step 3 (Enter Credentials):**
     - Enter **Phone Number ID**, **WABA ID**, **App ID**, **App Secret**, and **System User Access Token**.
     - Observe the inline token validator inspect your token against Meta Graph API.
     - Verify that the validator confirms scopes (`whatsapp_business_messaging`, `whatsapp_business_management`) and token type (`SYSTEM_USER`, permanent).
     - Click *Next*.
   - **Step 4 (Webhook Setup):**
     - Copy the unique **Webhook Callback URL** (`https://paytrail.online/api/webhooks/whatsapp/{connectionId}`).
     - Copy the generated **Verify Token**.
     - In Meta Developer Portal, go to **WhatsApp > Configuration > Webhook**:
       - Click **Edit**, paste Callback URL and Verify Token, then click **Verify and save**.
       - Under **Webhook fields**, click **Manage** and subscribe to **`messages`**.
     - Return to PayTrail and click *Next*.
   - **Step 5 (Templates):**
     - Review the 5 standard UTILITY reminder templates (`pt_rem_upcoming_due`, `pt_rem_due_today`, `pt_rem_overdue_first`, `pt_rem_overdue_second`, `pt_rem_payment_received`).
     - Click **"Create recommended templates in my WhatsApp account"** to create them via Meta API, or copy the provided text for manual creation in Meta WhatsApp Manager.
     - Click *Next*.
   - **Step 6 (Live Test & Consent):**
     - Enter your mobile phone number with country code (e.g., `919876543210`).
     - Click **"Send live test message"**.
     - Verify that a WhatsApp reminder is delivered to your phone within 5 seconds.
     - Check the mandatory statutory consent checkbox: *"I confirm that I have obtained necessary consent from my brand clients to send WhatsApp reminders, and I acknowledge that Meta conversation charges will be billed directly to my Meta account."*
     - Click **"Activate WhatsApp Reminders"**.
4. The screen transitions to the **Active Connected Dashboard Card**, showing your verified business name, quality rating badge (`GREEN`), and masked phone number.

---

## 4. Testing Webhook Receipts and Inbound Opt-Out

### A. Delivery Receipts
1. Send a live test message from the active card.
2. Observe your mobile device:
   - Delivery tick appears (delivered receipt processed by `/api/webhooks/whatsapp/[connectionId]`).
   - Open message (read receipt processed).
3. In PayTrail Admin (`/admin/whatsapp`), verify that the transmission status updates to **Delivered / Read**.

### B. Inbound "STOP" Opt-Out
1. On your phone, reply with **`STOP`** to the reminder message.
2. **Expected Behavior:**
   - PayTrail's webhook receives the inbound message.
   - Automatically replies with: *"You have successfully opted out of automated WhatsApp payment reminders from this sender. Reply START at any time to resume notices."*
   - The phone number is added to `global_suppression_list` and marked `is_opted_out: true` in `contacts`.
   - Subsequent automated reminder cron runs will skip this phone number and fall back to email.

### C. Inbound "START" Opt-In
1. On your phone, reply with **`START`**.
2. **Expected Behavior:**
   - Automatically replies with: *"You have successfully opted back into automated WhatsApp payment reminders from this sender. Reply STOP at any time to opt out."*
   - Phone is removed from suppression list.

---

## 5. Testing Automated Reminder Cron & Email Fallback

### A. Dispatch via Creator WABA
1. Create a deal and a milestone due today with reminder channel set to `whatsapp` or `email_whatsapp`.
2. Add a brand contact with your mobile number.
3. Trigger the reminder cron worker:
   ```bash
   curl -X POST https://paytrail.online/api/cron/reminders \
     -H "Authorization: Bearer <YOUR_CRON_SECRET>"
   ```
4. Verify on your phone:
   - `pt_rem_due_today` template message is received from your own business number.
   - `whatsapp_reminder_logs` records `connection_id` and `cost_type: 'creator_direct'`.

### B. Seamless Email Fallback When Token Revoked
1. In Meta Business Settings, temporarily delete or revoke the token, or enter an invalid secret.
2. Trigger the reminder cron worker:
   ```bash
   curl -X POST https://paytrail.online/api/cron/reminders \
     -H "Authorization: Bearer <YOUR_CRON_SECRET>"
   ```
3. **Expected Behavior:**
   - Meta dispatch fails with error code 190.
   - PayTrail marks the connection `status: 'error'`.
   - PayTrail immediately triggers the **Email Reminder fallback** via Resend so the brand follow-up is not dropped.
   - The creator receives an alert email: *"[Action Required] Your WhatsApp Business Connection Needs Attention"* explaining that reminders have switched to email fallback.

---

## 6. Daily Health Check Cron Operation

Trigger the daily health cron manually to simulate 5:00 AM UTC execution:
```bash
curl -X POST https://paytrail.online/api/cron/whatsapp-health \
  -H "Authorization: Bearer <YOUR_CRON_SECRET>"
```
**Expected Response:**
```json
{
  "success": true,
  "timestamp": "2026-11-29T12:00:00.000Z",
  "checked": 1,
  "healthy": 1,
  "errors": 0,
  "degraded": 0
}
```

---

## 7. Owner Emergency Controls (`/admin/whatsapp`)

1. Log in to the Owner Admin Portal at `/admin/whatsapp`.
2. Review the **Creator BYO Connections** table:
   - Displays all connected creator accounts with masked phone numbers (`+91 98765 ••••10`).
   - Displays Meta WABA ID, Phone Number ID, and current quality rating badge.
   - Displays zero secrets (secrets are strictly inaccessible to the client bundle).
3. **Emergency Per-Connection Kill Switch:**
   - Click **"Revoke"** on a test connection.
   - Enter a reason (e.g., *"Owner manual testing of abusive sender kill switch"*).
   - Click **"Confirm Revocation"**.
   - **Expected Behavior:**
     - Connection status transitions to `revoked`.
     - Stored API tokens are purged from `whatsapp_connection_secrets`.
     - An immutable audit log entry is recorded with your admin user ID and reason.
     - Outbound dispatches for that creator immediately switch to email fallback.
