'use client';

import * as React from 'react';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  Sparkles,
  RefreshCw,
  Send,
  Key,
  HelpCircle,
  Lock,
  Info,
  CheckCheck,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { TurnstileWidget } from '@/components/get-paid/turnstile-widget';
import {
  checkTokenAction,
  saveConnectionAction,
  createRecommendedTemplatesAction,
  syncTemplatesAction,
  testSendAction,
} from '@/app/(dashboard)/settings/integrations/whatsapp/actions';
import {
  getWhatsAppByoStrings,
  type WhatsAppByoLocale,
} from '@/lib/i18n/whatsapp-byo';
import { RECOMMENDED_TEMPLATES } from '@/lib/whatsapp/templates';
import type { TokenInspectionResult, WhatsAppConnectionPublicView } from '@/lib/whatsapp/types';

interface WabaWizardProps {
  userPlan: string;
  canAccess: boolean;
  initialConnection?: WhatsAppConnectionPublicView | null;
}

export function WabaWizard({ userPlan, canAccess, initialConnection }: WabaWizardProps) {
  const router = useRouter();
  const [locale, setLocale] = useState<WhatsAppByoLocale>('en');
  const t = getWhatsAppByoStrings(locale);

  // Wizard Step (1 to 6)
  const [currentStep, setCurrentStep] = useState<number>(initialConnection ? 4 : 1);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Step 3 Form State
  const [formData, setFormData] = useState({
    phoneNumberId: initialConnection?.phoneNumberId || '',
    wabaId: initialConnection?.wabaId || '',
    appId: initialConnection?.appId || '',
    appSecret: '',
    accessToken: '',
  });

  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [tokenInspection, setTokenInspection] = useState<TokenInspectionResult | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [createdConnection, setCreatedConnection] = useState<WhatsAppConnectionPublicView | null>(
    initialConnection || null
  );

  // Step 5 Template State
  const [isCreatingTemplates, setIsCreatingTemplates] = useState(false);
  const [templateCreationResult, setTemplateCreationResult] = useState<string | null>(null);
  const [isSyncingTemplates, setIsSyncingTemplates] = useState(false);

  // Step 6 Test Send State
  const [testPhone, setTestPhone] = useState(initialConnection?.displayPhoneNumber || '');
  const [selectedTemplate, setSelectedTemplate] = useState('paytrail_reminder_due_today_v1');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; msg: string } | null>(null);

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Handler: Inspect Token via checkTokenAction
  const handleInspectToken = async () => {
    if (!formData.accessToken) return;
    setIsInspecting(true);
    setSaveError(null);

    try {
      const res = await checkTokenAction({
        accessToken: formData.accessToken,
        appId: formData.appId || '1234567890',
        appSecret: formData.appSecret || '0123456789abcdef',
      });
      setTokenInspection(res);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Error inspecting token');
    } finally {
      setIsInspecting(false);
    }
  };

  // Handler: Save Connection via saveConnectionAction
  const handleSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);

    try {
      const res = await saveConnectionAction({
        phoneNumberId: formData.phoneNumberId,
        wabaId: formData.wabaId,
        appId: formData.appId || undefined,
        appSecret: formData.appSecret || undefined,
        accessToken: formData.accessToken,
        consentNoticeVersion: '2026.1',
        turnstileToken: turnstileToken || undefined,
      });

      if (!res.success || !res.connection) {
        setSaveError(res.error || 'Failed to save connection.');
        setIsSaving(false);
        return;
      }

      setCreatedConnection(res.connection);
      setCurrentStep(4); // Advance to Webhook configuration
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Error connecting WhatsApp');
    } finally {
      setIsSaving(false);
    }
  };

  // Handler: 1-Click Create Templates
  const handleCreateTemplates = async () => {
    setIsCreatingTemplates(true);
    setTemplateCreationResult(null);

    try {
      const res = await createRecommendedTemplatesAction();
      if (res.success) {
        setTemplateCreationResult(`Successfully created ${res.createdCount} templates in your WABA.`);
      } else {
        setTemplateCreationResult(
          res.results.find((r) => !r.success)?.error || 'Failed to submit templates.'
        );
      }
    } catch (err) {
      setTemplateCreationResult(err instanceof Error ? err.message : 'Error submitting templates');
    } finally {
      setIsCreatingTemplates(false);
    }
  };

  // Handler: Sync Template Statuses
  const handleSyncTemplates = async () => {
    setIsSyncingTemplates(true);
    try {
      const res = await syncTemplatesAction();
      if (res.success) {
        setTemplateCreationResult(`Refreshed ${res.templates.length} templates from Meta.`);
      } else {
        setTemplateCreationResult(res.error || 'Sync failed.');
      }
    } catch (err) {
      setTemplateCreationResult(err instanceof Error ? err.message : 'Sync error');
    } finally {
      setIsSyncingTemplates(false);
    }
  };

  // Handler: Send Live Test Message
  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSendingTest(true);
    setTestResult(null);

    try {
      const res = await testSendAction({
        recipientPhone: testPhone,
        templateName: selectedTemplate,
      });

      if (res.success) {
        setTestResult({
          success: true,
          msg: `${t.steps.testSend.successNotice} (ID: ${res.messageId || 'wamid.ack'})`,
        });
      } else {
        setTestResult({
          success: false,
          msg: res.error || 'Dispatch failed via Meta.',
        });
      }
    } catch (err) {
      setTestResult({
        success: false,
        msg: err instanceof Error ? err.message : 'Error sending test message',
      });
    } finally {
      setIsSendingTest(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Language Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-card shadow-soft">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-foreground font-display">
                {t.title}
              </h2>
              <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20 font-semibold">
                {t.badgeByo}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">{t.subtitle}</p>
          </div>
        </div>

        {/* Locale Selector Toggle */}
        <div className="flex items-center gap-1 bg-secondary/80 p-1 rounded-lg border border-border self-start sm:self-auto">
          {(['en', 'hi', 'hi-en'] as WhatsAppByoLocale[]).map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setLocale(loc)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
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

      {/* Plan Entitlement Warning (if Free plan) */}
      {!canAccess && (
        <Alert className="border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300">
          <AlertCircle className="size-4 text-amber-600 dark:text-amber-400" />
          <AlertDescription className="text-xs flex items-center justify-between gap-4">
            <span>{t.proRequired}</span>
            <Link href="/settings/billing">
              <Button size="sm" className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white font-semibold">
                {t.upgradePrompt}
              </Button>
            </Link>
          </AlertDescription>
        </Alert>
      )}

      {/* Direct Meta Billing & Fallback Notice Card */}
      <Card className="border border-border/80 bg-secondary/20 shadow-none">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start">
          <div className="size-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500 shrink-0 mt-0.5">
            <Info className="size-4" />
          </div>
          <div className="space-y-1 text-xs">
            <div className="font-semibold text-foreground flex items-center gap-2">
              <span>{t.billingNoticeTitle}</span>
              <span className="text-[10px] font-mono text-muted-foreground">({t.badgeOfficial})</span>
            </div>
            <p className="text-muted-foreground leading-relaxed">{t.billingNoticeBody}</p>
            <p className="text-muted-foreground/90 font-medium pt-1 text-[11px]">{t.emailFallbackNote}</p>
          </div>
        </CardContent>
      </Card>

      {/* Step Navigation Pill Indicator */}
      <div className="flex items-center justify-between overflow-x-auto pb-2 gap-2 border-b border-border/60">
        {[
          { num: 1, label: '1. Prerequisites' },
          { num: 2, label: '2. Credentials' },
          { num: 3, label: '3. Details & Test' },
          { num: 4, label: '4. Webhook' },
          { num: 5, label: '5. Templates' },
          { num: 6, label: '6. Test Send' },
        ].map((step) => {
          const isDone = currentStep > step.num;
          const isCurrent = currentStep === step.num;

          return (
            <button
              key={step.num}
              type="button"
              onClick={() => {
                // Only allow navigating backwards or to step 4+ if connected
                if (step.num <= currentStep || (createdConnection && step.num >= 4)) {
                  setCurrentStep(step.num);
                }
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                isCurrent
                  ? 'bg-foreground text-background shadow-sm'
                  : isDone
                  ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 hover:bg-emerald-500/20'
                  : 'text-muted-foreground hover:text-foreground opacity-60 cursor-not-allowed'
              }`}
            >
              {isDone ? <Check className="size-3 text-emerald-600" /> : <span>{step.num}.</span>}
              <span>{step.label.slice(3)}</span>
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* STEP 1: PREREQUISITES CHECKLIST */}
      {/* ========================================================================= */}
      {currentStep === 1 && (
        <Card className="border border-border/80 bg-card shadow-soft">
          <CardHeader className="p-6 pb-4">
            <CardTitle className="text-lg font-bold text-foreground">
              {t.steps.prerequisites.title}
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              {t.steps.prerequisites.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 pt-0 space-y-4">
            <div className="space-y-3">
              {[
                t.steps.prerequisites.item1,
                t.steps.prerequisites.item2,
                t.steps.prerequisites.item3,
                t.steps.prerequisites.item4,
              ].map((item, idx) => (
                <div key={idx} className="flex items-start gap-3 p-3 rounded-lg border border-border/60 bg-secondary/30">
                  <CheckCircle2 className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="text-xs text-foreground leading-relaxed font-medium">{item}</span>
                </div>
              ))}
            </div>
          </CardContent>
          <CardFooter className="p-6 pt-0 flex justify-end">
            <Button
              onClick={() => setCurrentStep(2)}
              disabled={!canAccess}
              className="gap-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <span>{t.steps.prerequisites.continueBtn}</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* STEP 2: GET YOUR CREDENTIALS (VISUAL GUIDE) */}
      {/* ========================================================================= */}
      {currentStep === 2 && (
        <Card className="border border-border/80 bg-card shadow-soft">
          <CardHeader className="p-6 pb-4">
            <CardTitle className="text-lg font-bold text-foreground">
              {t.steps.credentialsGuide.title}
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              {t.steps.credentialsGuide.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 pt-0 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-border/70 bg-secondary/20 space-y-2">
                <div className="flex items-center gap-2 text-foreground font-semibold text-xs">
                  <Key className="size-4 text-emerald-500" />
                  <span>1. Phone Number ID & WABA ID</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t.steps.credentialsGuide.phoneIdTip}
                </p>
                <p className="text-[11px] text-muted-foreground/80">
                  {t.steps.credentialsGuide.wabaIdTip}
                </p>
                <a
                  href="https://developers.facebook.com/apps"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:underline font-semibold pt-1"
                >
                  <span>Open Meta Developers Portal</span>
                  <ExternalLink className="size-3" />
                </a>
              </div>

              <div className="p-4 rounded-xl border border-border/70 bg-secondary/20 space-y-2">
                <div className="flex items-center gap-2 text-foreground font-semibold text-xs">
                  <Lock className="size-4 text-emerald-500" />
                  <span>2. System User Permanent Token</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t.steps.credentialsGuide.tokenTip}
                </p>
                <div className="p-2 rounded bg-background border border-border text-[11px] font-mono text-foreground space-y-0.5">
                  <div className="text-emerald-600 font-semibold">• whatsapp_business_messaging</div>
                  <div className="text-emerald-600 font-semibold">• whatsapp_business_management</div>
                </div>
              </div>
            </div>
          </CardContent>
          <CardFooter className="p-6 pt-0 flex justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentStep(1)}
              className="gap-1.5 text-xs font-semibold"
            >
              <ArrowLeft className="size-3.5" />
              <span>{t.steps.credentialsGuide.backBtn}</span>
            </Button>
            <Button
              size="sm"
              onClick={() => setCurrentStep(3)}
              className="gap-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <span>{t.steps.credentialsGuide.continueBtn}</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* STEP 3: ENTER DETAILS & VERIFY TOKEN */}
      {/* ========================================================================= */}
      {currentStep === 3 && (
        <Card className="border border-border/80 bg-card shadow-soft">
          <form onSubmit={handleSaveConnection}>
            <CardHeader className="p-6 pb-4">
              <CardTitle className="text-lg font-bold text-foreground">
                {t.steps.formAndTest.title}
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                {t.steps.formAndTest.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 pt-0 space-y-4">
              {saveError && (
                <Alert className="border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300">
                  <AlertCircle className="size-4 text-rose-600" />
                  <AlertDescription className="text-xs">{saveError}</AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="phoneId" className="text-xs font-semibold">
                    {t.steps.formAndTest.phoneIdLabel} <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="phoneId"
                    value={formData.phoneNumberId}
                    onChange={(e) => setFormData({ ...formData, phoneNumberId: e.target.value })}
                    placeholder={t.steps.formAndTest.phoneIdPlaceholder}
                    required
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wabaId" className="text-xs font-semibold">
                    {t.steps.formAndTest.wabaIdLabel} <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="wabaId"
                    value={formData.wabaId}
                    onChange={(e) => setFormData({ ...formData, wabaId: e.target.value })}
                    placeholder={t.steps.formAndTest.wabaIdPlaceholder}
                    required
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="appId" className="text-xs font-semibold">
                    {t.steps.formAndTest.appIdLabel}
                  </Label>
                  <Input
                    id="appId"
                    value={formData.appId}
                    onChange={(e) => setFormData({ ...formData, appId: e.target.value })}
                    placeholder={t.steps.formAndTest.appIdPlaceholder}
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="appSecret" className="text-xs font-semibold">
                    {t.steps.formAndTest.appSecretLabel}
                  </Label>
                  <Input
                    id="appSecret"
                    type="password"
                    value={formData.appSecret}
                    onChange={(e) => setFormData({ ...formData, appSecret: e.target.value })}
                    placeholder={t.steps.formAndTest.appSecretPlaceholder}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="token" className="text-xs font-semibold">
                    {t.steps.formAndTest.tokenLabel} <span className="text-rose-500">*</span>
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isInspecting || !formData.accessToken}
                    onClick={handleInspectToken}
                    className="h-6 text-[11px] gap-1 px-2 font-semibold"
                  >
                    {isInspecting ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <ShieldCheck className="size-3 text-emerald-500" />
                    )}
                    <span>{isInspecting ? t.steps.formAndTest.testingToken : t.steps.formAndTest.testTokenBtn}</span>
                  </Button>
                </div>
                <Input
                  id="token"
                  type="password"
                  value={formData.accessToken}
                  onChange={(e) => setFormData({ ...formData, accessToken: e.target.value })}
                  placeholder={t.steps.formAndTest.tokenPlaceholder}
                  required
                  className="font-mono text-xs"
                />
              </div>

              {/* Token Inspection Results Card */}
              {tokenInspection && (
                <div className="p-3.5 rounded-lg border border-border bg-secondary/30 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground flex items-center gap-1.5">
                      {tokenInspection.isValid ? (
                        <CheckCircle2 className="size-4 text-emerald-500" />
                      ) : (
                        <AlertCircle className="size-4 text-rose-500" />
                      )}
                      <span>
                        {tokenInspection.isValid
                          ? t.steps.formAndTest.tokenValidTitle
                          : t.steps.formAndTest.tokenInvalidTitle}
                      </span>
                    </span>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {tokenInspection.type || 'SYSTEM_USER'}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-mono ${
                        tokenInspection.hasRequiredMessagingScope
                          ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                          : 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                      }`}
                    >
                      whatsapp_business_messaging
                    </Badge>
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-mono ${
                        tokenInspection.hasRequiredManagementScope
                          ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                          : 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                      }`}
                    >
                      whatsapp_business_management
                    </Badge>
                  </div>

                  {tokenInspection.warning && (
                    <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium pt-1">
                      ⚠️ {tokenInspection.warning}
                    </div>
                  )}
                </div>
              )}

              {/* Cloudflare Turnstile Challenge */}
              <div className="pt-2">
                <TurnstileWidget onVerify={(token) => setTurnstileToken(token)} />
              </div>
            </CardContent>

            <CardFooter className="p-6 pt-0 flex justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCurrentStep(2)}
                className="gap-1.5 text-xs font-semibold"
              >
                <ArrowLeft className="size-3.5" />
                <span>{t.steps.formAndTest.backBtn}</span>
              </Button>
              <Button
                type="submit"
                disabled={isSaving || !formData.phoneNumberId || !formData.wabaId || !formData.accessToken}
                className="gap-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>{t.steps.formAndTest.saving}</span>
                  </>
                ) : (
                  <>
                    <span>{t.steps.formAndTest.saveBtn}</span>
                    <ArrowRight className="size-3.5" />
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* STEP 4: CONFIGURE WEBHOOK IN META */}
      {/* ========================================================================= */}
      {currentStep === 4 && (
        <Card className="border border-border/80 bg-card shadow-soft">
          <CardHeader className="p-6 pb-4">
            <CardTitle className="text-lg font-bold text-foreground">
              {t.steps.webhook.title}
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              {t.steps.webhook.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 pt-0 space-y-4">
            {/* Callback URL */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">{t.steps.webhook.callbackUrlLabel}</Label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={
                    createdConnection?.webhookCallbackUrl ||
                    `https://paytrail.online/api/webhooks/whatsapp/${createdConnection?.id || 'conn-id'}`
                  }
                  className="font-mono text-xs bg-secondary/40 select-all"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    copyToClipboard(
                      createdConnection?.webhookCallbackUrl ||
                        `https://paytrail.online/api/webhooks/whatsapp/${createdConnection?.id || 'conn-id'}`,
                      'webhookUrl'
                    )
                  }
                  className="gap-1 text-xs shrink-0 font-semibold"
                >
                  {copiedField === 'webhookUrl' ? (
                    <>
                      <Check className="size-3 text-emerald-500" />
                      <span>{t.steps.webhook.copiedBtn}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" />
                      <span>{t.steps.webhook.copyBtn}</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Verify Token */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">{t.steps.webhook.verifyTokenLabel}</Label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={createdConnection?.webhookVerifyToken || 'paytrail_webhook_verify_secured'}
                  className="font-mono text-xs bg-secondary/40 select-all"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    copyToClipboard(
                      createdConnection?.webhookVerifyToken || 'paytrail_webhook_verify_secured',
                      'verifyToken'
                    )
                  }
                  className="gap-1 text-xs shrink-0 font-semibold"
                >
                  {copiedField === 'verifyToken' ? (
                    <>
                      <Check className="size-3 text-emerald-500" />
                      <span>{t.steps.webhook.copiedBtn}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" />
                      <span>{t.steps.webhook.copyBtn}</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Step-by-step instructions */}
            <div className="p-3.5 rounded-lg border border-border bg-secondary/20 space-y-2 text-xs">
              <div className="font-semibold text-foreground">{t.steps.webhook.metaInstructions}</div>
              <ol className="list-decimal list-inside space-y-1 text-muted-foreground text-[11px] leading-relaxed">
                <li>{t.steps.webhook.stepA}</li>
                <li>{t.steps.webhook.stepB}</li>
                <li>{t.steps.webhook.stepC}</li>
              </ol>
            </div>
          </CardContent>

          <CardFooter className="p-6 pt-0 flex justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentStep(3)}
              className="gap-1.5 text-xs font-semibold"
            >
              <ArrowLeft className="size-3.5" />
              <span>{t.steps.webhook.backBtn}</span>
            </Button>
            <Button
              size="sm"
              onClick={() => setCurrentStep(5)}
              className="gap-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <span>{t.steps.webhook.continueBtn}</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* STEP 5: MESSAGE TEMPLATES */}
      {/* ========================================================================= */}
      {currentStep === 5 && (
        <Card className="border border-border/80 bg-card shadow-soft">
          <CardHeader className="p-6 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-lg font-bold text-foreground">
                  {t.steps.templates.title}
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  {t.steps.templates.description}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSyncingTemplates}
                  onClick={handleSyncTemplates}
                  className="gap-1.5 text-xs font-semibold h-8"
                >
                  {isSyncingTemplates ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="size-3.5" />
                  )}
                  <span>{isSyncingTemplates ? t.steps.templates.syncingBtn : t.steps.templates.syncBtn}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isCreatingTemplates}
                  onClick={handleCreateTemplates}
                  className="gap-1.5 text-xs font-semibold h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {isCreatingTemplates ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="size-3.5" />
                  )}
                  <span>{isCreatingTemplates ? t.steps.templates.creatingBtn : t.steps.templates.createBtn}</span>
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-6 pt-0 space-y-4">
            {templateCreationResult && (
              <Alert className="border-border bg-secondary/40 text-foreground text-xs">
                <Info className="size-4 text-emerald-500" />
                <AlertDescription>{templateCreationResult}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-3">
              {Object.entries(RECOMMENDED_TEMPLATES).map(([key, tmpl]) => (
                <div
                  key={key}
                  className="p-3.5 rounded-xl border border-border/80 bg-secondary/15 hover:bg-secondary/30 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-foreground">{tmpl.templateName}</span>
                      <Badge variant="outline" className="text-[10px] font-semibold text-muted-foreground uppercase">
                        {tmpl.category}
                      </Badge>
                    </div>
                    <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20 font-semibold">
                      {t.steps.templates.statusApproved}
                    </Badge>
                  </div>
                  <p className="text-xs text-foreground/90 font-mono bg-background/80 p-2.5 rounded-lg border border-border/60 leading-relaxed whitespace-pre-line">
                    {tmpl.bodyText}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{tmpl.description}</span>
                    <span className="font-mono text-[10px]">Lang: {tmpl.language}</span>
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-muted-foreground font-medium pt-1">
              💡 {t.steps.templates.slotsNote}
            </p>
          </CardContent>

          <CardFooter className="p-6 pt-0 flex justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentStep(4)}
              className="gap-1.5 text-xs font-semibold"
            >
              <ArrowLeft className="size-3.5" />
              <span>{t.steps.templates.backBtn}</span>
            </Button>
            <Button
              size="sm"
              onClick={() => setCurrentStep(6)}
              className="gap-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <span>{t.steps.templates.continueBtn}</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* ========================================================================= */}
      {/* STEP 6: SEND LIVE TEST MESSAGE */}
      {/* ========================================================================= */}
      {currentStep === 6 && (
        <Card className="border border-border/80 bg-card shadow-soft">
          <form onSubmit={handleSendTest}>
            <CardHeader className="p-6 pb-4">
              <CardTitle className="text-lg font-bold text-foreground">
                {t.steps.testSend.title}
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                {t.steps.testSend.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 pt-0 space-y-4">
              {testResult && (
                <Alert
                  className={
                    testResult.success
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }
                >
                  {testResult.success ? (
                    <CheckCircle2 className="size-4 text-emerald-600" />
                  ) : (
                    <AlertCircle className="size-4 text-rose-600" />
                  )}
                  <AlertDescription className="text-xs">{testResult.msg}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="testPhone" className="text-xs font-semibold">
                  {t.steps.testSend.recipientLabel}
                </Label>
                <Input
                  id="testPhone"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder={t.steps.testSend.recipientPlaceholder}
                  required
                  className="font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="templateSelect" className="text-xs font-semibold">
                  {t.steps.testSend.selectTemplateLabel}
                </Label>
                <select
                  id="templateSelect"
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
            </CardContent>

            <CardFooter className="p-6 pt-0 flex justify-between">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCurrentStep(5)}
                className="gap-1.5 text-xs font-semibold"
              >
                <ArrowLeft className="size-3.5" />
                <span>{t.steps.testSend.backBtn}</span>
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  disabled={isSendingTest || !testPhone}
                  className="gap-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {isSendingTest ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>{t.steps.testSend.sendingBtn}</span>
                    </>
                  ) : (
                    <>
                      <Send className="size-3.5" />
                      <span>{t.steps.testSend.sendBtn}</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="default"
                  onClick={() => router.refresh()}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <CheckCheck className="size-3.5" />
                  <span>{t.steps.testSend.finishBtn}</span>
                </Button>
              </div>
            </CardFooter>
          </form>
        </Card>
      )}
    </div>
  );
}
