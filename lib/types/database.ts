export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ProfilePlan = 'free' | 'basic' | 'intermediate' | 'pro';
export type ThemePreference = 'system' | 'light' | 'dark';
export type ContactRole = 'marketing' | 'finance' | 'agency' | 'manager';
export type DealStatus = 'draft' | 'sent' | 'pending' | 'partially_paid' | 'overdue' | 'paid' | 'disputed';
export type MilestoneLabel = 'advance' | 'on_posting' | 'on_completion' | 'custom';
export type MilestoneStatus = 'pending' | 'partially_paid' | 'overdue' | 'paid' | 'disputed';
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
export type PaymentMethod = 'upi' | 'bank_transfer' | 'neft' | 'rtgs' | 'imps' | 'cheque' | 'other';
export type ReminderStatus = 'scheduled' | 'sent' | 'failed' | 'cancelled';

export interface BankDetails {
  account_number: string;
  ifsc_code: string;
  bank_name: string;
  beneficiary_name: string;
}

export interface ReminderStep {
  offset_days: number;
  channel: 'email';
  template_id: string;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit_price_paise: number;
  amount_paise: number;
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
          timezone: string;
          onboarding_completed: boolean;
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
          timezone?: string;
          onboarding_completed?: boolean;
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
          timezone?: string;
          onboarding_completed?: boolean;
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
          published: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          title: string;
          topic: string;
          summary: string;
          body: string;
          read_time_mins?: number;
          tier_required?: 'free' | 'basic' | 'pro';
          sort_order?: number;
          published?: boolean;
          created_at?: string;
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
          published?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      studio_hooks: {
        Row: {
          id: string;
          text: string;
          is_template: boolean;
          niche: string;
          platform: string;
          goal: string;
          style: string;
          tier_required: 'free' | 'basic' | 'pro';
          created_at: string;
        };
        Insert: {
          id?: string;
          text: string;
          is_template?: boolean;
          niche: string;
          platform: string;
          goal: string;
          style: string;
          tier_required?: 'free' | 'basic' | 'pro';
          created_at?: string;
        };
        Update: {
          id?: string;
          text?: string;
          is_template?: boolean;
          niche?: string;
          platform?: string;
          goal?: string;
          style?: string;
          tier_required?: 'free' | 'basic' | 'pro';
          created_at?: string;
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
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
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
