'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  ShieldCheck,
  Send,
  SlidersHorizontal,
  Clock,
  Activity,
  LogOut,
  Loader2,
  AlertCircle,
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
  testWabaConnectionAction,
  updateWabaSettingsAction,
  disconnectWabaAccountAction,
  type WabaPublicDetails,
} from '@/app/(dashboard)/settings/integrations/whatsapp/actions';

interface WabaDashboardCardProps {
  connection: WabaPublicDetails;
}

export function WabaDashboardCard({ connection }: WabaDashboardCardProps) {
  const router = useRouter();

  // Test Ping Modal State
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testPhone, setTestPhone] = useState(connection.phoneNumber);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; msg: string } | null>(null);

  // Settings Modal State
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsResult, setSettingsResult] = useState<string | null>(null);
  const [settingsData, setSettingsData] = useState({
    autoSend: connection.settings?.auto_send ?? true,
    fallbackToEmail: connection.settings?.fallback_to_email ?? true,
    quietHoursStart: connection.settings?.quiet_hours_start || '20:00',
    quietHoursEnd: connection.settings?.quiet_hours_end || '09:00',
  });

  // Disconnect Confirmation State
  const [disconnectModalOpen, setDisconnectModalOpen] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const handleTestPing = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTesting(true);
    setTestResult(null);

    try {
      const res = await testWabaConnectionAction({
        recipientPhone: testPhone,
        templateName: 'upcoming_payment',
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
    } catch (err: unknown) {
      setTestResult({
        success: false,
        msg: err instanceof Error ? err.message : 'Network error during test dispatch.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    setSettingsResult(null);

    try {
      const res = await updateWabaSettingsAction(settingsData);
      if (res.success) {
        setSettingsResult('Settings saved successfully.');
        setTimeout(() => {
          setSettingsModalOpen(false);
          router.refresh();
        }, 1000);
      } else {
        setSettingsResult(res.error || 'Failed saving settings.');
      }
    } catch (err: unknown) {
      setSettingsResult(err instanceof Error ? err.message : 'Error updating settings.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    try {
      const res = await disconnectWabaAccountAction();
      if (res.success) {
        setDisconnectModalOpen(false);
        router.refresh();
      }
    } finally {
      setIsDisconnecting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Connected Status Card */}
      <Card className="border border-border/80 bg-card shadow-soft overflow-hidden">
        <div className="h-1.5 bg-[#25D366]" />

        <CardHeader className="p-6 sm:p-8 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="size-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
                <svg className="size-7 fill-current" viewBox="0 0 24 24">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.5 7 9.71C7 10.93 7.89 12.1 8.01 12.27C8.14 12.44 9.76 14.94 12.24 16C12.83 16.26 13.28 16.41 13.65 16.53C14.24 16.72 14.78 16.69 15.2 16.63C15.68 16.56 16.66 16.03 16.87 15.45C17.07 14.87 17.07 14.37 17.01 14.27C16.95 14.17 16.79 14.11 16.55 13.99C16.3 13.86 15.09 13.27 14.86 13.19C14.64 13.1 14.47 13.06 14.31 13.3C14.15 13.55 13.67 14.11 13.53 14.27C13.38 14.44 13.24 14.46 13 14.34C12.75 14.21 11.97 13.96 11.04 13.13C10.32 12.48 9.83 11.68 9.71 11.44C9.59 11.19 9.7 11.06 9.82 10.94C9.93 10.83 10.07 10.65 10.2 10.5C10.32 10.35 10.36 10.25 10.44 10.08C10.53 9.92 10.48 9.77 10.42 9.65C10.36 9.53 9.87 8.33 9.67 7.84C9.47 7.37 9.27 7.43 9.12 7.43C8.97 7.42 8.81 7.42 8.65 7.42C8.61 7.42 8.57 7.37 8.53 7.33Z" />
                </svg>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xl font-bold tracking-tight text-foreground font-display">
                    {connection.verifiedName || connection.businessName}
                  </CardTitle>
                  <Badge className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 text-[10px] uppercase font-bold gap-1">
                    <CheckCircle2 className="size-3" />
                    Verified WABA
                  </Badge>
                </div>
                <CardDescription className="text-xs text-muted-foreground mt-0.5 font-mono">
                  {connection.phoneNumber}
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                Connected
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 sm:p-8 pt-4 space-y-6">
          {/* Account Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-3.5 rounded-xl bg-secondary/50 border border-border space-y-1">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider block">
                Quality Rating
              </span>
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-foreground">
                  {connection.qualityRating || 'HIGH (GREEN)'}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-secondary/50 border border-border space-y-1">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider block">
                Phone Number ID
              </span>
              <span className="text-xs font-mono font-medium text-foreground truncate block">
                {connection.phoneNumberId}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-secondary/50 border border-border space-y-1">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider block">
                WABA ID
              </span>
              <span className="text-xs font-mono font-medium text-foreground truncate block">
                {connection.wabaId}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-secondary/50 border border-border space-y-1">
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider block">
                Last Verified
              </span>
              <span className="text-xs text-foreground font-medium truncate block">
                {new Date(connection.lastVerifiedAt).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          </div>

          {/* Quick Action Toolbar */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border">
            {/* Test Connection Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTestModalOpen(true)}
              className="text-xs font-semibold gap-1.5 hover:border-emerald-500/40"
            >
              <Send className="size-3.5 text-emerald-500" />
              <span>Test Connection</span>
            </Button>

            <Dialog open={testModalOpen} onOpenChange={setTestModalOpen}>
              <DialogContent className="max-w-md bg-card border-border">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                    <Send className="size-4 text-emerald-500" />
                    Dispatch Test WhatsApp Reminder
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    Send an approved utility reminder ping from your connected business number directly to your mobile phone.
                  </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleTestPing} className="space-y-4 py-2">
                  {testResult && (
                    <Alert
                      variant={testResult.success ? 'default' : 'destructive'}
                      className={testResult.success ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500' : ''}
                    >
                      {testResult.success ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />}
                      <AlertDescription className="text-xs font-mono">{testResult.msg}</AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="testPhone" className="text-xs font-semibold">
                      Recipient Mobile Number
                    </Label>
                    <Input
                      id="testPhone"
                      value={testPhone}
                      onChange={(e) => setTestPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="text-xs font-mono"
                      required
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Use E.164 format with country code (e.g. +919876543210)
                    </p>
                  </div>

                  <DialogFooter className="pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setTestModalOpen(false)}
                      disabled={isTesting}
                      className="text-xs"
                    >
                      Close
                    </Button>
                    <Button
                      type="submit"
                      disabled={isTesting}
                      className="bg-[#25D366] hover:bg-[#20ba59] text-black font-bold text-xs gap-1.5"
                    >
                      {isTesting ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>Sending Ping...</span>
                        </>
                      ) : (
                        <>
                          <Send className="size-3.5" />
                          <span>Send Test Message</span>
                        </>
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            {/* Configure Reminders Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSettingsModalOpen(true)}
              className="text-xs font-semibold gap-1.5"
            >
              <SlidersHorizontal className="size-3.5 text-brand" />
              <span>Configure Reminders</span>
            </Button>

            <Dialog open={settingsModalOpen} onOpenChange={setSettingsModalOpen}>
              <DialogContent className="max-w-md bg-card border-border">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                    <SlidersHorizontal className="size-4 text-brand" />
                    WhatsApp Reminder Preferences
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    Customize auto-dispatch rules, quiet hours, and email fallback.
                  </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSaveSettings} className="space-y-4 py-2">
                  {settingsResult && (
                    <Alert className="py-2.5 border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
                      <CheckCircle2 className="size-4" />
                      <AlertDescription className="text-xs">{settingsResult}</AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-3">
                    <label className="flex items-start gap-3 p-3 rounded-lg border border-border bg-secondary/40 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsData.autoSend}
                        onChange={(e) =>
                          setSettingsData((prev) => ({ ...prev, autoSend: e.target.checked }))
                        }
                        className="mt-0.5 rounded border-border text-brand focus:ring-brand"
                      />
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-foreground block">
                          Automated Milestone Reminders
                        </span>
                        <span className="text-[11px] text-muted-foreground block">
                          Automatically send WhatsApp reminder templates on scheduled offset dates.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 rounded-lg border border-border bg-secondary/40 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsData.fallbackToEmail}
                        onChange={(e) =>
                          setSettingsData((prev) => ({ ...prev, fallbackToEmail: e.target.checked }))
                        }
                        className="mt-0.5 rounded border-border text-brand focus:ring-brand"
                      />
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-foreground block">
                          Fallback to Email on Failure
                        </span>
                        <span className="text-[11px] text-muted-foreground block">
                          If WhatsApp delivery fails or is blocked by recipient, automatically send an email reminder.
                        </span>
                      </div>
                    </label>
                  </div>

                  <div className="p-3 rounded-lg border border-border bg-secondary/40 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <Clock className="size-3.5 text-amber-500" />
                      <span>Quiet Hours Protection (IST)</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Prevent WhatsApp reminders from being sent during night or inappropriate hours.
                    </p>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1">
                        <Label htmlFor="qStart" className="text-[11px] text-muted-foreground font-semibold">
                          Quiet Hours Start
                        </Label>
                        <Input
                          id="qStart"
                          value={settingsData.quietHoursStart}
                          onChange={(e) =>
                            setSettingsData((prev) => ({ ...prev, quietHoursStart: e.target.value }))
                          }
                          className="text-xs font-mono"
                          placeholder="20:00"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="qEnd" className="text-[11px] text-muted-foreground font-semibold">
                          Quiet Hours End
                        </Label>
                        <Input
                          id="qEnd"
                          value={settingsData.quietHoursEnd}
                          onChange={(e) =>
                            setSettingsData((prev) => ({ ...prev, quietHoursEnd: e.target.value }))
                          }
                          className="text-xs font-mono"
                          placeholder="09:00"
                        />
                      </div>
                    </div>
                  </div>

                  <DialogFooter className="pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSettingsModalOpen(false)}
                      disabled={isSavingSettings}
                      className="text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={isSavingSettings}
                      variant="brand"
                      size="sm"
                      className="font-bold text-xs"
                    >
                      {isSavingSettings ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <span>Save Preferences</span>
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            {/* View Message Activity */}
            <Link href="/settings/integrations/whatsapp/activity">
              <Button variant="outline" size="sm" className="text-xs font-semibold gap-1.5">
                <Activity className="size-3.5 text-foreground" />
                <span>Message Activity</span>
              </Button>
            </Link>

            {/* Disconnect Account Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDisconnectModalOpen(true)}
              className="text-xs font-semibold text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 ml-auto gap-1.5"
            >
              <LogOut className="size-3.5" />
              <span>Disconnect</span>
            </Button>

            <Dialog open={disconnectModalOpen} onOpenChange={setDisconnectModalOpen}>
              <DialogContent className="max-w-md bg-card border-border">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold text-foreground">
                    Disconnect WhatsApp Business Account?
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                    Automated WhatsApp payment reminders will be paused. Your existing deals, invoices, and message history will remain completely intact.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter className="pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDisconnectModalOpen(false)}
                    disabled={isDisconnecting}
                    className="text-xs"
                  >
                    Keep Connected
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={handleDisconnect}
                    disabled={isDisconnecting}
                    className="font-bold text-xs gap-1.5"
                  >
                    {isDisconnecting ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        <span>Disconnecting...</span>
                      </>
                    ) : (
                      <span>Yes, Disconnect</span>
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardContent>

        <CardFooter className="px-6 sm:px-8 py-3 bg-secondary/30 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-emerald-500" />
            <span>Authorized via Meta Cloud API • Permanent System Access Token Active</span>
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">
            Status: {connection.codeVerificationStatus || 'VERIFIED'}
          </span>
        </CardFooter>
      </Card>
    </div>
  );
}
