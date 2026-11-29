'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  ShieldCheck,
  Send,
  RefreshCw,
  LogOut,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  Key,
  Lock,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  testSendAction,
  replaceCredentialsAction,
  syncTemplatesAction,
  disconnectConnectionAction,
  type WabaTemplateItem,
} from '@/app/(dashboard)/settings/integrations/whatsapp/actions';
import {
  getWhatsAppByoStrings,
  type WhatsAppByoLocale,
} from '@/lib/i18n/whatsapp-byo';
import { RECOMMENDED_TEMPLATES } from '@/lib/whatsapp/templates';
import type { WhatsAppConnectionPublicView } from '@/lib/whatsapp/types';

interface WabaConnectedCardProps {
  connection: WhatsAppConnectionPublicView;
  templates: WabaTemplateItem[];
}

export function WabaConnectedCard({ connection, templates: initialTemplates }: WabaConnectedCardProps) {
  const router = useRouter();
  const [locale, setLocale] = useState<WhatsAppByoLocale>('en');
  const t = getWhatsAppByoStrings(locale);

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showWebhookDetails, setShowWebhookDetails] = useState(false);
  const [templates, setTemplates] = useState<WabaTemplateItem[]>(initialTemplates);

  // Test Ping Modal State
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testPhone, setTestPhone] = useState(connection.displayPhoneNumber);
  const [selectedTemplate, setSelectedTemplate] = useState('paytrail_reminder_due_today_v1');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; msg: string } | null>(null);

  // Rotate Credentials Modal State
  const [rotateModalOpen, setRotateModalOpen] = useState(false);
  const [rotateToken, setRotateToken] = useState('');
  const [rotateSecret, setRotateSecret] = useState('');
  const [isRotating, setIsRotating] = useState(false);
  const [rotateError, setRotateError] = useState<string | null>(null);

  // Disconnect Confirmation Modal State
  const [disconnectModalOpen, setDisconnectModalOpen] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [disconnectError, setDisconnectError] = useState<string | null>(null);

  // Sync Templates State
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleTestSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTesting(true);
    setTestResult(null);

    try {
      const res = await testSendAction({
        recipientPhone: testPhone,
        templateName: selectedTemplate,
      });

      if (res.success) {
        setTestResult({
          success: true,
          msg: `Ping dispatched successfully! Meta message ID: ${res.messageId || 'wamid.ack'}`,
        });
      } else {
        setTestResult({
          success: false,
          msg: res.error || 'Failed sending test message.',
        });
      }
    } catch (err) {
      setTestResult({
        success: false,
        msg: err instanceof Error ? err.message : 'Network error during test dispatch.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleRotateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRotating(true);
    setRotateError(null);

    try {
      const res = await replaceCredentialsAction({
        accessToken: rotateToken,
        appSecret: rotateSecret || undefined,
      });

      if (!res.success) {
        setRotateError(res.error || 'Failed rotating credentials.');
        setIsRotating(false);
        return;
      }

      setRotateModalOpen(false);
      setRotateToken('');
      setRotateSecret('');
      router.refresh();
    } catch (err) {
      setRotateError(err instanceof Error ? err.message : 'Error rotating credentials');
    } finally {
      setIsRotating(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    setDisconnectError(null);

    try {
      const res = await disconnectConnectionAction();
      if (!res.success) {
        setDisconnectError(res.error || 'Failed to disconnect.');
        setIsDisconnecting(false);
        return;
      }

      setDisconnectModalOpen(false);
      router.refresh();
    } catch (err) {
      setDisconnectError(err instanceof Error ? err.message : 'Error disconnecting account');
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleSyncTemplates = async () => {
    setIsSyncing(true);
    setSyncNotice(null);

    try {
      const res = await syncTemplatesAction();
      if (res.success) {
        setTemplates(res.templates);
        setSyncNotice(`Synced ${res.templates.length} templates from Meta.`);
      } else {
        setSyncNotice(res.error || 'Failed to sync templates.');
      }
    } catch (err) {
      setSyncNotice(err instanceof Error ? err.message : 'Sync error');
    } finally {
      setIsSyncing(false);
    }
  };

  const getQualityBadge = (rating: string) => {
    switch (rating.toUpperCase()) {
      case 'GREEN':
        return (
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs font-semibold">
            🟢 High (Green)
          </Badge>
        );
      case 'YELLOW':
        return (
          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs font-semibold">
            🟡 Medium (Yellow)
          </Badge>
        );
      case 'RED':
        return (
          <Badge variant="outline" className="bg-rose-500/10 text-rose-600 border-rose-500/20 text-xs font-semibold">
            🔴 Low (Red)
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="bg-zinc-500/10 text-zinc-600 border-zinc-500/20 text-xs font-semibold">
            ⚪ Active ({rating})
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Connected Status Card */}
      <Card className="border border-border/80 bg-card shadow-soft overflow-hidden">
        <div className="h-1.5 bg-emerald-500" />

        <CardHeader className="p-6 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="size-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
                <ShieldCheck className="size-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xl font-bold tracking-tight text-foreground font-display">
                    {connection.verifiedName || t.dashboard.connectedTitle}
                  </CardTitle>
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px] font-semibold">
                    CONNECTED
                  </Badge>
                </div>
                <CardDescription className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                  <span className="font-mono">{connection.displayPhoneNumber}</span>
                  <span>•</span>
                  <span>WABA ID: <strong className="font-mono text-foreground">{connection.wabaId}</strong></span>
                </CardDescription>
              </div>
            </div>

            {/* Locale Selector */}
            <div className="flex items-center gap-1 bg-secondary/80 p-1 rounded-lg border border-border self-start sm:self-auto">
              {(['en', 'hi', 'hi-en'] as WhatsAppByoLocale[]).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocale(loc)}
                  className={`px-2 py-0.5 text-xs font-semibold rounded-md transition-all ${
                    locale === loc
                      ? 'bg-background text-foreground shadow-sm border border-border'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {loc === 'en' ? 'EN' : loc === 'hi' ? 'हिन्दी' : 'Hinglish'}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 pt-2 space-y-6">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl border border-border bg-secondary/20">
            <div>
              <div className="text-[11px] text-muted-foreground font-medium">{t.dashboard.activeNumberLabel}</div>
              <div className="text-xs font-mono font-bold text-foreground mt-0.5">{connection.displayPhoneNumber}</div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground font-medium">{t.dashboard.qualityLabel}</div>
              <div className="mt-0.5">{getQualityBadge(connection.qualityRating || 'GREEN')}</div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground font-medium">{t.dashboard.lastVerifiedLabel}</div>
              <div className="text-xs font-mono text-foreground mt-0.5">
                {new Date(connection.lastVerifiedAt).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground font-medium">{t.dashboard.lastWebhookLabel}</div>
              <div className="text-xs font-mono text-foreground mt-0.5">
                {connection.lastWebhookAt
                  ? new Date(connection.lastWebhookAt).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Awaiting events'}
              </div>
            </div>
          </div>

          {/* Collapsible Webhook Settings Drawer */}
          <div className="border border-border/70 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowWebhookDetails(!showWebhookDetails)}
              className="w-full flex items-center justify-between p-3.5 bg-secondary/30 hover:bg-secondary/50 text-xs font-semibold text-foreground transition-colors"
            >
              <div className="flex items-center gap-2">
                <Key className="size-4 text-emerald-500" />
                <span>Meta Webhook Configuration Details</span>
              </div>
              {showWebhookDetails ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>

            {showWebhookDetails && (
              <div className="p-4 space-y-3 bg-secondary/10 border-t border-border/70 text-xs">
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Webhook Callback URL</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={connection.webhookCallbackUrl || `https://paytrail.online/api/webhooks/whatsapp/${connection.id}`}
                      className="font-mono text-xs bg-background select-all"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        copyToClipboard(
                          connection.webhookCallbackUrl || `https://paytrail.online/api/webhooks/whatsapp/${connection.id}`,
                          'dashWebhookUrl'
                        )
                      }
                      className="h-8 gap-1 text-xs shrink-0"
                    >
                      {copiedField === 'dashWebhookUrl' ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
                    </Button>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Verify Token</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={connection.webhookVerifyToken || 'paytrail_webhook_verify_secured'}
                      className="font-mono text-xs bg-background select-all"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        copyToClipboard(connection.webhookVerifyToken || 'paytrail_webhook_verify_secured', 'dashVerifyToken')
                      }
                      className="h-8 gap-1 text-xs shrink-0"
                    >
                      {copiedField === 'dashVerifyToken' ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Action Buttons */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-foreground">{t.dashboard.quickActions}</div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTestModalOpen(true)}
                className="gap-1.5 text-xs font-semibold h-8"
              >
                <Send className="size-3.5 text-emerald-500" />
                <span>{t.dashboard.testSendBtn}</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setRotateModalOpen(true)}
                className="gap-1.5 text-xs font-semibold h-8"
              >
                <Lock className="size-3.5 text-sky-500" />
                <span>{t.dashboard.rotateTokenBtn}</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                disabled={isSyncing}
                onClick={handleSyncTemplates}
                className="gap-1.5 text-xs font-semibold h-8"
              >
                {isSyncing ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5 text-amber-500" />}
                <span>{t.dashboard.syncTemplatesBtn}</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setDisconnectModalOpen(true)}
                className="gap-1.5 text-xs font-semibold h-8 text-rose-600 hover:text-rose-700 hover:bg-rose-500/10 border-rose-500/30"
              >
                <LogOut className="size-3.5" />
                <span>{t.dashboard.disconnectBtn}</span>
              </Button>
            </div>

            {syncNotice && (
              <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium pt-1">
                ✓ {syncNotice}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ========================================================================= */}
      {/* TEST SEND MODAL */}
      {/* ========================================================================= */}
      <Dialog open={testModalOpen} onOpenChange={setTestModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleTestSend}>
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Send className="size-4 text-emerald-500" />
                <span>{t.steps.testSend.title}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {t.steps.testSend.description}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-xs">
              {testResult && (
                <Alert
                  className={
                    testResult.success
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }
                >
                  <AlertDescription>{testResult.msg}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="pingPhone" className="text-xs font-semibold">
                  {t.steps.testSend.recipientLabel}
                </Label>
                <Input
                  id="pingPhone"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="+919876543210"
                  required
                  className="font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="templatePick" className="text-xs font-semibold">
                  {t.steps.testSend.selectTemplateLabel}
                </Label>
                <select
                  id="templatePick"
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  {Object.entries(RECOMMENDED_TEMPLATES).map(([key, tmpl]) => (
                    <option key={key} value={tmpl.templateName}>
                      {tmpl.templateName} ({tmpl.description})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTestModalOpen(false)}
                className="text-xs font-semibold"
              >
                Close
              </Button>
              <Button
                type="submit"
                disabled={isTesting || !testPhone}
                size="sm"
                className="gap-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isTesting ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                <span>{isTesting ? t.steps.testSend.sendingBtn : t.steps.testSend.sendBtn}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* ROTATE CREDENTIALS MODAL */}
      {/* ========================================================================= */}
      <Dialog open={rotateModalOpen} onOpenChange={setRotateModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleRotateCredentials}>
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Lock className="size-4 text-sky-500" />
                <span>{t.dashboard.rotateTitle}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Rotate your System User permanent access token or update your Meta App Secret.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-xs">
              {rotateError && (
                <Alert className="border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300">
                  <AlertCircle className="size-4 text-rose-600" />
                  <AlertDescription>{rotateError}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="newToken" className="text-xs font-semibold">
                  {t.dashboard.rotateTokenLabel} <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="newToken"
                  type="password"
                  value={rotateToken}
                  onChange={(e) => setRotateToken(e.target.value)}
                  placeholder="EAAB... (paste new permanent access token)"
                  required
                  className="font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="newSecret" className="text-xs font-semibold">
                  {t.dashboard.rotateSecretLabel}
                </Label>
                <Input
                  id="newSecret"
                  type="password"
                  value={rotateSecret}
                  onChange={(e) => setRotateSecret(e.target.value)}
                  placeholder="••••••••••••••••••••••••••••••••"
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRotateModalOpen(false)}
                className="text-xs font-semibold"
              >
                {t.dashboard.rotateCancelBtn}
              </Button>
              <Button
                type="submit"
                disabled={isRotating || !rotateToken}
                size="sm"
                className="gap-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isRotating ? <Loader2 className="size-3.5 animate-spin" /> : <Lock className="size-3.5" />}
                <span>{isRotating ? t.dashboard.rotating : t.dashboard.rotateSaveBtn}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* DISCONNECT CONFIRMATION MODAL */}
      {/* ========================================================================= */}
      <Dialog open={disconnectModalOpen} onOpenChange={setDisconnectModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-600 flex items-center gap-2">
              <AlertCircle className="size-4" />
              <span>{t.dashboard.disconnectTitle}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed pt-1">
              {t.dashboard.disconnectWarning}
            </DialogDescription>
          </DialogHeader>

          {disconnectError && (
            <Alert className="border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs">
              <AlertDescription>{disconnectError}</AlertDescription>
            </Alert>
          )}

          <div className="p-3 rounded-lg border border-border bg-secondary/30 space-y-1 text-xs">
            <div className="font-semibold text-foreground">Safe Fallback Architecture:</div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              1. All access tokens and secrets are deleted permanently from the database.
              <br />
              2. Scheduled milestone reminders will immediately switch to email delivery.
              <br />
              3. No deals, milestones, or payments are affected.
            </p>
          </div>

          <DialogFooter className="flex justify-between sm:justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDisconnectModalOpen(false)}
              className="text-xs font-semibold"
            >
              {t.dashboard.disconnectCancelBtn}
            </Button>
            <Button
              type="button"
              disabled={isDisconnecting}
              onClick={handleDisconnect}
              size="sm"
              className="gap-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isDisconnecting ? <Loader2 className="size-3.5 animate-spin" /> : <LogOut className="size-3.5" />}
              <span>{isDisconnecting ? t.dashboard.disconnecting : t.dashboard.disconnectConfirmBtn}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
