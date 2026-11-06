'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  CheckCircle2,
  Lock,
  ArrowRight,
  ExternalLink,
  Loader2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { connectWabaAccountAction } from '@/app/(dashboard)/settings/integrations/whatsapp/actions';

interface WabaLandingCardProps {
  userPlan: string;
  canAccess: boolean;
}

export function WabaLandingCard({ userPlan, canAccess }: WabaLandingCardProps) {
  const router = useRouter();
  const [openModal, setOpenModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    wabaId: '',
    phoneNumberId: '',
    phoneNumber: '',
    businessName: '',
    accessToken: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);

    try {
      const res = await connectWabaAccountAction(formData);
      if (!res.success) {
        setError(res.error || 'Connection failed.');
        setIsSubmitting(false);
        return;
      }

      setSuccess(`Successfully verified and connected ${res.verifiedName || formData.businessName}!`);
      setTimeout(() => {
        setOpenModal(false);
        router.refresh();
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network error verifying WABA.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Main Integration Card */}
      <Card className="border border-border/80 bg-card shadow-soft overflow-hidden">
        {/* Top Banner Accent */}
        <div className="h-2 bg-gradient-to-r from-emerald-500 via-brand to-emerald-600" />

        <CardHeader className="p-6 sm:p-8 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="size-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
                <svg
                  className="size-7 fill-current"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.5 7 9.71C7 10.93 7.89 12.1 8.01 12.27C8.14 12.44 9.76 14.94 12.24 16C12.83 16.26 13.28 16.41 13.65 16.53C14.24 16.72 14.78 16.69 15.2 16.63C15.68 16.56 16.66 16.03 16.87 15.45C17.07 14.87 17.07 14.37 17.01 14.27C16.95 14.17 16.79 14.11 16.55 13.99C16.3 13.86 15.09 13.27 14.86 13.19C14.64 13.1 14.47 13.06 14.31 13.3C14.15 13.55 13.67 14.11 13.53 14.27C13.38 14.44 13.24 14.46 13 14.34C12.75 14.21 11.97 13.96 11.04 13.13C10.32 12.48 9.83 11.68 9.71 11.44C9.59 11.19 9.7 11.06 9.82 10.94C9.93 10.83 10.07 10.65 10.2 10.5C10.32 10.35 10.36 10.25 10.44 10.08C10.53 9.92 10.48 9.77 10.42 9.65C10.36 9.53 9.87 8.33 9.67 7.84C9.47 7.37 9.27 7.43 9.12 7.43C8.97 7.42 8.81 7.42 8.65 7.42C8.61 7.42 8.57 7.37 8.53 7.33Z" />
                </svg>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xl sm:text-2xl font-bold tracking-tight text-foreground font-display">
                    Connect WhatsApp Business
                  </CardTitle>
                  <Badge variant="outline" className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Meta Cloud API v22.0
                  </Badge>
                </div>
                <CardDescription className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-2xl leading-relaxed">
                  Let PayTrail handle your payment follow-ups automatically. Connect your own WhatsApp Business number and send professional reminders to brands without manual effort.
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-muted text-muted-foreground border border-border">
                <span className="size-1.5 rounded-full bg-amber-500" />
                Disconnected
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 sm:p-8 pt-4 space-y-6">
          {/* 3 Core Benefit Indicators */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-secondary/50 border border-border/80 space-y-2">
              <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-bold text-sm">
                1
              </div>
              <h3 className="text-xs font-bold text-foreground">
                Your Own Business Number
              </h3>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Messages originate directly from your authorized WhatsApp Business phone number with your brand identity.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-secondary/50 border border-border/80 space-y-2">
              <div className="size-8 rounded-lg bg-brand/10 text-brand flex items-center justify-center font-bold text-sm">
                2
              </div>
              <h3 className="text-xs font-bold text-foreground">
                Automated Payment Reminders
              </h3>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Approved utility templates trigger automatically on milestone due dates, routed straight to brand finance contacts.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-secondary/50 border border-border/80 space-y-2">
              <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-bold text-sm">
                3
              </div>
              <h3 className="text-xs font-bold text-foreground">
                Track Delivery Inside PayTrail
              </h3>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Monitor live sent, delivered, and read status receipts in your activity ledger with zero guesswork.
              </p>
            </div>
          </div>

          {/* Plan Access Gate or Connect Button */}
          {!canAccess ? (
            <Alert className="border-brand/40 bg-brand/5">
              <Sparkles className="size-4 text-brand" />
              <AlertDescription className="text-xs text-muted-foreground flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <strong className="text-foreground">Pro Tier Exclusive:</strong> Automated WhatsApp Business reminders require an active Pro subscription. You are currently on the <span className="uppercase font-mono font-bold text-brand">{userPlan}</span> tier.
                </div>
                <Button
                  variant="brand"
                  size="sm"
                  onClick={() => router.push('/pricing')}
                  className="font-bold text-xs shrink-0 shadow-hard-orange"
                >
                  Upgrade to Pro
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
              <div className="space-y-1 text-center sm:text-left">
                <h4 className="text-xs font-bold text-foreground">
                  Ready to connect your Meta WhatsApp Account
                </h4>
                <p className="text-[11px] text-muted-foreground">
                  Embedded Signup connects your official Meta WhatsApp Business Account in under 2 minutes.
                </p>
              </div>

              <Button
                onClick={() => setOpenModal(true)}
                className="bg-[#25D366] hover:bg-[#20ba59] text-black font-bold text-xs gap-2 px-5 shadow-soft transition-all"
              >
                <svg className="size-4 fill-black" viewBox="0 0 24 24">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.5 7 9.71C7 10.93 7.89 12.1 8.01 12.27C8.14 12.44 9.76 14.94 12.24 16C12.83 16.26 13.28 16.41 13.65 16.53C14.24 16.72 14.78 16.69 15.2 16.63C15.68 16.56 16.66 16.03 16.87 15.45C17.07 14.87 17.07 14.37 17.01 14.27C16.95 14.17 16.79 14.11 16.55 13.99C16.3 13.86 15.09 13.27 14.86 13.19C14.64 13.1 14.47 13.06 14.31 13.3C14.15 13.55 13.67 14.11 13.53 14.27C13.38 14.44 13.24 14.46 13 14.34C12.75 14.21 11.97 13.96 11.04 13.13C10.32 12.48 9.83 11.68 9.71 11.44C9.59 11.19 9.7 11.06 9.82 10.94C9.93 10.83 10.07 10.65 10.2 10.5C10.32 10.35 10.36 10.25 10.44 10.08C10.53 9.92 10.48 9.77 10.42 9.65C10.36 9.53 9.87 8.33 9.67 7.84C9.47 7.37 9.27 7.43 9.12 7.43C8.97 7.42 8.81 7.42 8.65 7.42C8.61 7.42 8.57 7.37 8.53 7.33Z" />
                </svg>
                Connect WhatsApp Business
              </Button>

              <Dialog open={openModal} onOpenChange={setOpenModal}>
                <DialogContent className="max-w-lg bg-card border-border sm:max-w-xl">
                  <DialogHeader>
                    <div className="flex items-center gap-2 text-emerald-500 mb-1">
                      <div className="size-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                        <Lock className="size-4" />
                      </div>
                      <Badge variant="outline" className="text-[10px] uppercase font-mono">
                        Official Meta Partner Flow
                      </Badge>
                    </div>
                    <DialogTitle className="text-lg font-bold text-foreground">
                      Connect Meta WhatsApp Business
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                      Provide your official Meta WhatsApp Business identifiers. PayTrail validates your credentials against Meta Graph API v22.0 and stores your access token encrypted with AES-256-GCM.
                    </DialogDescription>
                  </DialogHeader>

                  <form onSubmit={handleSubmit} className="space-y-4 py-2">
                    {error && (
                      <Alert variant="destructive" className="py-2.5">
                        <AlertCircle className="size-4" />
                        <AlertDescription className="text-xs">{error}</AlertDescription>
                      </Alert>
                    )}

                    {success && (
                      <Alert className="py-2.5 border-emerald-600/40 bg-emerald-500/10 text-emerald-500">
                        <CheckCircle2 className="size-4" />
                        <AlertDescription className="text-xs">{success}</AlertDescription>
                      </Alert>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="businessName" className="text-xs font-semibold">
                          Business Display Name
                        </Label>
                        <Input
                          id="businessName"
                          placeholder="e.g. Rohan Sharma Studio"
                          value={formData.businessName}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, businessName: e.target.value }))
                          }
                          required
                          className="text-xs"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="phoneNumber" className="text-xs font-semibold">
                          Business Phone Number
                        </Label>
                        <Input
                          id="phoneNumber"
                          placeholder="+919876543210"
                          value={formData.phoneNumber}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, phoneNumber: e.target.value }))
                          }
                          required
                          className="text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="wabaId" className="text-xs font-semibold flex items-center justify-between">
                          <span>WABA ID</span>
                          <span className="text-[10px] text-muted-foreground font-normal">WhatsApp Account</span>
                        </Label>
                        <Input
                          id="wabaId"
                          placeholder="e.g. 109823487654321"
                          value={formData.wabaId}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, wabaId: e.target.value }))
                          }
                          required
                          className="text-xs font-mono"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="phoneNumberId" className="text-xs font-semibold flex items-center justify-between">
                          <span>Phone Number ID</span>
                          <span className="text-[10px] text-muted-foreground font-normal">Graph Identifier</span>
                        </Label>
                        <Input
                          id="phoneNumberId"
                          placeholder="e.g. 543219876543210"
                          value={formData.phoneNumberId}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, phoneNumberId: e.target.value }))
                          }
                          required
                          className="text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="accessToken" className="text-xs font-semibold flex items-center justify-between">
                        <span>Meta Permanent / System User Access Token</span>
                        <a
                          href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-brand hover:underline inline-flex items-center gap-1"
                        >
                          <span>Meta Docs</span>
                          <ExternalLink className="size-2.5" />
                        </a>
                      </Label>
                      <Input
                        id="accessToken"
                        type="password"
                        placeholder="EAAG..."
                        value={formData.accessToken}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, accessToken: e.target.value }))
                        }
                        required
                        className="text-xs font-mono"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Requires <code className="font-mono text-foreground">whatsapp_business_messaging</code> &amp; <code className="font-mono text-foreground">whatsapp_business_management</code> scopes.
                      </p>
                    </div>

                    <div className="p-3 rounded-lg bg-secondary/60 border border-border text-[11px] text-muted-foreground space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-foreground">
                        <ShieldCheck className="size-3.5 text-emerald-500" />
                        <span>Security &amp; Zero-Spam Assurance</span>
                      </div>
                      <p>
                        Your token is encrypted using AES-256-GCM and never exposed to client browsers. Reminders only trigger on your configured deal milestones with approved utility templates.
                      </p>
                    </div>

                    <DialogFooter className="pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setOpenModal(false)}
                        disabled={isSubmitting}
                        className="text-xs"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={isSubmitting}
                        className="bg-[#25D366] hover:bg-[#20ba59] text-black font-bold text-xs gap-1.5"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin" />
                            <span>Verifying with Meta...</span>
                          </>
                        ) : (
                          <>
                            <span>Verify &amp; Connect</span>
                            <ArrowRight className="size-3.5" />
                          </>
                        )}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          )}
        </CardContent>

        <CardFooter className="px-6 sm:px-8 py-4 bg-secondary/30 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-emerald-500" />
            <span>End-to-End Encrypted via Meta WhatsApp Cloud API</span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span>Zero Spam Policy</span>
            <span>•</span>
            <span>Opt-Out Respected</span>
            <span>•</span>
            <span>Quiet Hours Protected</span>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
