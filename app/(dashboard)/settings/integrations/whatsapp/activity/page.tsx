import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { WabaActivityTable, type WhatsAppReminderLogRow } from '@/components/settings/whatsapp/waba-activity-table';
import { ChevronRight, Settings, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const metadata = {
  title: 'WhatsApp Message Activity | PayTrail',
  description: 'View delivery statuses and history for automated WhatsApp payment reminders.',
};

export default async function WhatsAppActivityPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Fetch reminder logs for the creator
  const { data: rawLogs } = await supabase
    .from('whatsapp_reminder_logs')
    .select(`
      id,
      brand_name,
      recipient_phone,
      template_name,
      status,
      error_message,
      retry_count,
      scheduled_for,
      sent_at,
      delivered_at,
      read_at,
      created_at
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100);

  const logs: WhatsAppReminderLogRow[] = (rawLogs || []).map((l) => ({
    id: l.id,
    brand_name: l.brand_name,
    recipient_phone: l.recipient_phone,
    template_name: l.template_name,
    status: l.status,
    error_message: l.error_message,
    retry_count: l.retry_count,
    scheduled_for: l.scheduled_for,
    sent_at: l.sent_at,
    delivered_at: l.delivered_at,
    read_at: l.read_at,
    created_at: l.created_at,
  }));

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link href="/settings" className="hover:text-foreground transition-colors flex items-center gap-1">
            <Settings className="size-3.5" />
            <span>Settings</span>
          </Link>
          <ChevronRight className="size-3" />
          <Link href="/settings/integrations/whatsapp" className="hover:text-foreground transition-colors">
            WhatsApp Business
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-foreground font-semibold">Message Activity</span>
        </div>

        <Link href="/settings/integrations/whatsapp">
          <Button variant="ghost" size="sm" className="text-xs font-semibold gap-1.5">
            <ArrowLeft className="size-3.5" />
            <span>Back to WhatsApp Dashboard</span>
          </Button>
        </Link>
      </div>

      <WabaActivityTable logs={logs} />
    </div>
  );
}
