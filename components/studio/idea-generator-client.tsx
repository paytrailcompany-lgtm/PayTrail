'use client';

import { useState } from 'react';
import {
  Lightbulb,
  Sparkles,
  Copy,
  Check,
  Bookmark,
  BookmarkCheck,
  Loader2,
  AlertCircle,
  FolderPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { QuotaCounterBadge } from '@/components/studio/quota-counter-badge';
import {
  generateIdeasAction,
  saveStudioItemAction,
} from '@/app/(dashboard)/studio/actions';
import type { IdeaOutput } from '@/lib/ai/validations';

interface IdeaGeneratorClientProps {
  quota: {
    used: number;
    limit: number;
    remaining: number;
  };
  folders?: { id: string; name: string }[];
}

export function IdeaGeneratorClient({ quota, folders = [] }: IdeaGeneratorClientProps) {
  const [niche, setNiche] = useState('');
  const [platform, setPlatform] = useState<'reels' | 'shorts' | 'youtube' | 'x'>('reels');
  const [audience, setAudience] = useState('');
  const [format, setFormat] = useState<'talking_head' | 'storytime' | 'tutorial' | 'carousel' | 'skit_humor'>('talking_head');

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IdeaOutput | null>(null);
  const [currentQuota, setCurrentQuota] = useState(quota);

  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [savedIndexes, setSavedIndexes] = useState<number[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!niche.trim() || !audience.trim()) return;

    setIsGenerating(true);
    setError(null);

    try {
      const res = await generateIdeasAction({
        niche: niche.trim(),
        platform,
        audience: audience.trim(),
        format,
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
        setError(res.error || 'Failed to generate ideas. Please try again.');
      }
    } catch {
      setError('Network error while generating ideas.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyIdea = async (idea: IdeaOutput['ideas'][0], index: number) => {
    const text = `Title: ${idea.title}\nHook: ${idea.hookLine}\nFormat: ${idea.suggestedFormat}\n\nOutline:\n${idea.outline.map((b, i) => `${i + 1}. ${b}`).join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      // Fallback
    }
  };

  const handleSaveIdea = async (idea: IdeaOutput['ideas'][0], index: number) => {
    if (savedIndexes.includes(index)) return;
    try {
      const res = await saveStudioItemAction({
        type: 'idea',
        title: idea.title,
        content: idea as unknown as Record<string, unknown>,
        folderId: selectedFolderId || null,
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
          featureName="ideas"
          used={currentQuota.used}
          limit={currentQuota.limit}
          remaining={currentQuota.remaining}
        />
        <span className="text-xs font-mono text-muted-foreground">
          Generates 3–4 concepts with hooks & outlines
        </span>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-medium font-mono">{error}</AlertDescription>
        </Alert>
      )}

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Form Controls (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="border-2 border-foreground shadow-hard bg-card">
            <CardHeader>
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <Lightbulb className="size-4 text-brand" />
                Audience & Format Filters
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Set niche, target viewer persona, and structure to generate tested angles.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleGenerate} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold font-mono text-foreground">
                    Creator Niche <span className="text-brand">*</span>
                  </label>
                  <Input
                    value={niche}
                    onChange={(e) => setNiche(e.target.value)}
                    placeholder="e.g. Freelance Invoicing & Finance, AI Coding Tools"
                    className="h-11 sm:h-9 text-base sm:text-xs font-mono touch-manipulation"
                    maxLength={60}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold font-mono text-foreground">
                    Target Audience Persona <span className="text-brand">*</span>
                  </label>
                  <Input
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    placeholder="e.g. Indian creators closing ₹25k-₹1L brand deals"
                    className="h-11 sm:h-9 text-base sm:text-xs font-mono touch-manipulation"
                    maxLength={100}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold font-mono text-foreground">
                      Platform
                    </label>
                    <select
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value as typeof platform)}
                      className="w-full h-11 sm:h-9 rounded-md border border-input bg-background px-2.5 text-base sm:text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring touch-manipulation"
                    >
                      <option value="reels">Instagram Reels</option>
                      <option value="shorts">YouTube Shorts</option>
                      <option value="youtube">YouTube Long-Form</option>
                      <option value="x">X / Twitter Thread</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold font-mono text-foreground">
                      Format Style
                    </label>
                    <select
                      value={format}
                      onChange={(e) => setFormat(e.target.value as typeof format)}
                      className="w-full h-11 sm:h-9 rounded-md border border-input bg-background px-2.5 text-base sm:text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring touch-manipulation"
                    >
                      <option value="talking_head">Talking Head</option>
                      <option value="storytime">Personal Story</option>
                      <option value="tutorial">Step-by-Step Tutorial</option>
                      <option value="carousel">Carousel Breakdown</option>
                      <option value="skit_humor">Relatable Skit</option>
                    </select>
                  </div>
                </div>

                {folders.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <label className="text-xs font-bold font-mono text-foreground flex items-center gap-1">
                      <FolderPlus className="size-3 text-brand" />
                      Save to Folder (Optional)
                    </label>
                    <select
                      value={selectedFolderId}
                      onChange={(e) => setSelectedFolderId(e.target.value)}
                      className="w-full h-11 sm:h-9 rounded-md border border-input bg-background px-2.5 text-base sm:text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring touch-manipulation"
                    >
                      <option value="">No Folder (Uncategorized)</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={isGenerating || !niche.trim() || !audience.trim() || currentQuota.remaining <= 0}
                  className="w-full bg-brand text-brand-foreground hover:bg-brand-dark font-bold text-sm sm:text-xs gap-1.5 border-2 border-foreground shadow-hard min-h-[44px] sm:h-10 mt-2 touch-manipulation"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Structuring Concepts...
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-3.5" />
                      Generate Content Ideas
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Generated Ideas (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {!result && !isGenerating && (
            <div className="rounded-xl border-2 border-dashed border-border bg-card/40 p-8 text-center space-y-2">
              <div className="size-10 rounded-full bg-secondary flex items-center justify-center mx-auto text-muted-foreground">
                <Lightbulb className="size-5" />
              </div>
              <h3 className="text-sm font-bold text-foreground">No ideas generated yet</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Fill in your niche and audience details on the left to brainstorm 3–4 concepts complete with hooks and outlines.
              </p>
            </div>
          )}

          {isGenerating && (
            <div className="space-y-4 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-44 rounded-xl border-2 border-border bg-secondary/30 p-5 space-y-3">
                  <div className="h-4 w-32 bg-border/60 rounded" />
                  <div className="h-3 w-full bg-border/40 rounded" />
                  <div className="h-3 w-5/6 bg-border/40 rounded" />
                </div>
              ))}
            </div>
          )}

          {result && (
            <div className="space-y-5">
              {result.ideas.map((idea, idx) => {
                const isCopied = copiedIndex === idx;
                const isSaved = savedIndexes.includes(idx);

                return (
                  <Card key={idx} className="border-2 border-foreground shadow-hard bg-card">
                    <CardHeader className="py-3 px-5 border-b border-border flex flex-row items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-brand-tint text-brand-dark border border-brand/30">
                        {idea.suggestedFormat}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isSaved}
                          onClick={() => handleSaveIdea(idea, idx)}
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
                          onClick={() => handleCopyIdea(idea, idx)}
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
                              Copy Idea
                            </>
                          )}
                        </Button>
                      </div>
                    </CardHeader>

                    <CardContent className="p-5 space-y-3">
                      <div>
                        <h4 className="font-display text-base font-bold text-foreground">
                          {idea.title}
                        </h4>
                        <div className="mt-2 p-2.5 rounded-lg bg-secondary/60 border border-border">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-brand-dark block mb-0.5">
                            Spoken / Visual Hook:
                          </span>
                          <p className="text-xs font-semibold text-foreground italic">
                            &ldquo;{idea.hookLine}&rdquo;
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                          Outline Beats:
                        </span>
                        <ul className="space-y-1 text-xs text-foreground/90 font-mono">
                          {idea.outline.map((beat, bIdx) => (
                            <li key={bIdx} className="flex items-start gap-2">
                              <span className="text-brand font-bold">{bIdx + 1}.</span>
                              <span>{beat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {idea.rationale && (
                        <p className="text-[11px] font-mono text-muted-foreground pt-1 border-t border-border">
                          💡 Why it works: {idea.rationale}
                        </p>
                      )}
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

