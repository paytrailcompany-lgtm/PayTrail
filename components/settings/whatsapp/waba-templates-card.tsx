'use client';

import * as React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, MessageSquare, Clock, AlertTriangle } from 'lucide-react';
import { type WabaTemplateItem } from '@/app/(dashboard)/settings/integrations/whatsapp/actions';

interface WabaTemplatesCardProps {
  templates: WabaTemplateItem[];
}

export function WabaTemplatesCard({ templates }: WabaTemplatesCardProps) {
  const getTemplateMeta = (name: string) => {
    switch (name) {
      case 'upcoming_payment':
        return {
          title: 'Upcoming Payment',
          timing: '3 days before due date',
          badgeVariant: 'secondary',
        };
      case 'payment_due_today':
        return {
          title: 'Payment Due Today',
          timing: 'On milestone due date',
          badgeVariant: 'default',
        };
      case 'overdue_payment':
        return {
          title: 'Overdue Payment Escalation',
          timing: '3, 7, 14 days overdue',
          badgeVariant: 'outline',
        };
      default:
        return {
          title: name,
          timing: 'Configured trigger',
          badgeVariant: 'secondary',
        };
    }
  };

  return (
    <Card className="border border-border/80 bg-card shadow-soft">
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <MessageSquare className="size-4 text-emerald-500" />
              Meta Approved Utility Templates
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Official WhatsApp pre-approved message templates dispatched outside the 24h customer service window.
            </CardDescription>
          </div>
          <Badge className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 text-[10px] uppercase font-bold self-start sm:self-auto gap-1">
            <CheckCircle2 className="size-3" />
            Category: UTILITY
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {templates.map((tmpl) => {
            const meta = getTemplateMeta(tmpl.templateName);
            return (
              <div
                key={tmpl.id}
                className="p-4 rounded-xl border border-border bg-secondary/30 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">{meta.title}</span>
                    <Badge
                      className={
                        tmpl.status === 'APPROVED'
                          ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30 text-[10px]'
                          : 'bg-amber-500/15 text-amber-500 border-amber-500/30 text-[10px]'
                      }
                    >
                      {tmpl.status}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Clock className="size-3 text-muted-foreground" />
                    <span>{meta.timing}</span>
                  </div>

                  <div className="p-3 rounded-lg bg-card border border-border/80 font-mono text-[11px] text-muted-foreground whitespace-pre-wrap leading-relaxed select-text">
                    {tmpl.bodyText}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border/60 text-[10px] text-muted-foreground font-mono">
                  <span>Name: {tmpl.templateName}</span>
                  <span>Lang: {tmpl.language}</span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
