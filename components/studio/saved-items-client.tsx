'use client';

import { useState, useTransition } from 'react';
import {
  Bookmark,
  Folder,
  FolderPlus,
  Trash2,
  Copy,
  Check,
  Search,
  Sparkles,
  History,
  FileText,
  Lightbulb,
  Hash,
  AlertCircle,
  Clock,
  Layers,
  Lock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  deleteStudioItemAction,
  createStudioFolderAction,
  deleteStudioFolderAction,
  saveStudioItemAction,
} from '@/app/(dashboard)/studio/actions';
import type { NormalizedPlanId } from '@/lib/plans';
import Link from 'next/link';

export interface SavedItemRecord {
  id: string;
  type: 'hook' | 'idea' | 'caption' | 'hashtag';
  title: string;
  content: Record<string, any>;
  folder_id: string | null;
  created_at: string;
}

export interface FolderRecord {
  id: string;
  name: string;
}

export interface GenerationRecord {
  id: string;
  tool: 'ideas' | 'captions' | 'hashtags';
  input: Record<string, any>;
  output: Record<string, any>;
  created_at: string;
}

interface SavedItemsClientProps {
  savedItems: SavedItemRecord[];
  folders: FolderRecord[];
  generations: GenerationRecord[];
  userPlan: NormalizedPlanId;
  savedLimit: number; // 0, 50, or Infinity
}

export function SavedItemsClient({
  savedItems: initialSavedItems,
  folders: initialFolders,
  generations,
  userPlan,
  savedLimit,
}: SavedItemsClientProps) {
  const [activeTab, setActiveTab] = useState<'saved' | 'history'>('saved');
  const [typeFilter, setTypeFilter] = useState<'all' | 'hook' | 'idea' | 'caption' | 'hashtag'>('all');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [savedItems, setSavedItems] = useState<SavedItemRecord[]>(initialSavedItems);
  const [folders, setFolders] = useState<FolderRecord[]>(initialFolders);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedHistoryIds, setSavedHistoryIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);

  // Folder creation state
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const isPro = userPlan === 'pro';
  const isFree = userPlan === 'free';
  const isLimitFinite = Number.isFinite(savedLimit);
  const isNearLimit = isLimitFinite && savedItems.length >= savedLimit * 0.8;
  const isAtLimit = isLimitFinite && savedItems.length >= savedLimit;

  // Filter items
  const filteredItems = savedItems.filter((item) => {
    if (typeFilter !== 'all' && item.type !== typeFilter) return false;
    if (selectedFolder !== 'all') {
      if (selectedFolder === 'unorganized') {
        if (item.folder_id) return false;
      } else if (item.folder_id !== selectedFolder) {
        return false;
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const titleMatch = item.title?.toLowerCase().includes(q);
      const contentStr = JSON.stringify(item.content).toLowerCase();
      const contentMatch = contentStr.includes(q);
      return titleMatch || contentMatch;
    }
    return true;
  });

  const handleCopy = (id: string, textToCopy: string) => {
    navigator.clipboard.writeText(textToCopy);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((curr) => (curr === id ? null : curr));
    }, 2000);
  };

  const handleDeleteItem = async (id: string) => {
    setActionError(null);
    startTransition(async () => {
      const res = await deleteStudioItemAction(id);
      if (res.success) {
        setSavedItems((prev) => prev.filter((item) => item.id !== id));
      } else {
        setActionError(res.error || 'Failed to delete item');
      }
    });
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    setActionError(null);
    startTransition(async () => {
      const res = await createStudioFolderAction(newFolderName.trim());
      if (res.success && res.data) {
        setFolders((prev) => [...prev, { id: res.data!.id, name: newFolderName.trim() }]);
        setNewFolderName('');
        setShowNewFolderModal(false);
      } else {
        setActionError(res.error || 'Failed to create folder');
      }
    });
  };

  const handleDeleteFolder = async (folderId: string) => {
    if (!confirm('Are you sure you want to delete this folder? Items inside will remain saved without a folder.')) {
      return;
    }
    setActionError(null);
    startTransition(async () => {
      const res = await deleteStudioFolderAction(folderId);
      if (res.success) {
        setFolders((prev) => prev.filter((f) => f.id !== folderId));
        if (selectedFolder === folderId) {
          setSelectedFolder('all');
        }
        setSavedItems((prev) =>
          prev.map((item) => (item.folder_id === folderId ? { ...item, folder_id: null } : item))
        );
      } else {
        setActionError(res.error || 'Failed to delete folder');
      }
    });
  };

  const handleSaveHistoryItem = (gen: GenerationRecord) => {
    if (savedHistoryIds.includes(gen.id)) return;
    setActionError(null);
    startTransition(async () => {
      const type: 'idea' | 'caption' | 'hashtag' =
        gen.tool === 'ideas' ? 'idea' : gen.tool === 'captions' ? 'caption' : 'hashtag';
      const promptSummary = gen.input.niche || gen.input.topic || 'Generation';
      const title = `${gen.tool.toUpperCase()}: ${promptSummary}`;

      const res = await saveStudioItemAction({
        type,
        title,
        content: gen.output,
      });

      if (res.success && res.data) {
        setSavedHistoryIds((prev) => [...prev, gen.id]);
        setSavedItems((prev) => [
          {
            id: res.data!.id,
            type,
            title,
            content: gen.output,
            folder_id: null,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
      } else {
        setActionError(res.error || 'Failed to save generation to collection');
      }
    });
  };

  const renderItemContent = (item: SavedItemRecord) => {
    const c = item.content || {};

    if (item.type === 'hook') {
      return (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground leading-relaxed italic bg-muted/40 p-3 rounded-lg border border-border">
            &ldquo;{c.text || item.title}&rdquo;
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {c.niche && <span className="capitalize font-mono">#{c.niche}</span>}
            {c.platform && <span>• {c.platform}</span>}
            {c.style && <span>• {c.style}</span>}
          </div>
        </div>
      );
    }

    if (item.type === 'idea') {
      return (
        <div className="space-y-2.5">
          {c.hook && (
            <div className="text-xs bg-brand-tint border border-brand/20 text-brand-dark p-2 rounded">
              <span className="font-bold">Hook:</span> {c.hook}
            </div>
          )}
          {c.outline && Array.isArray(c.outline) && (
            <div className="space-y-1 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Outline:</span>
              <ul className="list-disc list-inside space-y-0.5">
                {c.outline.map((beat: string, idx: number) => (
                  <li key={idx} className="line-clamp-1">{beat}</li>
                ))}
              </ul>
            </div>
          )}
          {c.format && (
            <Badge variant="outline" className="text-[10px] uppercase font-mono">
              {c.format.replace('_', ' ')}
            </Badge>
          )}
        </div>
      );
    }

    if (item.type === 'caption') {
      return (
        <div className="space-y-2">
          <p className="text-xs text-foreground/90 whitespace-pre-line line-clamp-4 bg-muted/30 p-2.5 rounded border border-border">
            {c.text || c.caption || item.title}
          </p>
          {c.callToAction && (
            <div className="text-xs text-muted-foreground">
              <span className="font-bold text-foreground">CTA:</span> {c.callToAction}
            </div>
          )}
          {c.tone && (
            <Badge variant="secondary" className="text-[10px] capitalize">
              {c.tone} tone
            </Badge>
          )}
        </div>
      );
    }

    if (item.type === 'hashtag') {
      const tags = Array.isArray(c.hashtags) ? c.hashtags : [];
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            {tags.slice(0, 10).map((tag: string, i: number) => (
              <span key={i} className="text-xs font-mono text-brand bg-brand-tint/60 px-1.5 py-0.5 rounded">
                {tag}
              </span>
            ))}
            {tags.length > 10 && (
              <span className="text-xs text-muted-foreground self-center">
                +{tags.length - 10} more
              </span>
            )}
          </div>
        </div>
      );
    }

    return (
      <pre className="text-xs text-muted-foreground bg-muted p-2 rounded overflow-x-auto">
        {JSON.stringify(c, null, 2)}
      </pre>
    );
  };

  const getCopyableText = (item: SavedItemRecord) => {
    const c = item.content || {};
    if (item.type === 'hook') return c.text || item.title;
    if (item.type === 'idea') {
      return `${item.title}\n\nHook: ${c.hook || ''}\n\nOutline:\n${(c.outline || []).map((o: string) => `• ${o}`).join('\n')}`;
    }
    if (item.type === 'caption') return c.text || c.caption || item.title;
    if (item.type === 'hashtag') {
      return (Array.isArray(c.hashtags) ? c.hashtags : []).join(' ');
    }
    return JSON.stringify(c, null, 2);
  };

  return (
    <div className="space-y-6">
      {/* 1. Storage Quota & Capacity Status */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-card shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-brand-tint border border-brand/20 text-brand">
            <Bookmark className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-foreground">Saved Collection Storage</h2>
              <Badge variant="outline" className="text-[10px] font-mono uppercase">
                {userPlan} Tier
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isPro
                ? `${savedItems.length} items saved (Unlimited storage on Pro)`
                : isFree
                ? '0 / 0 allowed — Upgrade to Basic or Pro to save content'
                : `${savedItems.length} of ${savedLimit} items saved`}
            </p>
          </div>
        </div>

        {/* Upgrade prompt if close to limit or free */}
        {isFree ? (
          <Link href="/#pricing">
            <Button size="sm" className="bg-brand hover:bg-brand-dark text-white font-medium text-xs">
              Upgrade to Save Items
            </Button>
          </Link>
        ) : isAtLimit ? (
          <Link href="/#pricing">
            <Button size="sm" className="bg-brand hover:bg-brand-dark text-white font-medium text-xs">
              Upgrade for Unlimited Saves
            </Button>
          </Link>
        ) : isPro ? (
          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-xs">
            Unlimited Capacity
          </Badge>
        ) : (
          <div className="w-full sm:w-48">
            <div className="flex justify-between text-[11px] text-muted-foreground mb-1 font-mono">
              <span>{savedItems.length} items</span>
              <span>{savedLimit} cap</span>
            </div>
            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  isNearLimit ? 'bg-amber-500' : 'bg-brand'
                }`}
                style={{ width: `${Math.min(100, (savedItems.length / savedLimit) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {actionError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{actionError}</AlertDescription>
        </Alert>
      )}

      {/* 2. Primary Tabs: Saved Items vs Generation History */}
      <div className="flex items-center justify-between border-b border-border pb-2 gap-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('saved')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'saved'
                ? 'bg-foreground text-background'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <Bookmark className="size-3.5" />
            Saved Collection ({savedItems.length})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'history'
                ? 'bg-foreground text-background'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <History className="size-3.5" />
            Generation History ({generations.length})
          </button>
        </div>

        {activeTab === 'saved' && (
          <div className="flex items-center gap-2">
            {isPro ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowNewFolderModal(true)}
                className="text-xs h-8 gap-1.5 border-dashed"
              >
                <FolderPlus className="size-3.5 text-brand" />
                New Folder
              </Button>
            ) : (
              <Link href="/#pricing">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-8 gap-1.5 opacity-80"
                  title="Custom folders require PayTrail Pro"
                >
                  <Lock className="size-3 text-muted-foreground" />
                  Folders (Pro)
                </Button>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* 3. Folder Creation Dialog */}
      {showNewFolderModal && (
        <div className="p-4 rounded-xl border border-brand/30 bg-brand-tint/20 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <FolderPlus className="size-3.5 text-brand" />
              Create New Creator Folder
            </h4>
            <button
              onClick={() => setShowNewFolderModal(false)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </div>
          <form onSubmit={handleCreateFolder} className="flex gap-2">
            <Input
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="e.g. Finance Q4 Reels, SaaS Growth Hooks..."
              className="text-xs h-9 bg-background"
              maxLength={40}
              autoFocus
            />
            <Button
              type="submit"
              size="sm"
              disabled={isPending || !newFolderName.trim()}
              className="bg-brand hover:bg-brand-dark text-white text-xs h-9"
            >
              Create
            </Button>
          </form>
        </div>
      )}

      {/* 4. Content Area */}
      {activeTab === 'saved' ? (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Type filters */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
              {(
                [
                  { id: 'all', label: 'All Items', icon: null },
                  { id: 'hook', label: 'Hooks', icon: Sparkles },
                  { id: 'idea', label: 'Ideas', icon: Lightbulb },
                  { id: 'caption', label: 'Captions', icon: FileText },
                  { id: 'hashtag', label: 'Hashtags', icon: Hash },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = typeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setTypeFilter(tab.id)}
                    className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors flex items-center gap-1 whitespace-nowrap ${
                      isActive
                        ? 'bg-brand text-white'
                        : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {Icon && <Icon className="size-3" />}
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search saved..."
                className="pl-8 text-xs h-8 bg-background"
              />
            </div>
          </div>

          {/* Folder Pills Bar (if user has folders) */}
          {folders.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto py-1 text-xs">
              <span className="text-muted-foreground font-semibold text-[11px] uppercase mr-1">
                Folder:
              </span>
              <button
                onClick={() => setSelectedFolder('all')}
                className={`px-2 py-0.5 rounded-full border text-[11px] font-medium transition-colors ${
                  selectedFolder === 'all'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-muted-foreground border-border hover:border-foreground/40'
                }`}
              >
                All Folders
              </button>
              <button
                onClick={() => setSelectedFolder('unorganized')}
                className={`px-2 py-0.5 rounded-full border text-[11px] font-medium transition-colors ${
                  selectedFolder === 'unorganized'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-muted-foreground border-border hover:border-foreground/40'
                }`}
              >
                Unorganized
              </button>
              {folders.map((f) => (
                <div
                  key={f.id}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium transition-colors ${
                    selectedFolder === f.id
                      ? 'bg-brand text-white border-brand'
                      : 'bg-background text-muted-foreground border-border hover:border-foreground/40'
                  }`}
                >
                  <button onClick={() => setSelectedFolder(f.id)} className="flex items-center gap-1">
                    <Folder className="size-2.5" />
                    {f.name}
                  </button>
                  {isPro && (
                    <button
                      onClick={() => handleDeleteFolder(f.id)}
                      title="Delete folder"
                      className="opacity-60 hover:opacity-100 ml-0.5"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Items Grid */}
          {filteredItems.length === 0 ? (
            <Card className="border-dashed border-2 bg-transparent">
              <CardContent className="p-8 text-center space-y-3">
                <Bookmark className="size-8 mx-auto text-muted-foreground/60" />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-foreground">No saved items found</h3>
                  <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                    {searchQuery || typeFilter !== 'all' || selectedFolder !== 'all'
                      ? 'No items matched your current filters. Try resetting them.'
                      : 'When you find high-converting hooks or generate ideas & captions, save them here for quick production reference.'}
                  </p>
                </div>
                <div className="flex justify-center gap-2 pt-2">
                  <Link href="/studio/hooks">
                    <Button size="sm" variant="outline" className="text-xs h-8">
                      Browse Hook Library
                    </Button>
                  </Link>
                  <Link href="/studio/captions">
                    <Button size="sm" className="bg-brand hover:bg-brand-dark text-white text-xs h-8">
                      Generate Captions
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredItems.map((item) => {
                const folderName = folders.find((f) => f.id === item.folder_id)?.name;
                const isCopied = copiedId === item.id;
                const textToCopy = getCopyableText(item);

                return (
                  <Card key={item.id} className="border-border hover:border-border/80 transition-shadow">
                    <CardHeader className="p-4 pb-2 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-mono uppercase tracking-wide ${
                                item.type === 'hook'
                                  ? 'border-brand/40 text-brand bg-brand-tint/30'
                                  : item.type === 'idea'
                                  ? 'border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10'
                                  : item.type === 'caption'
                                  ? 'border-slate-500/40 text-slate-600 dark:text-slate-300 bg-slate-500/10'
                                  : 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                              }`}
                            >
                              {item.type}
                            </Badge>
                            {folderName && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                <Folder className="size-2.5" />
                                {folderName}
                              </span>
                            )}
                          </div>
                          <h3 className="text-xs font-bold text-foreground truncate" title={item.title}>
                            {item.title}
                          </h3>
                        </div>

                        <div className="flex items-center gap-1 flex-shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleCopy(item.id, textToCopy)}
                            className="size-7 text-muted-foreground hover:text-foreground"
                            title="Copy to clipboard"
                          >
                            {isCopied ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDeleteItem(item.id)}
                            disabled={isPending}
                            className="size-7 text-muted-foreground hover:text-destructive"
                            title="Delete saved item"
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 pt-1 space-y-2">
                      {renderItemContent(item)}
                      <div className="text-[10px] text-muted-foreground font-mono pt-1 border-t border-border/50">
                        Saved on {new Date(item.created_at).toLocaleDateString()}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* 5. Generation History Tab */
        <div className="space-y-3">
          {generations.length === 0 ? (
            <Card className="border-dashed border-2 bg-transparent">
              <CardContent className="p-8 text-center space-y-2">
                <History className="size-8 mx-auto text-muted-foreground/60" />
                <h3 className="text-sm font-semibold text-foreground">No recent AI generations</h3>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  When you generate ideas, captions, or hashtags, your prompt history and generated concepts are logged here.
                </p>
              </CardContent>
            </Card>
          ) : (
            generations.map((gen) => {
              const dateStr = new Date(gen.created_at).toLocaleString();
              const isCopied = copiedId === gen.id;
              const outputJson = JSON.stringify(gen.output, null, 2);

              return (
                <Card key={gen.id} className="border-border p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] font-mono uppercase">
                          {gen.tool}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1 font-mono">
                          <Clock className="size-2.5" />
                          {dateStr}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground font-mono">
                        Prompt input:{' '}
                        <span className="text-foreground">
                          {gen.input.niche || gen.input.topic || 'Custom generation'}{' '}
                          {gen.input.platform && `(${gen.input.platform})`}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCopy(gen.id, outputJson)}
                        className="text-xs h-7 gap-1"
                      >
                        {isCopied ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
                        {isCopied ? 'Copied' : 'Copy Output'}
                      </Button>
                      {!isFree && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isPending || savedHistoryIds.includes(gen.id)}
                          onClick={() => handleSaveHistoryItem(gen)}
                          className="text-xs h-7 gap-1 text-muted-foreground hover:text-brand"
                          title="Save this generation to your collection"
                        >
                          {savedHistoryIds.includes(gen.id) ? (
                            <>
                              <Check className="size-3 text-emerald-500" />
                              Saved
                            </>
                          ) : (
                            <>
                              <Bookmark className="size-3" />
                              Save
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="bg-muted/40 p-3 rounded-lg border border-border text-xs">
                    {gen.tool === 'ideas' && Array.isArray(gen.output?.ideas) && (
                      <div className="space-y-2">
                        <span className="font-semibold text-foreground">Generated Concepts:</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {gen.output.ideas.slice(0, 4).map((idea: any, idx: number) => (
                            <div key={idx} className="p-2 rounded bg-background border border-border/60">
                              <p className="font-medium text-foreground truncate">{idea.title}</p>
                              <p className="text-muted-foreground text-[11px] italic truncate">{idea.hook}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {gen.tool === 'captions' && Array.isArray(gen.output?.captions) && (
                      <div className="space-y-2">
                        <span className="font-semibold text-foreground">Generated Variations:</span>
                        <div className="space-y-1.5">
                          {gen.output.captions.map((cap: any, idx: number) => (
                            <div key={idx} className="p-2 rounded bg-background border border-border/60">
                              <span className="text-[10px] font-bold uppercase text-brand font-mono">
                                {cap.variationType}:
                              </span>{' '}
                              <span className="text-foreground text-[11px] line-clamp-2">{cap.text}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {gen.tool === 'hashtags' && (
                      <div className="space-y-1">
                        <span className="font-semibold text-foreground">Suggested Tags:</span>
                        <p className="text-brand font-mono text-[11px]">
                          {(gen.output.allHashtags || []).join(' ')}
                        </p>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
