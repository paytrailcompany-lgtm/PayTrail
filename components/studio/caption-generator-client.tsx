'use client';

import { useState } from 'react';
import {
  FileText,
  Sparkles,
  Copy,
  Check,
  Bookmark,
  BookmarkCheck,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { QuotaCounterBadge } from '@/components/studio/quota-counter-badge';
import {
  generateCaptionsAction,
  saveStudioItemAction,
} from '@/app/(dashboard)/studio/actions';
import type { CaptionOutput } from '@/lib/ai/validations';

interface CaptionGeneratorClientProps {
  quota: {
    used: number;
    limit: number;
    remaining: number;
  };
}

export function CaptionGeneratorClient({ quota }: CaptionGeneratorClientProps) {
  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState<'instagram' | 'youtube' | 'linkedin' | 'x'>('instagram');
  const [tone, setTone] = useState<'funny' | 'bold' | 'emotional' | 'professional' | 'hinglish'>('hinglish');
  const [length, setLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [callToAction, setCallToAction] = useState('Save this post for your next brand deal');

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CaptionOutput | null>(null);
  const [currentQuota, setCurrentQuota] = useState(quota);

  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [savedIndexes, setSavedIndexes] = useState<number[]>([]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;

    setIsGenerating(true);
    setError(null);

    try {
      const res = await generateCaptionsAction({
        topic: topic.trim(),
        platform,
        tone,
        length,
        callToAction: callToAction.trim(),
      });

      if (res.success && res.data) {
        setResult(res.data);
        if (typeof res.quotaRemaining === 'number') {
          setCurrentQuota((prev) => ({
            ...prev,
            remaining: res.quotaRemaining!,
            used: prev.limit - res.quotaRemaining!,
          }));
        }
      } else {
        setError(res.error || 'Failed to generate captions. Please try again.');
      }
    } catch {
      setError('Network error while generating captions.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async (text: string, cta: string, hashtags: string[], index: number) => {
    const fullText = `${text}\n\n${cta}\n\n${hashtags.join(' ')}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      // Fallback
    }
  };

  const handleSave = async (variation: CaptionOutput['variations'][0], index: number) => {
    if (savedIndexes.includes(index)) return;
    try {
      const res = await saveStudioItemAction({
        type: 'caption',
        title: `${variation.label}: ${topic.slice(0, 40)}`,
        content: variation as unknown as Record<string, unknown>,
      });
      if (res.success) {
        setSavedIndexes((prev) => [...prev, index]);
      }
    } catch {
      // Fallback
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Quota Bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <QuotaCounterBadge
          featureName="captions"
          used={currentQuota.used}
          limit={currentQuota.limit}
          remaining={currentQuota.remaining}
        />
        <span className="text-xs font-mono text-muted-foreground">
          3 variations generated per prompt
        </span>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-medium font-mono">{error}</AlertDescription>
        </Alert>
      )}

      {/* Main 2-Column Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Form Controls (5 cols) */}
        <div className="lg:col-span-5">
          <Card className="border-2 border-foreground shadow-hard bg-card">
            <CardHeader>
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <FileText className="size-4 text-brand" />
                Draft Post Parameters
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Set topic, channel, and target voice. Hinglish blends natural colloquial syntax with clean English.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleGenerate} className="space-y-4">
                {/* Topic */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold font-mono text-foreground">
                    What is this video or post about? <span className="text-brand">*</span>
                  </label>
                  <Textarea
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g., Why Indian creators lose ₹50k each year by ignoring Form 26AS TDS credits..."
                    rows={3}
                    maxLength={300}
                    required
                    className="text-base sm:text-xs leading-relaxed min-h-[90px] touch-manipulation"
                  />
                  <span className="text-[10px] font-mono text-muted-foreground block text-right">
                    {topic.length}/300
                  </span>
                </div>

                {/* Tone & Language */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold font-mono text-foreground">
                    Tone & Voice
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 text-xs font-mono">
                    {[
                      { id: 'hinglish', label: 'Hinglish (Natural)' },
                      { id: 'bold', label: 'Bold & Direct' },
                      { id: 'funny', label: 'Witty & Relatable' },
                      { id: 'professional', label: 'Professional B2B' },
                      { id: 'emotional', label: 'Story & Emotional' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTone(t.id as typeof tone)}
                        className={`min-h-[38px] sm:min-h-8 h-8 px-2 rounded-md border text-left truncate transition-colors touch-manipulation ${
                          tone === t.id
                            ? 'bg-foreground text-background font-bold border-foreground shadow-xs'
                            : 'bg-secondary/40 text-muted-foreground border-border hover:bg-secondary'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Platform & Length */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold font-mono text-foreground">
                      Platform
                    </label>
                    <select
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value as typeof platform)}
                      className="w-full h-11 sm:h-9 rounded-md border border-input bg-background px-2.5 text-base sm:text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring touch-manipulation"
                    >
                      <option value="instagram">Instagram</option>
                      <option value="youtube">YouTube</option>
                      <option value="linkedin">LinkedIn</option>
                      <option value="x">X (Twitter)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold font-mono text-foreground">
                      Length
                    </label>
                    <select
                      value={length}
                      onChange={(e) => setLength(e.target.value as typeof length)}
                      className="w-full h-11 sm:h-9 rounded-md border border-input bg-background px-2.5 text-base sm:text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring touch-manipulation"
                    >
                      <option value="short">Short (&lt; 50 words)</option>
                      <option value="medium">Medium (100–150)</option>
                      <option value="long">Long (150–250)</option>
                    </select>
                  </div>
                </div>

                {/* Call to Action */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold font-mono text-foreground">
                    Call to Action (CTA)
                  </label>
                  <Input
                    value={callToAction}
                    onChange={(e) => setCallToAction(e.target.value)}
                    placeholder="e.g. Save for later, or Drop 'DEAL' in the comments"
                    className="h-11 sm:h-9 text-base sm:text-xs font-mono touch-manipulation"
                    maxLength={100}
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isGenerating || !topic.trim() || currentQuota.remaining <= 0}
                  className="w-full bg-brand text-brand-foreground hover:bg-brand-dark font-bold text-sm sm:text-xs gap-1.5 border-2 border-foreground shadow-hard min-h-[44px] sm:h-10 mt-2 touch-manipulation"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Drafting 3 Variations...
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-3.5" />
                      Generate 3 Captions
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Generated Variations (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {!result && !isGenerating && (
            <div className="rounded-xl border-2 border-dashed border-border bg-card/40 p-8 text-center space-y-2">
              <div className="size-10 rounded-full bg-secondary flex items-center justify-center mx-auto text-muted-foreground">
                <FileText className="size-5" />
              </div>
              <h3 className="text-sm font-bold text-foreground">No captions generated yet</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Fill in your topic on the left and hit generate to draft 3 tailored creative variations.
              </p>
            </div>
          )}

          {isGenerating && (
            <div className="space-y-4 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-44 rounded-xl border-2 border-border bg-secondary/30 p-5 space-y-3">
                  <div className="h-4 w-24 bg-border/60 rounded" />
                  <div className="h-3 w-full bg-border/40 rounded" />
                  <div className="h-3 w-5/6 bg-border/40 rounded" />
                  <div className="h-3 w-4/6 bg-border/40 rounded" />
                </div>
              ))}
            </div>
          )}

          {result && (
            <div className="space-y-4">
              {result.variations.map((v, idx) => {
                const isCopied = copiedIndex === idx;
                const isSaved = savedIndexes.includes(idx);

                return (
                  <Card key={idx} className="border-2 border-foreground shadow-hard bg-card">
                    <CardHeader className="py-3 px-5 border-b border-border flex flex-row items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-brand-tint text-brand-dark border border-brand/30">
                        {v.label}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isSaved}
                          onClick={() => handleSave(v, idx)}
                          className="min-h-[38px] sm:min-h-7 h-7 px-2.5 sm:px-2 text-xs font-mono text-muted-foreground hover:text-foreground touch-manipulation"
                          title="Save to Library"
                        >
                          {isSaved ? (
                            <BookmarkCheck className="size-4 sm:size-3.5 text-brand" />
                          ) : (
                            <Bookmark className="size-4 sm:size-3.5" />
                          )}
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopy(v.text, v.cta, v.suggestedHashtags, idx)}
                          className="min-h-[38px] sm:min-h-7 h-7 px-3 sm:px-2 text-xs font-mono font-bold border border-foreground gap-1 touch-manipulation"
                        >
                          {isCopied ? (
                            <>
                              <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="size-3" />
                              Copy
                            </>
                          )}
                        </Button>
                      </div>
                    </CardHeader>

                    <CardContent className="p-5 space-y-3">
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap font-sans">
                        {v.text}
                      </p>

                      <div className="pt-2 border-t border-border flex flex-col gap-1.5 text-xs font-mono">
                        <span className="font-bold text-foreground">
                          {v.cta}
                        </span>
                        <span className="text-[11px] text-brand-dark/80 dark:text-brand-tint/80">
                          {v.suggestedHashtags.join(' ')}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

