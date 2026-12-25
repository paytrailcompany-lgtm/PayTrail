export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ProfilePlan = 'free' | 'basic' | 'intermediate' | 'pro';
export type ThemePreference = 'system' | 'light' | 'dark';
export type LocalePreference = 'en' | 'hi' | 'hi-en';
export type ContactRole = 'marketing' | 'finance' | 'agency' | 'manager';
export type DealStatus = 'draft' | 'sent' | 'pending' | 'partially_paid' | 'overdue' | 'paid' | 'disputed';
export type MilestoneLabel = 'advance' | 'on_posting' | 'on_completion' | 'custom';
export type MilestoneStatus = 'pending' | 'partially_paid' | 'overdue' | 'paid' | 'disputed';
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
export type BrandApprovalStatus = 'pending' | 'approved' | 'changes_requested' | 'disputed' | 'payment_claimed' | 'paid';
export type PaymentMethod = 'upi' | 'bank_transfer' | 'neft' | 'rtgs' | 'imps' | 'cheque' | 'other';
export type ReminderStatus = 'scheduled' | 'sent' | 'failed' | 'cancelled';
export type WabaConnectionStatus =
  | 'connected'
  | 'disconnected'
  | 'expired'
  | 'reauth_required'
  | 'pending_verification';
export type WabaTemplateStatus = 'APPROVED' | 'PENDING' | 'REJECTED' | 'PAUSED';
export type WhatsAppReminderLogStatus =
  | 'scheduled'
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'cancelled';
export type ReminderChannel = 'email' | 'whatsapp' | 'email_whatsapp';
export type WhatsAppByoConnectionStatus =
  | 'draft'
  | 'connected'
  | 'error'
  | 'revoked'
  | 'disconnected';
export type WhatsAppCostType = 'creator_direct' | 'platform';
export type WhatsAppQualityRating = 'GREEN' | 'YELLOW' | 'RED' | 'UNKNOWN';

export interface WabaConnectionSettings {
  auto_send: boolean;
  fallback_to_email: boolean;
  quiet_hours_start: string;
  quiet_hours_end: string;
}

export interface BankDetails {
  account_number: string;
  ifsc_code: string;
  bank_name: string;
  beneficiary_name: string;
}

export interface ReminderStep {
  offset_days: number;
  channel: 'email' | 'whatsapp' | 'email_whatsapp';
  template_id: string;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit_price_paise: number;
  amount_paise: number;
}

export interface RateCardItem {
  id: string;
  title: string;
  description?: string;
  startingPriceINR: number;
  deliverables?: string;
}

export interface PaymentClaim {
  utr: string;
  claimed_at: string;
  expected_date?: string;
  notes?: string;
  contact_email?: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          handle: string;
          business_name: string;
          pan: string;
          gstin: string | null;
          address: string;
          upi_id: string;
          bank_details: BankDetails | Json | null;
          plan: ProfilePlan;
          theme_preference: ThemePreference;
          preferred_locale?: LocalePreference;
          timezone: string;
          onboarding_completed: boolean;
          is_adult_confirmed?: boolean;
          accepted_privacy_version?: string | null;
          accepted_terms_version?: string | null;
          last_reconsent_at?: string | null;
          is_frozen: boolean;
          frozen_reason: string | null;
          frozen_at: string | null;
          whatsapp_number_encrypted?: string | null;
          whatsapp_number_hash?: string | null;
          whatsapp_verified_at?: string | null;
          whatsapp_consent_at?: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          handle: string;
          business_name: string;
          pan?: string;
          gstin?: string | null;
          address?: string;
          upi_id?: string;
          bank_details?: BankDetails | Json | null;
          plan?: ProfilePlan;
          theme_preference?: ThemePreference;
          preferred_locale?: LocalePreference;
          timezone?: string;
          onboarding_completed?: boolean;
          is_adult_confirmed?: boolean;
          accepted_privacy_version?: string | null;
          accepted_terms_version?: string | null;
          last_reconsent_at?: string | null;
          is_frozen?: boolean;
          frozen_reason?: string | null;
          frozen_at?: string | null;
          whatsapp_number_encrypted?: string | null;
          whatsapp_number_hash?: string | null;
          whatsapp_verified_at?: string | null;
          whatsapp_consent_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          handle?: string;
          business_name?: string;
          pan?: string;
          gstin?: string | null;
          address?: string;
          upi_id?: string;
          bank_details?: BankDetails | Json | null;
          plan?: ProfilePlan;
          theme_preference?: ThemePreference;
          preferred_locale?: LocalePreference;
          timezone?: string;
          onboarding_completed?: boolean;
          is_adult_confirmed?: boolean;
          accepted_privacy_version?: string | null;
          accepted_terms_version?: string | null;
          last_reconsent_at?: string | null;
          is_frozen?: boolean;
          frozen_reason?: string | null;
          frozen_at?: string | null;
          whatsapp_number_encrypted?: string | null;
          whatsapp_number_hash?: string | null;
          whatsapp_verified_at?: string | null;
          whatsapp_consent_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      brands: {
        Row: {
          id: string;
          name: string;
          category: string;
          website: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          category: string;
          website?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          category?: string;
          website?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      contacts: {
        Row: {
          id: string;
          user_id: string;
          brand_id: string;
          name: string;
          role: ContactRole;
          email: string;
          phone: string | null;
          consent_warranty_confirmed: boolean;
          consent_warranty_at: string | null;
          consent_notice_version: string;
          is_opted_out: boolean;
          opted_out_at: string | null;
          opt_out_reason: string | null;
          opt_out_channel: string | null;
          whatsapp_consent_at: string | null;
          whatsapp_consent_by: string | null;
          whatsapp_consent_text: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          brand_id: string;
          name: string;
          role: ContactRole;
          email: string;
          phone?: string | null;
          consent_warranty_confirmed?: boolean;
          consent_warranty_at?: string | null;
          consent_notice_version?: string;
          is_opted_out?: boolean;
          opted_out_at?: string | null;
          opt_out_reason?: string | null;
          opt_out_channel?: string | null;
          whatsapp_consent_at?: string | null;
          whatsapp_consent_by?: string | null;
          whatsapp_consent_text?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          brand_id?: string;
          name?: string;
          role?: ContactRole;
          email?: string;
          phone?: string | null;
          consent_warranty_confirmed?: boolean;
          consent_warranty_at?: string | null;
          consent_notice_version?: string;
          is_opted_out?: boolean;
          opted_out_at?: string | null;
          opt_out_reason?: string | null;
          opt_out_channel?: string | null;
          whatsapp_consent_at?: string | null;
          whatsapp_consent_by?: string | null;
          whatsapp_consent_text?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      deals: {
        Row: {
          id: string;
          user_id: string;
          brand_id: string;
          campaign_name: string;
          deliverables: string;
          total_amount_paise: number;
          currency: string;
          payment_terms_days: number;
          status: DealStatus;
          notes: string | null;
          deal_date: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          brand_id: string;
          campaign_name: string;
          deliverables: string;
          total_amount_paise: number;
          currency?: string;
          payment_terms_days?: number;
          status?: DealStatus;
          notes?: string | null;
          deal_date?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          brand_id?: string;
          campaign_name?: string;
          deliverables?: string;
          total_amount_paise?: number;
          currency?: string;
          payment_terms_days?: number;
          status?: DealStatus;
          notes?: string | null;
          deal_date?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      milestones: {
        Row: {
          id: string;
          deal_id: string;
          label: MilestoneLabel;
          custom_label: string | null;
          amount_paise: number;
          due_date: string;
          status: MilestoneStatus;
          paid_amount_paise: number;
          paid_at: string | null;
          whatsapp_enabled?: boolean;
          reminder_channel?: ReminderChannel;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          deal_id: string;
          label: MilestoneLabel;
          custom_label?: string | null;
          amount_paise: number;
          due_date: string;
          status?: MilestoneStatus;
          paid_amount_paise?: number;
          paid_at?: string | null;
          whatsapp_enabled?: boolean;
          reminder_channel?: ReminderChannel;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          deal_id?: string;
          label?: MilestoneLabel;
          custom_label?: string | null;
          amount_paise?: number;
          due_date?: string;
          status?: MilestoneStatus;
          paid_amount_paise?: number;
          paid_at?: string | null;
          whatsapp_enabled?: boolean;
          reminder_channel?: ReminderChannel;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      invoices: {
        Row: {
          id: string;
          deal_id: string;
          milestone_id: string | null;
          user_id: string;
          invoice_number: string;
          issue_date: string;
          due_date: string;
          line_items: Json;
          gst_rate: number;
          tds_rate: number;
          subtotal_paise: number;
          tax_paise: number;
          total_paise: number;
          pdf_url: string | null;
          status: InvoiceStatus;
          brand_approval_status?: BrandApprovalStatus;
          payment_claim?: PaymentClaim | Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          deal_id: string;
          milestone_id?: string | null;
          user_id: string;
          invoice_number: string;
          issue_date?: string;
          due_date: string;
          line_items?: Json;
          gst_rate?: number;
          tds_rate?: number;
          subtotal_paise: number;
          tax_paise?: number;
          total_paise: number;
          pdf_url?: string | null;
          status?: InvoiceStatus;
          brand_approval_status?: BrandApprovalStatus;
          payment_claim?: PaymentClaim | Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          deal_id?: string;
          milestone_id?: string | null;
          user_id?: string;
          invoice_number?: string;
          issue_date?: string;
          due_date?: string;
          line_items?: Json;
          gst_rate?: number;
          tds_rate?: number;
          subtotal_paise?: number;
          tax_paise?: number;
          total_paise?: number;
          pdf_url?: string | null;
          status?: InvoiceStatus;
          brand_approval_status?: BrandApprovalStatus;
          payment_claim?: PaymentClaim | Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          user_id: string;
          milestone_id: string;
          amount_paise: number;
          paid_on: string;
          method: PaymentMethod;
          reference: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          milestone_id: string;
          amount_paise: number;
          paid_on?: string;
          method?: PaymentMethod;
          reference?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          milestone_id?: string;
          amount_paise?: number;
          paid_on?: string;
          method?: PaymentMethod;
          reference?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reminder_rules: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          steps: Json;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          steps?: Json;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          steps?: Json;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reminders: {
        Row: {
          id: string;
          user_id: string;
          milestone_id: string;
          contact_id: string;
          channel: 'email';
          template: string;
          scheduled_for: string;
          sent_at: string | null;
          status: ReminderStatus;
          error: string | null;
          idempotency_key: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          milestone_id: string;
          contact_id: string;
          channel?: 'email';
          template: string;
          scheduled_for: string;
          sent_at?: string | null;
          status?: ReminderStatus;
          error?: string | null;
          idempotency_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          milestone_id?: string;
          contact_id?: string;
          channel?: 'email';
          template?: string;
          scheduled_for?: string;
          sent_at?: string | null;
          status?: ReminderStatus;
          error?: string | null;
          idempotency_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      brand_reports: {
        Row: {
          id: string;
          deal_id: string;
          user_id: string;
          brand_id: string;
          days_late: number;
          needed_chasing: boolean;
          disputed: boolean;
          rating: number;
          comment: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          deal_id: string;
          user_id: string;
          brand_id: string;
          days_late?: number;
          needed_chasing?: boolean;
          disputed?: boolean;
          rating: number;
          comment?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          deal_id?: string;
          user_id?: string;
          brand_id?: string;
          days_late?: number;
          needed_chasing?: boolean;
          disputed?: boolean;
          rating?: number;
          comment?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: string;
          user_id: string | null;
          action: string;
          entity_type: string | null;
          entity_id: string | null;
          ip_address: string | null;
          user_agent: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          action: string;
          entity_type?: string | null;
          entity_id?: string | null;
          ip_address?: string | null;
          user_agent?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          action?: string;
          entity_type?: string | null;
          entity_id?: string | null;
          ip_address?: string | null;
          user_agent?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      whatsapp_messages: {
        Row: {
          id: string;
          user_id: string;
          deal_id: string | null;
          contact_id: string | null;
          phone: string;
          direction: 'outbound' | 'inbound';
          message_id: string | null;
          template_name: string | null;
          status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
          error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          deal_id?: string | null;
          contact_id?: string | null;
          phone: string;
          direction: 'outbound' | 'inbound';
          message_id?: string | null;
          template_name?: string | null;
          status?: 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
          error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          deal_id?: string | null;
          contact_id?: string | null;
          phone?: string;
          direction?: 'outbound' | 'inbound';
          message_id?: string | null;
          template_name?: string | null;
          status?: 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
          error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      processed_webhooks: {
        Row: {
          id: string;
          provider: 'razorpay' | 'whatsapp';
          webhook_id: string;
          event_type: string;
          payload_hash: string;
          processed_at: string;
        };
        Insert: {
          id?: string;
          provider: 'razorpay' | 'whatsapp';
          webhook_id: string;
          event_type: string;
          payload_hash: string;
          processed_at?: string;
        };
        Update: {
          id?: string;
          provider?: 'razorpay' | 'whatsapp';
          webhook_id?: string;
          event_type?: string;
          payload_hash?: string;
          processed_at?: string;
        };
        Relationships: [];
      };
      studio_folders: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      studio_saved_items: {
        Row: {
          id: string;
          user_id: string;
          type: 'hook' | 'idea' | 'caption' | 'hashtag';
          title: string;
          content: Json;
          folder_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: 'hook' | 'idea' | 'caption' | 'hashtag';
          title?: string;
          content: Json;
          folder_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: 'hook' | 'idea' | 'caption' | 'hashtag';
          title?: string;
          content?: Json;
          folder_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      studio_generations: {
        Row: {
          id: string;
          user_id: string;
          tool: 'ideas' | 'captions' | 'hashtags';
          input: Json;
          output: Json;
          prompt_tokens: number;
          completion_tokens: number;
          estimated_cost_inr: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          tool: 'ideas' | 'captions' | 'hashtags';
          input: Json;
          output: Json;
          prompt_tokens?: number;
          completion_tokens?: number;
          estimated_cost_inr?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          tool?: 'ideas' | 'captions' | 'hashtags';
          input?: Json;
          output?: Json;
          prompt_tokens?: number;
          completion_tokens?: number;
          estimated_cost_inr?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      studio_usage_counters: {
        Row: {
          id: string;
          user_id: string;
          feature: 'captions' | 'hashtags' | 'ideas';
          period_start: string;
          count: number;
        };
        Insert: {
          id?: string;
          user_id: string;
          feature: 'captions' | 'hashtags' | 'ideas';
          period_start: string;
          count?: number;
        };
        Update: {
          id?: string;
          user_id?: string;
          feature?: 'captions' | 'hashtags' | 'ideas';
          period_start?: string;
          count?: number;
        };
        Relationships: [];
      };
      creator_link_pages: {
        Row: {
          id: string;
          user_id: string;
          handle: string;
          is_enabled: boolean;
          display_name: string;
          bio: string | null;
          avatar_url: string | null;
          upi_id: string | null;
          show_upi: boolean;
          rate_card: Json;
          noindex: boolean;
          hide_branding: boolean;
          view_count: number;
          moderation_flagged: boolean;
          moderation_reason: string | null;
          moderated_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          handle: string;
          is_enabled?: boolean;
          display_name: string;
          bio?: string | null;
          avatar_url?: string | null;
          upi_id?: string | null;
          show_upi?: boolean;
          rate_card?: Json;
          noindex?: boolean;
          hide_branding?: boolean;
          view_count?: number;
          moderation_flagged?: boolean;
          moderation_reason?: string | null;
          moderated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          handle?: string;
          is_enabled?: boolean;
          display_name?: string;
          bio?: string | null;
          avatar_url?: string | null;
          upi_id?: string | null;
          show_upi?: boolean;
          rate_card?: Json;
          noindex?: boolean;
          hide_branding?: boolean;
          view_count?: number;
          moderation_flagged?: boolean;
          moderation_reason?: string | null;
          moderated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      link_page_abuse_reports: {
        Row: {
          id: string;
          handle: string;
          reason: string;
          details: string | null;
          reporter_ip_hash: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          handle: string;
          reason: string;
          details?: string | null;
          reporter_ip_hash: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          handle?: string;
          reason?: string;
          details?: string | null;
          reporter_ip_hash?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      creator_whatsapp_accounts: {
        Row: {
          id: string;
          user_id: string;
          phone: string;
          is_verified: boolean;
          verification_code_hash: string | null;
          code_expires_at: string | null;
          consent_given_at: string | null;
          is_opted_out: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          phone: string;
          is_verified?: boolean;
          verification_code_hash?: string | null;
          code_expires_at?: string | null;
          consent_given_at?: string | null;
          is_opted_out?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          phone?: string;
          is_verified?: boolean;
          verification_code_hash?: string | null;
          code_expires_at?: string | null;
          consent_given_at?: string | null;
          is_opted_out?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      whatsapp_deal_sessions: {
        Row: {
          id: string;
          user_id: string;
          phone: string;
          session_type: 'voice_deal' | 'text_deal';
          extracted_data: Json;
          transcript_snippet: string | null;
          status: 'pending_confirmation' | 'confirmed' | 'cancelled' | 'expired';
          created_deal_id: string | null;
          created_at: string;
          expires_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          phone: string;
          session_type?: 'voice_deal' | 'text_deal';
          extracted_data: Json;
          transcript_snippet?: string | null;
          status?: 'pending_confirmation' | 'confirmed' | 'cancelled' | 'expired';
          created_deal_id?: string | null;
          created_at?: string;
          expires_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          phone?: string;
          session_type?: 'voice_deal' | 'text_deal';
          extracted_data?: Json;
          transcript_snippet?: string | null;
          status?: 'pending_confirmation' | 'confirmed' | 'cancelled' | 'expired';
          created_deal_id?: string | null;
          created_at?: string;
          expires_at?: string;
        };
        Relationships: [];
      };
      invoice_portal_tokens: {
        Row: {
          id: string;
          invoice_id: string;
          user_id: string;
          token_hash: string;
          expires_at: string;
          is_revoked: boolean;
          last_accessed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          invoice_id: string;
          user_id: string;
          token_hash: string;
          expires_at?: string;
          is_revoked?: boolean;
          last_accessed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          invoice_id?: string;
          user_id?: string;
          token_hash?: string;
          expires_at?: string;
          is_revoked?: boolean;
          last_accessed_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      invoice_portal_activities: {
        Row: {
          id: string;
          invoice_id: string;
          portal_token_id: string | null;
          activity_type:
            | 'viewed'
            | 'approved'
            | 'changes_requested'
            | 'dispute_raised'
            | 'payment_claimed'
            | 'payment_confirmed'
            | 'payment_rejected';
          details: Json;
          ip_hash: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          invoice_id: string;
          portal_token_id?: string | null;
          activity_type:
            | 'viewed'
            | 'approved'
            | 'changes_requested'
            | 'dispute_raised'
            | 'payment_claimed'
            | 'payment_confirmed'
            | 'payment_rejected';
          details?: Json;
          ip_hash?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          invoice_id?: string;
          portal_token_id?: string | null;
          activity_type?:
            | 'viewed'
            | 'approved'
            | 'changes_requested'
            | 'dispute_raised'
            | 'payment_claimed'
            | 'payment_confirmed'
            | 'payment_rejected';
          details?: Json;
          ip_hash?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      creator_waba_connections: {
        Row: {
          id: string;
          user_id: string;
          waba_id: string;
          phone_number_id: string;
          phone_number: string;
          business_name: string;
          encrypted_access_token: string;
          connection_status: WabaConnectionStatus;
          quality_rating: string | null;
          verified_name: string | null;
          code_verification_status: string | null;
          settings: WabaConnectionSettings | Json;
          last_verified_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          waba_id: string;
          phone_number_id: string;
          phone_number: string;
          business_name: string;
          encrypted_access_token: string;
          connection_status?: WabaConnectionStatus;
          quality_rating?: string | null;
          verified_name?: string | null;
          code_verification_status?: string | null;
          settings?: WabaConnectionSettings | Json;
          last_verified_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          waba_id?: string;
          phone_number_id?: string;
          phone_number?: string;
          business_name?: string;
          encrypted_access_token?: string;
          connection_status?: WabaConnectionStatus;
          quality_rating?: string | null;
          verified_name?: string | null;
          code_verification_status?: string | null;
          settings?: WabaConnectionSettings | Json;
          last_verified_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      waba_templates: {
        Row: {
          id: string;
          user_id: string;
          waba_id: string;
          template_name: string;
          language: string;
          category: string;
          status: WabaTemplateStatus;
          body_text: string;
          variables_schema: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          waba_id: string;
          template_name: string;
          language?: string;
          category?: string;
          status?: WabaTemplateStatus;
          body_text: string;
          variables_schema?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          waba_id?: string;
          template_name?: string;
          language?: string;
          category?: string;
          status?: WabaTemplateStatus;
          body_text?: string;
          variables_schema?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      whatsapp_reminder_logs: {
        Row: {
          id: string;
          user_id: string;
          deal_id: string;
          milestone_id: string;
          invoice_id: string | null;
          contact_id: string | null;
          connection_id: string | null;
          cost_type: WhatsAppCostType;
          meta_message_id: string | null;
          recipient_phone: string;
          recipient_name: string | null;
          brand_name: string | null;
          template_name: string;
          idempotency_key: string;
          status: WhatsAppReminderLogStatus;
          error_message: string | null;
          retry_count: number;
          scheduled_for: string;
          sent_at: string | null;
          delivered_at: string | null;
          read_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          deal_id: string;
          milestone_id: string;
          invoice_id?: string | null;
          contact_id?: string | null;
          connection_id?: string | null;
          cost_type?: WhatsAppCostType;
          meta_message_id?: string | null;
          recipient_phone: string;
          recipient_name?: string | null;
          brand_name?: string | null;
          template_name: string;
          idempotency_key: string;
          status: WhatsAppReminderLogStatus;
          error_message?: string | null;
          retry_count?: number;
          scheduled_for: string;
          sent_at?: string | null;
          delivered_at?: string | null;
          read_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          deal_id?: string;
          milestone_id?: string;
          invoice_id?: string | null;
          contact_id?: string | null;
          connection_id?: string | null;
          cost_type?: WhatsAppCostType;
          meta_message_id?: string | null;
          recipient_phone?: string;
          recipient_name?: string | null;
          brand_name?: string | null;
          template_name?: string;
          idempotency_key?: string;
          status?: WhatsAppReminderLogStatus;
          error_message?: string | null;
          retry_count?: number;
          scheduled_for?: string;
          sent_at?: string | null;
          delivered_at?: string | null;
          read_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      whatsapp_connections: {
        Row: {
          id: string;
          user_id: string;
          status: WhatsAppByoConnectionStatus;
          phone_number_id: string;
          waba_id: string;
          app_id: string | null;
          display_phone_number: string;
          verified_name: string | null;
          quality_rating: WhatsAppQualityRating | null;
          last_verified_at: string;
          last_webhook_at: string | null;
          last_error: string | null;
          consent_acknowledged_at: string | null;
          consent_notice_version: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: WhatsAppByoConnectionStatus;
          phone_number_id: string;
          waba_id: string;
          app_id?: string | null;
          display_phone_number?: string;
          verified_name?: string | null;
          quality_rating?: WhatsAppQualityRating | null;
          last_verified_at?: string;
          last_webhook_at?: string | null;
          last_error?: string | null;
          consent_acknowledged_at?: string | null;
          consent_notice_version?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: WhatsAppByoConnectionStatus;
          phone_number_id?: string;
          waba_id?: string;
          app_id?: string | null;
          display_phone_number?: string;
          verified_name?: string | null;
          quality_rating?: WhatsAppQualityRating | null;
          last_verified_at?: string;
          last_webhook_at?: string | null;
          last_error?: string | null;
          consent_acknowledged_at?: string | null;
          consent_notice_version?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      whatsapp_connection_secrets: {
        Row: {
          connection_id: string;
          encrypted_access_token: string;
          token_key_version: string;
          token_last4: string;
          encrypted_app_secret: string | null;
          app_secret_key_version: string | null;
          app_secret_last4: string | null;
          webhook_verify_token: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          connection_id: string;
          encrypted_access_token: string;
          token_key_version?: string;
          token_last4: string;
          encrypted_app_secret?: string | null;
          app_secret_key_version?: string | null;
          app_secret_last4?: string | null;
          webhook_verify_token: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          connection_id?: string;
          encrypted_access_token?: string;
          token_key_version?: string;
          token_last4?: string;
          encrypted_app_secret?: string | null;
          app_secret_key_version?: string | null;
          app_secret_last4?: string | null;
          webhook_verify_token?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      owner_identity: {
        Row: {
          is_singleton: boolean;
          owner_user_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          is_singleton?: boolean;
          owner_user_id: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          is_singleton?: boolean;
          owner_user_id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_settings: {
        Row: {
          is_singleton: boolean;
          whatsapp_kill_switch: boolean;
          reminders_kill_switch: boolean;
          maintenance_mode: boolean;
          announcement_banner: Json | null;
          feature_flags: Json;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          is_singleton?: boolean;
          whatsapp_kill_switch?: boolean;
          reminders_kill_switch?: boolean;
          maintenance_mode?: boolean;
          announcement_banner?: Json | null;
          feature_flags?: Json;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          is_singleton?: boolean;
          whatsapp_kill_switch?: boolean;
          reminders_kill_switch?: boolean;
          maintenance_mode?: boolean;
          announcement_banner?: Json | null;
          feature_flags?: Json;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_blocked_attempts: {
        Row: {
          id: string;
          ip_address: string;
          attempt_type: string;
          path: string;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          ip_address: string;
          attempt_type?: string;
          path: string;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          ip_address?: string;
          attempt_type?: string;
          path?: string;
          user_agent?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      studio_guides: {
        Row: {
          id: string;
          slug: string;
          title: string;
          topic: string;
          summary: string;
          body: string;
          read_time_mins: number;
          tier_required: 'free' | 'basic' | 'pro';
          sort_order: number;
          status: 'draft' | 'published' | 'archived';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          title: string;
          topic?: string;
          summary: string;
          body: string;
          read_time_mins?: number;
          tier_required?: 'free' | 'basic' | 'pro';
          sort_order?: number;
          status?: 'draft' | 'published' | 'archived';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          title?: string;
          topic?: string;
          summary?: string;
          body?: string;
          read_time_mins?: number;
          tier_required?: 'free' | 'basic' | 'pro';
          sort_order?: number;
          status?: 'draft' | 'published' | 'archived';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      studio_hooks: {
        Row: {
          id: string;
          hook_key: string | null;
          text: string;
          is_template: boolean;
          niche: string;
          platform: string;
          goal: string;
          style: string;
          tier_required: 'free' | 'basic' | 'pro';
          status: 'draft' | 'published' | 'archived';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          hook_key?: string | null;
          text: string;
          is_template?: boolean;
          niche?: string;
          platform?: string;
          goal?: string;
          style?: string;
          tier_required?: 'free' | 'basic' | 'pro';
          status?: 'draft' | 'published' | 'archived';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          hook_key?: string | null;
          text?: string;
          is_template?: boolean;
          niche?: string;
          platform?: string;
          goal?: string;
          style?: string;
          tier_required?: 'free' | 'basic' | 'pro';
          status?: 'draft' | 'published' | 'archived';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      support_inquiries: {
        Row: {
          id: string;
          user_id: string | null;
          name: string;
          email: string;
          subject: string;
          message: string;
          status: 'open' | 'replied' | 'closed';
          reply_notes: string | null;
          replied_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          name: string;
          email: string;
          subject: string;
          message: string;
          status?: 'open' | 'replied' | 'closed';
          reply_notes?: string | null;
          replied_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          name?: string;
          email?: string;
          subject?: string;
          message?: string;
          status?: 'open' | 'replied' | 'closed';
          reply_notes?: string | null;
          replied_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      billing_profiles: {
        Row: {
          id: string;
          user_id: string;
          full_name: string;
          email: string;
          phone: string;
          business_name: string;
          gstin: string | null;
          address_line1: string;
          address_line2: string;
          city: string;
          state: string;
          postal_code: string;
          country: string;
          terms_accepted_at: string;
          terms_version: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          full_name: string;
          email: string;
          phone: string;
          business_name?: string;
          gstin?: string | null;
          address_line1: string;
          address_line2?: string;
          city: string;
          state: string;
          postal_code: string;
          country?: string;
          terms_accepted_at?: string;
          terms_version?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          full_name?: string;
          email?: string;
          phone?: string;
          business_name?: string;
          gstin?: string | null;
          address_line1?: string;
          address_line2?: string;
          city?: string;
          state?: string;
          postal_code?: string;
          country?: string;
          terms_accepted_at?: string;
          terms_version?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      pending_checkout: {
        Row: {
          id: string;
          user_id: string;
          plan: 'basic' | 'pro';
          billing_cycle: 'monthly' | 'yearly';
          subscription_id: string;
          amount_paise: number;
          gst_paise: number;
          total_paise: number;
          status: 'pending' | 'completed' | 'expired' | 'failed';
          razorpay_payment_id: string | null;
          razorpay_order_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          plan: 'basic' | 'pro';
          billing_cycle: 'monthly' | 'yearly';
          subscription_id: string;
          amount_paise: number;
          gst_paise?: number;
          total_paise: number;
          status?: 'pending' | 'completed' | 'expired' | 'failed';
          razorpay_payment_id?: string | null;
          razorpay_order_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          plan?: 'basic' | 'pro';
          billing_cycle?: 'monthly' | 'yearly';
          subscription_id?: string;
          amount_paise?: number;
          gst_paise?: number;
          total_paise?: number;
          status?: 'pending' | 'completed' | 'expired' | 'failed';
          razorpay_payment_id?: string | null;
          razorpay_order_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          razorpay_subscription_id: string;
          razorpay_plan_id: string | null;
          razorpay_customer_id: string | null;
          plan: 'basic' | 'pro';
          billing_cycle: 'monthly' | 'yearly';
          status: 'created' | 'authenticated' | 'active' | 'pending' | 'halted' | 'paused' | 'cancelled' | 'completed' | 'expired';
          current_period_start: string | null;
          current_period_end: string | null;
          cancel_at_period_end: boolean;
          cancelled_at: string | null;
          paused_at: string | null;
          latest_payment_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          razorpay_subscription_id: string;
          razorpay_plan_id?: string | null;
          razorpay_customer_id?: string | null;
          plan: 'basic' | 'pro';
          billing_cycle: 'monthly' | 'yearly';
          status?: 'created' | 'authenticated' | 'active' | 'pending' | 'halted' | 'paused' | 'cancelled' | 'completed' | 'expired';
          current_period_start?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          cancelled_at?: string | null;
          paused_at?: string | null;
          latest_payment_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          razorpay_subscription_id?: string;
          razorpay_plan_id?: string | null;
          razorpay_customer_id?: string | null;
          plan?: 'basic' | 'pro';
          billing_cycle?: 'monthly' | 'yearly';
          status?: 'created' | 'authenticated' | 'active' | 'pending' | 'halted' | 'paused' | 'cancelled' | 'completed' | 'expired';
          current_period_start?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          cancelled_at?: string | null;
          paused_at?: string | null;
          latest_payment_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      subscription_payments: {
        Row: {
          id: string;
          user_id: string;
          razorpay_payment_id: string;
          razorpay_order_id: string | null;
          razorpay_subscription_id: string | null;
          plan_id: string | null;
          amount_paise: number;
          currency: string;
          payment_status: 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';
          subscription_status: string | null;
          billing_interval: 'monthly' | 'yearly' | null;
          webhook_event_id: string | null;
          paid_at: string | null;
          refunded_at: string | null;
          error_description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          razorpay_payment_id: string;
          razorpay_order_id?: string | null;
          razorpay_subscription_id?: string | null;
          plan_id?: string | null;
          amount_paise: number;
          currency?: string;
          payment_status: 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';
          subscription_status?: string | null;
          billing_interval?: 'monthly' | 'yearly' | null;
          webhook_event_id?: string | null;
          paid_at?: string | null;
          refunded_at?: string | null;
          error_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          razorpay_payment_id?: string;
          razorpay_order_id?: string | null;
          razorpay_subscription_id?: string | null;
          plan_id?: string | null;
          amount_paise?: number;
          currency?: string;
          payment_status?: 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';
          subscription_status?: string | null;
          billing_interval?: 'monthly' | 'yearly' | null;
          webhook_event_id?: string | null;
          paid_at?: string | null;
          refunded_at?: string | null;
          error_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      email_log: {
        Row: {
          id: string;
          recipient_email: string;
          template: string;
          subject: string;
          idempotency_key: string;
          resend_message_id: string | null;
          status: 'sent' | 'failed' | 'mock';
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          recipient_email: string;
          template: string;
          subject: string;
          idempotency_key: string;
          resend_message_id?: string | null;
          status: 'sent' | 'failed' | 'mock';
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          recipient_email?: string;
          template?: string;
          subject?: string;
          idempotency_key?: string;
          resend_message_id?: string | null;
          status?: 'sent' | 'failed' | 'mock';
          error_message?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      whatsapp_verifications: {
        Row: {
          id: string;
          user_id: string;
          number_hash: string;
          number_encrypted: string;
          code_hash: string;
          expires_at: string;
          attempts: number;
          status: 'pending' | 'verified' | 'expired' | 'failed';
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          number_hash: string;
          number_encrypted: string;
          code_hash: string;
          expires_at: string;
          attempts?: number;
          status?: 'pending' | 'verified' | 'expired' | 'failed';
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          number_hash?: string;
          number_encrypted?: string;
          code_hash?: string;
          expires_at?: string;
          attempts?: number;
          status?: 'pending' | 'verified' | 'expired' | 'failed';
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "whatsapp_verifications_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      policy_versions: {
        Row: {
          id: string;
          type: 'privacy_notice' | 'terms';
          version: string;
          effective_date: string;
          language: string;
          title: string;
          content_hash: string;
          summary: Json;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          type: 'privacy_notice' | 'terms';
          version: string;
          effective_date?: string;
          language?: string;
          title: string;
          content_hash: string;
          summary?: Json;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          type?: 'privacy_notice' | 'terms';
          version?: string;
          effective_date?: string;
          language?: string;
          title?: string;
          content_hash?: string;
          summary?: Json;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      user_policy_acceptances: {
        Row: {
          id: string;
          user_id: string;
          policy_version_id: string;
          policy_type: 'privacy_notice' | 'terms';
          version: string;
          language: string;
          accepted_at: string;
          ip_hash: string | null;
          user_agent: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          policy_version_id: string;
          policy_type: 'privacy_notice' | 'terms';
          version: string;
          language?: string;
          accepted_at?: string;
          ip_hash?: string | null;
          user_agent?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          policy_version_id?: string;
          policy_type?: 'privacy_notice' | 'terms';
          version?: string;
          language?: string;
          accepted_at?: string;
          ip_hash?: string | null;
          user_agent?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "user_policy_acceptances_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_policy_acceptances_policy_version_id_fkey";
            columns: ["policy_version_id"];
            referencedRelation: "policy_versions";
            referencedColumns: ["id"];
          }
        ];
      };
      consent_records: {
        Row: {
          id: string;
          user_id: string;
          purpose: 'core_service' | 'marketing_emails' | 'whatsapp_notifications' | 'analytics' | 'ai_feature_processing';
          status: 'granted' | 'withdrawn';
          notice_version: string;
          timestamp: string;
          channel: 'web' | 'mobile_web' | 'api' | 'privacy_center' | 'signup' | 'onboarding';
          ip_hash: string | null;
          user_agent: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          purpose: 'core_service' | 'marketing_emails' | 'whatsapp_notifications' | 'analytics' | 'ai_feature_processing';
          status: 'granted' | 'withdrawn';
          notice_version: string;
          timestamp?: string;
          channel?: 'web' | 'mobile_web' | 'api' | 'privacy_center' | 'signup' | 'onboarding';
          ip_hash?: string | null;
          user_agent?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          purpose?: 'core_service' | 'marketing_emails' | 'whatsapp_notifications' | 'analytics' | 'ai_feature_processing';
          status?: 'granted' | 'withdrawn';
          notice_version?: string;
          timestamp?: string;
          channel?: 'web' | 'mobile_web' | 'api' | 'privacy_center' | 'signup' | 'onboarding';
          ip_hash?: string | null;
          user_agent?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "consent_records_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      privacy_requests: {
        Row: {
          id: string;
          user_id: string;
          request_type: 'access_export' | 'correction' | 'erasure' | 'grievance' | 'nomination';
          status: 'pending' | 'processing' | 'completed' | 'cancelled' | 'rejected';
          details: Json;
          target_completion_date: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          request_type: 'access_export' | 'correction' | 'erasure' | 'grievance' | 'nomination';
          status?: 'pending' | 'processing' | 'completed' | 'cancelled' | 'rejected';
          details?: Json;
          target_completion_date?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          request_type?: 'access_export' | 'correction' | 'erasure' | 'grievance' | 'nomination';
          status?: 'pending' | 'processing' | 'completed' | 'cancelled' | 'rejected';
          details?: Json;
          target_completion_date?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "privacy_requests_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      user_nominations: {
        Row: {
          id: string;
          user_id: string;
          nominee_name: string;
          nominee_email: string;
          relationship: string | null;
          notes: string | null;
          status: 'active' | 'revoked';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          nominee_name: string;
          nominee_email: string;
          relationship?: string | null;
          notes?: string | null;
          status?: 'active' | 'revoked';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          nominee_name?: string;
          nominee_email?: string;
          relationship?: string | null;
          notes?: string | null;
          status?: 'active' | 'revoked';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_nominations_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      account_deletion_requests: {
        Row: {
          id: string;
          user_id: string;
          status: 'scheduled' | 'cancelled' | 'executed';
          grace_period_days: number;
          scheduled_purge_at: string;
          cancellation_reason: string | null;
          created_at: string;
          cancelled_at: string | null;
          executed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: 'scheduled' | 'cancelled' | 'executed';
          grace_period_days?: number;
          scheduled_purge_at: string;
          cancellation_reason?: string | null;
          created_at?: string;
          cancelled_at?: string | null;
          executed_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: 'scheduled' | 'cancelled' | 'executed';
          grace_period_days?: number;
          scheduled_purge_at?: string;
          cancellation_reason?: string | null;
          created_at?: string;
          cancelled_at?: string | null;
          executed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "account_deletion_requests_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      statutory_tax_archives: {
        Row: {
          id: string;
          user_id: string;
          invoice_id: string;
          invoice_number: string;
          creator_legal_name: string;
          creator_pan_encrypted: string;
          creator_gstin_encrypted: string | null;
          brand_name: string;
          gross_amount_paise: number;
          tax_amount_paise: number;
          invoice_pdf_url: string;
          invoice_date: string;
          retention_until: string;
          legal_basis: string;
          archived_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          invoice_id: string;
          invoice_number: string;
          creator_legal_name: string;
          creator_pan_encrypted: string;
          creator_gstin_encrypted?: string | null;
          brand_name: string;
          gross_amount_paise: number;
          tax_amount_paise: number;
          invoice_pdf_url: string;
          invoice_date: string;
          retention_until: string;
          legal_basis?: string;
          archived_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          invoice_id?: string;
          invoice_number?: string;
          creator_legal_name?: string;
          creator_pan_encrypted?: string;
          creator_gstin_encrypted?: string | null;
          brand_name?: string;
          gross_amount_paise?: number;
          tax_amount_paise?: number;
          invoice_pdf_url?: string;
          invoice_date?: string;
          retention_until?: string;
          legal_basis?: string;
          archived_at?: string;
        };
        Relationships: [];
      };
      grievance_tickets: {
        Row: {
          id: string;
          ticket_number: string;
          user_id: string | null;
          complainant_name: string;
          complainant_email: string;
          subject: string;
          description: string;
          category: 'data_access' | 'data_correction' | 'unauthorized_processing' | 'erasure' | 'consent_issue' | 'general_privacy';
          status: 'open' | 'acknowledged' | 'under_investigation' | 'resolved' | 'closed' | 'escalated';
          target_resolution_date: string;
          acknowledgement_sent_at: string | null;
          resolution_notes: string | null;
          resolved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          ticket_number: string;
          user_id?: string | null;
          complainant_name: string;
          complainant_email: string;
          subject: string;
          description: string;
          category: 'data_access' | 'data_correction' | 'unauthorized_processing' | 'erasure' | 'consent_issue' | 'general_privacy';
          status?: 'open' | 'acknowledged' | 'under_investigation' | 'resolved' | 'closed' | 'escalated';
          target_resolution_date: string;
          acknowledgement_sent_at?: string | null;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          ticket_number?: string;
          user_id?: string | null;
          complainant_name?: string;
          complainant_email?: string;
          subject?: string;
          description?: string;
          category?: 'data_access' | 'data_correction' | 'unauthorized_processing' | 'erasure' | 'consent_issue' | 'general_privacy';
          status?: 'open' | 'acknowledged' | 'under_investigation' | 'resolved' | 'closed' | 'escalated';
          target_resolution_date?: string;
          acknowledgement_sent_at?: string | null;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "grievance_tickets_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      global_suppression_list: {
        Row: {
          id: string;
          identifier_hash: string;
          identifier_type: 'email' | 'phone';
          reason: 'user_opt_out' | 'third_party_request' | 'hard_bounce' | 'spam_complaint' | 'legal_demand';
          source: 'email_unsubscribe' | 'whatsapp_stop' | 'data_request_portal' | 'admin_suppression';
          suppressed_at: string;
          created_at: string;
          metadata: Json;
        };
        Insert: {
          id?: string;
          identifier_hash: string;
          identifier_type: 'email' | 'phone';
          reason: 'user_opt_out' | 'third_party_request' | 'hard_bounce' | 'spam_complaint' | 'legal_demand';
          source: 'email_unsubscribe' | 'whatsapp_stop' | 'data_request_portal' | 'admin_suppression';
          suppressed_at?: string;
          created_at?: string;
          metadata?: Json;
        };
        Update: {
          id?: string;
          identifier_hash?: string;
          identifier_type?: 'email' | 'phone';
          reason?: 'user_opt_out' | 'third_party_request' | 'hard_bounce' | 'spam_complaint' | 'legal_demand';
          source?: 'email_unsubscribe' | 'whatsapp_stop' | 'data_request_portal' | 'admin_suppression';
          suppressed_at?: string;
          created_at?: string;
          metadata?: Json;
        };
        Relationships: [];
      };
      external_data_requests: {
        Row: {
          id: string;
          request_number: string;
          request_type: 'stop_contact' | 'access' | 'correction' | 'erasure';
          identifier_type: 'email' | 'phone';
          identifier_hash: string;
          requester_masked: string;
          verification_token_hash: string | null;
          verification_expires_at: string | null;
          verified_at: string | null;
          status: 'pending_verification' | 'verified' | 'processing' | 'completed' | 'rejected';
          details: Json;
          admin_notes: string | null;
          ip_hash: string;
          created_at: string;
          updated_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          request_number: string;
          request_type: 'stop_contact' | 'access' | 'correction' | 'erasure';
          identifier_type: 'email' | 'phone';
          identifier_hash: string;
          requester_masked: string;
          verification_token_hash?: string | null;
          verification_expires_at?: string | null;
          verified_at?: string | null;
          status?: 'pending_verification' | 'verified' | 'processing' | 'completed' | 'rejected';
          details?: Json;
          admin_notes?: string | null;
          ip_hash: string;
          created_at?: string;
          updated_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          request_number?: string;
          request_type?: 'stop_contact' | 'access' | 'correction' | 'erasure';
          identifier_type?: 'email' | 'phone';
          identifier_hash?: string;
          requester_masked?: string;
          verification_token_hash?: string | null;
          verification_expires_at?: string | null;
          verified_at?: string | null;
          status?: 'pending_verification' | 'verified' | 'processing' | 'completed' | 'rejected';
          details?: Json;
          admin_notes?: string | null;
          ip_hash?: string;
          created_at?: string;
          updated_at?: string;
          completed_at?: string | null;
        };
        Relationships: [];
      };
      dpdp_breach_incidents: {
        Row: {
          id: string;
          incident_code: string;
          title: string;
          severity: 'SEV-1' | 'SEV-2' | 'SEV-3' | 'SEV-4';
          status: 'investigating' | 'contained' | 'resolved' | 'closed';
          detected_at: string;
          contained_at: string | null;
          affected_user_count: number;
          affected_data_categories: string[];
          root_cause: string | null;
          containment_actions: string | null;
          dpbi_notified_at: string | null;
          users_notified_at: string | null;
          decisions: string | null;
          draft_notification_template: string | null;
          is_drill: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          incident_code: string;
          title: string;
          severity: 'SEV-1' | 'SEV-2' | 'SEV-3' | 'SEV-4';
          status?: 'investigating' | 'contained' | 'resolved' | 'closed';
          detected_at: string;
          contained_at?: string | null;
          affected_user_count?: number;
          affected_data_categories?: string[];
          root_cause?: string | null;
          containment_actions?: string | null;
          dpbi_notified_at?: string | null;
          users_notified_at?: string | null;
          decisions?: string | null;
          draft_notification_template?: string | null;
          is_drill?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          incident_code?: string;
          title?: string;
          severity?: 'SEV-1' | 'SEV-2' | 'SEV-3' | 'SEV-4';
          status?: 'investigating' | 'contained' | 'resolved' | 'closed';
          detected_at?: string;
          contained_at?: string | null;
          affected_user_count?: number;
          affected_data_categories?: string[];
          root_cause?: string | null;
          containment_actions?: string | null;
          dpbi_notified_at?: string | null;
          users_notified_at?: string | null;
          decisions?: string | null;
          draft_notification_template?: string | null;
          is_drill?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      whatsapp_consent_attestations: {
        Row: {
          id: string;
          creator_id: string;
          contact_id: string;
          attestation_text: string;
          attested_at: string;
          source: string;
        };
        Insert: {
          id?: string;
          creator_id: string;
          contact_id: string;
          attestation_text: string;
          attested_at?: string;
          source?: string;
        };
        Update: {
          id?: string;
          creator_id?: string;
          contact_id?: string;
          attestation_text?: string;
          attested_at?: string;
          source?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_owner: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      anonymize_audit_log_user: {
        Args: {
          target_user_id: string;
        };
        Returns: void;
      };
      increment_link_page_views: {
        Args: {
          p_handle: string;
        };
        Returns: void;
      };
      anonymize_and_deactivate_creator_account: {
        Args: {
          target_user_id: string;
        };
        Returns: void;
      };
      increment_studio_usage: {
        Args: {
          p_user_id: string;
          p_feature: string;
          p_period_start: string;
          p_max_allowed: number;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
