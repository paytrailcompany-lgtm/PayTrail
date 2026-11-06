'use client';

import { useState } from 'react';
import {
  Hash,
  Sparkles,
  Copy,
  Check,
  Bookmark,
  BookmarkCheck,
  Loader2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { QuotaCounterBadge } from '@/components/studio/quota-counter-badge';
import {
  generateHashtagsAction,
  saveStudioItemAction,
} from '@/app/(dashboard)/studio/actions';
import type { HashtagOutput } from '@/lib/ai/validations';

interface HashtagGeneratorClientProps {
  quota: {
    used: number;
    limit: number;
    remaining: number;
  };
}

export function HashtagGeneratorClient({ quota }: HashtagGeneratorClientProps) {
  const [niche, setNiche] = useState('');
  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState<'instagram' | 'youtube' | 'linkedin' | 'x'>('instagram');

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<HashtagOutput | null>(null);
  const [currentQuota, setCurrentQuota] = useState(quota);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!niche.trim() || !topic.trim()) return;

    setIsGenerating(true);
    setError(null);
    setSaved(false);

    try {
      const res = await generateHashtagsAction({
        niche: niche.trim(),
        topic: topic.trim(),
        platform,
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
        setError(res.error || 'Failed to generate hashtags. Please try again.');
      }
    } catch {
      setError('Network error while generating hashtags.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async (tags: string[], key: string) => {
    try {
      await navigator.clipboard.writeText(tags.join(' '));
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback
    }
  };

  const handleSaveAll = async () => {
    if (!result || saved) return;
    try {
      const res = await saveStudioItemAction({
        type: 'hashtag',
        title: `${niche} - ${topic}`,
        content: result as unknown as Record<string, unknown>,
      });
      if (res.success) {
        setSaved(true);
      }
    } catch {
      // Fallback
    }
  };

  const allTags = result ? [...result.broad, ...result.midSize, ...result.niche] : [];

  return (
    <div className="space-y-6">
      {/* Top Quota Bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <QuotaCounterBadge
          featureName="hashtag sets"
          used={currentQuota.used}
          limit={currentQuota.limit}
          remaining={currentQuota.remaining}
        />
        <span className="text-xs font-mono text-muted-foreground">
          Generates balanced broad, mid-tier, and niche sets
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
                <Hash className="size-4 text-brand" />
                Cluster Parameters
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Enter your category and specific theme. The AI groups hashtags by discoverability intent.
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
                    placeholder="e.g., Tech & AI, Personal Finance, D2C Lifestyle"
                    className="h-11 sm:h-9 text-base sm:text-xs font-mono touch-manipulation"
                    maxLength={60}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold font-mono text-foreground">
                    Video or Post Topic <span className="text-brand">*</span>
                  </label>
                  <Input
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g., GST registration rules for Indian freelancers"
                    className="h-11 sm:h-9 text-base sm:text-xs font-mono touch-manipulation"
                    maxLength={100}
                    required
                  />
                </div>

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

                <Button
                  type="submit"
                  disabled={isGenerating || !niche.trim() || !topic.trim() || currentQuota.remaining <= 0}
                  className="w-full bg-brand text-brand-foreground hover:bg-brand-dark font-bold text-sm sm:text-xs gap-1.5 border-2 border-foreground shadow-hard min-h-[44px] sm:h-10 mt-2 touch-manipulation"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Clustering Hashtags...
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-3.5" />
                      Generate Hashtag Clusters
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Honesty Notice */}
          <div className="rounded-xl border border-border bg-secondary/40 p-3.5 flex items-start gap-2.5 text-[11px] text-muted-foreground leading-relaxed">
            <Info className="size-4 text-brand shrink-0 mt-0.5" />
            <p>
              <strong>Honesty Disclosure:</strong> These hashtags are semantic AI suggestions based on your niche context. They are not live scraped Instagram or YouTube API counts. We never invent fake follower or post numbers.
            </p>
          </div>
        </div>

        {/* Right Column: Generated Clusters (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {!result && !isGenerating && (
            <div className="rounded-xl border-2 border-dashed border-border bg-card/40 p-8 text-center space-y-2">
              <div className="size-10 rounded-full bg-secondary flex items-center justify-center mx-auto text-muted-foreground">
                <Hash className="size-5" />
              </div>
              <h3 className="text-sm font-bold text-foreground">No hashtags generated yet</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Fill in your niche and topic on the left to generate strategic broad, mid-tier, and niche sets.
              </p>
            </div>
          )}

          {isGenerating && (
            <div className="space-y-4 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-32 rounded-xl border-2 border-border bg-secondary/30 p-4 space-y-2.5">
                  <div className="h-4 w-28 bg-border/60 rounded" />
                  <div className="h-3 w-full bg-border/40 rounded" />
                  <div className="h-3 w-4/5 bg-border/40 rounded" />
                </div>
              ))}
            </div>
          )}

          {result && (
            <div className="space-y-5">
              {/* Master Copy & Save Bar */}
              <div className="flex items-center justify-between p-3.5 rounded-xl border-2 border-foreground bg-card shadow-xs">
                <div>
                  <span className="text-xs font-bold text-foreground font-mono">
                    {allTags.length} Total Curated Hashtags
                  </span>
                  <span className="text-[11px] text-muted-foreground block font-mono">
                    Balanced for reach, authority, and niche search
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleSaveAll}
                    disabled={saved}
                    className="min-h-[38px] sm:min-h-8 h-8 px-2.5 text-xs font-mono text-muted-foreground hover:text-foreground touch-manipulation"
                  >
                    {saved ? (
                      <>
                        <BookmarkCheck className="size-3.5 text-brand mr-1" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Bookmark className="size-3.5 mr-1" />
                        Save Set
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopy(allTags, 'all')}
                    className="min-h-[38px] sm:min-h-8 h-8 px-3 text-xs font-mono font-bold border-2 border-foreground gap-1 hover:bg-brand hover:text-brand-foreground hover:border-foreground transition-colors touch-manipulation"
                  >
                    {copiedKey === 'all' ? (
                      <>
                        <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                        Copied All
                      </>
                    ) : (
                      <>
                        <Copy className="size-3" />
                        Copy All ({allTags.length})
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Tiers Breakdown */}
              <div className="space-y-3">
                {/* 1. Broad Set */}
                <Card className="border-2 border-foreground shadow-hard bg-card">
                  <CardHeader className="py-2.5 px-4 border-b border-border flex flex-row items-center justify-between">
                    <div>
                      <span className="text-xs font-bold font-mono text-foreground">
                        Broad / Category Level ({result.broad.length})
                      </span>
                      <span className="text-[10px] text-muted-foreground block font-mono">
                        High volume discoverability
                      </span>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(result.broad, 'broad')}
                      className="min-h-[38px] sm:min-h-7 h-7 px-2.5 sm:px-2 text-xs font-mono font-bold border border-foreground gap-1 touch-manipulation"
                    >
                      {copiedKey === 'broad' ? (
                        <>
                          <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          Copy Set
                        </>
                      )}
                    </Button>
                  </CardHeader>

                  <CardContent className="p-4">
                    <div className="flex flex-wrap gap-1.5 font-mono text-xs text-brand-dark dark:text-brand-tint">
                      {result.broad.map((tag, i) => (
                        <span key={i} className="px-2 py-0.5 rounded bg-secondary border border-border">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* 2. Mid-Size Set */}
                <Card className="border-2 border-foreground shadow-hard bg-card">
                  <CardHeader className="py-2.5 px-4 border-b border-border flex flex-row items-center justify-between">
                    <div>
                      <span className="text-xs font-bold font-mono text-foreground">
                        Mid-Tier / Community ({result.midSize.length})
                      </span>
                      <span className="text-[10px] text-muted-foreground block font-mono">
                        Targeted community discussions
                      </span>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(result.midSize, 'midSize')}
                      className="min-h-[38px] sm:min-h-7 h-7 px-2.5 sm:px-2 text-xs font-mono font-bold border border-foreground gap-1 touch-manipulation"
                    >
                      {copiedKey === 'midSize' ? (
                        <>
                          <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          Copy Set
                        </>
                      )}
                    </Button>
                  </CardHeader>

                  <CardContent className="p-4">
                    <div className="flex flex-wrap gap-1.5 font-mono text-xs text-brand-dark dark:text-brand-tint">
                      {result.midSize.map((tag, i) => (
                        <span key={i} className="px-2 py-0.5 rounded bg-secondary border border-border">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* 3. Niche Set */}
                <Card className="border-2 border-foreground shadow-hard bg-card">
                  <CardHeader className="py-2.5 px-4 border-b border-border flex flex-row items-center justify-between">
                    <div>
                      <span className="text-xs font-bold font-mono text-foreground">
                        Niche / High-Intent ({result.niche.length})
                      </span>
                      <span className="text-[10px] text-muted-foreground block font-mono">
                        Exact problem & tool search queries
                      </span>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopy(result.niche, 'niche')}
                      className="min-h-[38px] sm:min-h-7 h-7 px-2.5 sm:px-2 text-xs font-mono font-bold border border-foreground gap-1 touch-manipulation"
                    >
                      {copiedKey === 'niche' ? (
                        <>
                          <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          Copy Set
                        </>
                      )}
                    </Button>
                  </CardHeader>

                  <CardContent className="p-4">
                    <div className="flex flex-wrap gap-1.5 font-mono text-xs text-brand-dark dark:text-brand-tint">
                      {result.niche.map((tag, i) => (
                        <span key={i} className="px-2 py-0.5 rounded bg-secondary border border-border">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

