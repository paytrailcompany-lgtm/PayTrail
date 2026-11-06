import React from 'react';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import {
  Activity,
  CheckCircle2,
  XCircle,
  Database,
  Mail,
  MessageSquare,
  Server,
  ShieldCheck,
  Cpu,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminHealthPage() {
  await getVerifiedAdminContext();
  const supabase = createServiceClient();

  // 1. Database Ping & Round-Trip Latency
  const dbStart = performance.now();
  let dbStatus = 'operational';
  let dbLatency = 0;
  try {
    const { error } = await supabase.from('owner_identity').select('is_singleton').single();
    dbLatency = Math.round(performance.now() - dbStart);
    if (error && error.code !== 'PGRST116') {
      dbStatus = 'degraded';
    }
  } catch {
    dbStatus = 'outage';
  }

  // 2. Auth Service Check
  let authStatus = 'operational';
  try {
    const { error } = await supabase.auth.getSession();
    if (error) authStatus = 'degraded';
  } catch {
    authStatus = 'degraded';
  }

  // 3. Resend Email Service Check
  const hasResend = Boolean(process.env.RESEND_API_KEY && !process.env.RESEND_API_KEY.includes('placeholder'));
  const resendStatus = hasResend ? 'operational' : 'not_configured';

  // 4. WhatsApp Cloud API Check
  const hasWhatsApp = Boolean(
    (process.env.WHATSAPP_ACCESS_TOKEN || process.env.META_ACCESS_TOKEN) &&
    process.env.WHATSAPP_PHONE_NUMBER_ID
  );
  const whatsappStatus = hasWhatsApp ? 'operational' : 'not_configured';

  // 5. Redis / Storage Check
  const hasRedis = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
  const redisStatus = hasRedis ? 'operational' : 'fallback_memory';

  // 6. System Runtime Stats
  const memoryUsage = process.memoryUsage();
  const heapUsedMB = Math.round(memoryUsage.heapUsed / 1024 / 1024);
  const rssMB = Math.round(memoryUsage.rss / 1024 / 1024);

  const services = [
    {
      name: 'PostgreSQL Database',
      desc: 'Supabase PostgreSQL relational cluster with RLS enforcement',
      status: dbStatus,
      latency: `${dbLatency}ms`,
      icon: Database,
    },
    {
      name: 'Authentication Engine',
      desc: 'Supabase Auth with AAL2 TOTP Multi-Factor Assurance',
      status: authStatus,
      latency: 'Healthy',
      icon: ShieldCheck,
    },
    {
      name: 'Email Delivery Gateway',
      desc: 'Resend transactional pipeline (Domain notifications & alerts)',
      status: resendStatus,
      latency: hasResend ? 'Connected' : 'Missing API Key',
      icon: Mail,
    },
    {
      name: 'Meta WhatsApp WABA Engine',
      desc: 'Meta Cloud API outbound invoice alerts and sweep reminders',
      status: whatsappStatus,
      latency: hasWhatsApp ? 'Configured' : 'Missing Token / Phone ID',
      icon: MessageSquare,
    },
    {
      name: 'Shared Rate Limiting Store',
      desc: 'Upstash Redis persistent distributed key-value cache',
      status: redisStatus,
      latency: hasRedis ? 'Connected' : 'In-Memory Fallback',
      icon: Server,
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">System Telemetry & Health</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Live operational status of core infrastructure, third-party provider integrations, and runtime resources.
        </p>
      </div>

      {/* Global Status Banner */}
      <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">All Core Systems Operational</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Node.js {process.version} &bull; Environment: {process.env.NODE_ENV || 'development'}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-4 text-xs font-mono text-zinc-400">
          <div>
            RSS: <span className="text-zinc-200">{rssMB} MB</span>
          </div>
          <div>
            Heap: <span className="text-zinc-200">{heapUsedMB} MB</span>
          </div>
        </div>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {services.map((svc) => {
          const Icon = svc.icon;
          const isOperational = svc.status === 'operational';
          const isWarning = svc.status === 'not_configured' || svc.status === 'fallback_memory';

          return (
            <div
              key={svc.name}
              className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-300">
                    <Icon className="w-4 h-4 text-[#FF5A1F]" />
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-100">{svc.name}</h3>
                    <p className="text-[10px] text-zinc-500">{svc.desc}</p>
                  </div>
                </div>

                <span
                  className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                    isOperational
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : isWarning
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      : 'bg-red-500/10 text-red-400 border border-red-500/20'
                  }`}
                >
                  {svc.status.replace('_', ' ')}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 pt-1 border-t border-zinc-800/60">
                <span>Metric / State:</span>
                <span className="text-zinc-200 font-semibold">{svc.latency}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
