'use client';

import { useState, useMemo } from 'react';
import { Search, Filter, Sparkles, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { HookCard } from '@/components/studio/hook-card';
import { UpgradeGateCard } from '@/components/studio/upgrade-gate-card';
import type { StudioHook } from '@/lib/studio-content/hooks';
import type { NormalizedPlanId } from '@/lib/plans';

interface HookLibraryClientProps {
  allHooks: StudioHook[];
  plan: NormalizedPlanId;
  savedHookTexts?: string[];
}

export function HookLibraryClient({
  allHooks,
  plan,
  savedHookTexts = [],
}: HookLibraryClientProps) {
  const isFree = plan === 'free';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNiche, setSelectedNiche] = useState('all');
  const [selectedPlatform, setSelectedPlatform] = useState('all');
  const [selectedGoal, setSelectedGoal] = useState('all');
  const [selectedStyle, setSelectedStyle] = useState('all');
  const [onlyTemplates, setOnlyTemplates] = useState(false);

  // If user is on Free tier, only 3 sample hooks are visible in full; others locked
  const visibleHooks = useMemo(() => {
    let list = isFree ? allHooks.filter((h) => h.tierRequired === 'free') : allHooks;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((h) => h.text.toLowerCase().includes(q));
    }

    if (selectedNiche !== 'all') {
      list = list.filter((h) => h.niche === selectedNiche);
    }

    if (selectedPlatform !== 'all') {
      list = list.filter((h) => h.platform === selectedPlatform || h.platform === 'all');
    }

    if (selectedGoal !== 'all') {
      list = list.filter((h) => h.goal === selectedGoal);
    }

    if (selectedStyle !== 'all') {
      list = list.filter((h) => h.style === selectedStyle);
    }

    if (onlyTemplates) {
      list = list.filter((h) => h.isTemplate);
    }

    return list;
  }, [allHooks, isFree, searchQuery, selectedNiche, selectedPlatform, selectedGoal, selectedStyle, onlyTemplates]);

  const hasActiveFilters =
    searchQuery ||
    selectedNiche !== 'all' ||
    selectedPlatform !== 'all' ||
    selectedGoal !== 'all' ||
    selectedStyle !== 'all' ||
    onlyTemplates;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedNiche('all');
    setSelectedPlatform('all');
    setSelectedGoal('all');
    setSelectedStyle('all');
    setOnlyTemplates(false);
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters Bar */}
      <div className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard space-y-4">
        <div className="relative">
          <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search 60+ hooks by keyword or angle (e.g. invoice, TDS, mistake, workflow)..."
            className="pl-9 h-11 sm:h-9 text-base sm:text-xs font-mono touch-manipulation"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 text-xs font-mono">
          {/* Niche */}
          <select
            value={selectedNiche}
            onChange={(e) => setSelectedNiche(e.target.value)}
            className="h-11 sm:h-8 rounded-md border border-input bg-background px-2 text-base sm:text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring touch-manipulation"
          >
            <option value="all">Niche: All</option>
            <option value="tech">Tech & AI</option>
            <option value="finance">Finance</option>
            <option value="career">Career</option>
            <option value="lifestyle">Lifestyle</option>
            <option value="fitness">Fitness</option>
            <option value="general">General</option>
          </select>

          {/* Platform */}
          <select
            value={selectedPlatform}
            onChange={(e) => setSelectedPlatform(e.target.value)}
            className="h-11 sm:h-8 rounded-md border border-input bg-background px-2 text-base sm:text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring touch-manipulation"
          >
            <option value="all">Platform: All</option>
            <option value="reels">Reels</option>
            <option value="shorts">Shorts</option>
            <option value="youtube">YouTube</option>
            <option value="x">X (Twitter)</option>
          </select>

          {/* Goal */}
          <select
            value={selectedGoal}
            onChange={(e) => setSelectedGoal(e.target.value)}
            className="h-11 sm:h-8 rounded-md border border-input bg-background px-2 text-base sm:text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring touch-manipulation"
          >
            <option value="all">Goal: All</option>
            <option value="views">Maximize Views</option>
            <option value="followers">Get Followers</option>
            <option value="sales">Sales & Inquiries</option>
            <option value="engagement">Spark Comments</option>
          </select>

          {/* Style */}
          <select
            value={selectedStyle}
            onChange={(e) => setSelectedStyle(e.target.value)}
            className="h-11 sm:h-8 rounded-md border border-input bg-background px-2 text-base sm:text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-ring touch-manipulation"
          >
            <option value="all">Style: All</option>
            <option value="question">Question</option>
            <option value="bold_claim">Bold Claim</option>
            <option value="story">Story</option>
            <option value="curiosity_gap">Curiosity Gap</option>
            <option value="contrarian">Contrarian</option>
          </select>

          {/* Template filter toggle */}
          <Button
            type="button"
            variant={onlyTemplates ? 'default' : 'outline'}
            size="sm"
            onClick={() => setOnlyTemplates(!onlyTemplates)}
            className={`min-h-[44px] sm:min-h-8 h-11 sm:h-8 text-sm sm:text-xs font-mono font-bold touch-manipulation ${
              onlyTemplates
                ? 'bg-brand text-brand-foreground hover:bg-brand-dark'
                : 'border-border text-foreground'
            }`}
          >
            {onlyTemplates ? 'Templates ✓' : 'Templates Only'}
          </Button>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between text-xs font-mono text-muted-foreground pt-1 border-t border-border">
            <span>
              Showing {visibleHooks.length} matching hook{visibleHooks.length === 1 ? '' : 's'}
            </span>
            <button
              onClick={resetFilters}
              className="text-brand hover:underline flex items-center gap-1 font-bold"
            >
              <X className="size-3" />
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Hooks Grid */}
      {visibleHooks.length === 0 ? (
        <div className="text-center py-12 rounded-xl border border-dashed border-border bg-card/40 space-y-2">
          <p className="text-sm font-semibold text-foreground">No hooks match your current filters.</p>
          <p className="text-xs text-muted-foreground font-mono">Try clearing your filters to see more angles.</p>
          <Button onClick={resetFilters} variant="outline" size="sm" className="mt-2 text-xs font-mono">
            Reset All Filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleHooks.map((hook) => (
            <HookCard
              key={hook.id}
              hook={hook}
              isSaved={savedHookTexts.includes(hook.text.slice(0, 50))}
            />
          ))}
        </div>
      )}

      {/* Free Tier Upgrade Card */}
      {isFree && (
        <div className="pt-4">
          <UpgradeGateCard
            toolTitle="Full 60+ Hook & Template Library"
            toolDescription="You are currently previewing 3 sample hooks on the Free tier. Upgrade to Basic or Pro to unlock the entire 60+ library across all niches."
            requiredPlan="basic"
            benefits={[
              'Access to all 60+ tested hook variations and fill-in templates',
              'Advanced filters: Niche, Goal, Platform, Psychological Style',
              'One-click copy to clipboard with dynamic template placeholders',
              'Save favorites directly to your creator workspace',
              'Includes AI Caption & Hashtag generators',
            ]}
          />
        </div>
      )}
    </div>
  );
}

