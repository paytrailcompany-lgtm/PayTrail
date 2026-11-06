'use client';

import React, { useState, useTransition } from 'react';
import {
  FileEdit,
  Sparkles,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  BookOpen,
  Anchor,
  Edit2,
  Trash2,
} from 'lucide-react';
import { saveStudioGuideAction, saveStudioHookAction } from '@/app/(admin)/admin/actions-platform';
import { useRouter } from 'next/navigation';

export interface GuideRecord {
  id: string;
  slug: string;
  title: string;
  topic: string;
  summary: string;
  body: string;
  read_time_mins: number;
  tier_required: 'free' | 'basic' | 'pro';
  status: 'draft' | 'published' | 'archived';
  sort_order: number;
}

export interface HookRecord {
  id: string;
  text: string;
  is_template: boolean;
  niche: string;
  platform: string;
  goal: string;
  style: string;
  tier_required: 'free' | 'basic' | 'pro';
  status: 'draft' | 'published' | 'archived';
}

interface ContentManagerViewProps {
  initialGuides: GuideRecord[];
  initialHooks: HookRecord[];
}

export function ContentManagerView({
  initialGuides,
  initialHooks,
}: ContentManagerViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'guides' | 'hooks'>('guides');
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Guide Modal State
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [editingGuide, setEditingGuide] = useState<Partial<GuideRecord> | null>(null);

  // Hook Modal State
  const [hookModalOpen, setHookModalOpen] = useState(false);
  const [editingHook, setEditingHook] = useState<Partial<HookRecord> | null>(null);

  // Save Guide Handler
  const handleSaveGuide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGuide?.title || !editingGuide?.slug || !editingGuide?.body) {
      setErrorMsg('Please complete all required fields.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await saveStudioGuideAction({
        id: editingGuide.id,
        slug: editingGuide.slug!,
        title: editingGuide.title!,
        topic: editingGuide.topic || 'hooks',
        summary: editingGuide.summary || '',
        body: editingGuide.body!,
        read_time_mins: Number(editingGuide.read_time_mins) || 5,
        tier_required: (editingGuide.tier_required as 'free' | 'basic' | 'pro') || 'free',
        status: (editingGuide.status as 'draft' | 'published' | 'archived') || 'published',
        sort_order: Number(editingGuide.sort_order) || 0,
      });

      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg(`Guide "${editingGuide.title}" saved successfully.`);
        setGuideModalOpen(false);
        setEditingGuide(null);
        router.refresh();
      }
    });
  };

  // Save Hook Handler
  const handleSaveHook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHook?.text) {
      setErrorMsg('Hook text is required.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await saveStudioHookAction({
        id: editingHook.id,
        text: editingHook.text!,
        is_template: editingHook.is_template ?? false,
        niche: editingHook.niche || 'general',
        platform: editingHook.platform || 'all',
        goal: editingHook.goal || 'views',
        style: editingHook.style || 'bold_claim',
        tier_required: (editingHook.tier_required as 'free' | 'basic' | 'pro') || 'free',
        status: (editingHook.status as 'draft' | 'published' | 'archived') || 'published',
      });

      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSuccessMsg('Hook template saved successfully.');
        setHookModalOpen(false);
        setEditingHook(null);
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Alert Notices */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-950/60 border border-red-800 text-xs text-red-200 flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-200 flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Tabs & New Item Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-2 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
          <button
            onClick={() => setActiveTab('guides')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'guides'
                ? 'bg-[#FF5A1F] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Viral Guides ({initialGuides.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('hooks')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'hooks'
                ? 'bg-[#FF5A1F] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Anchor className="w-3.5 h-3.5" />
            <span>Hook Templates ({initialHooks.length})</span>
          </button>
        </div>

        {activeTab === 'guides' ? (
          <button
            onClick={() => {
              setEditingGuide({
                slug: '',
                title: '',
                topic: 'hooks',
                summary: '',
                body: '',
                read_time_mins: 5,
                tier_required: 'free',
                status: 'published',
                sort_order: (initialGuides.length || 0) + 1,
              });
              setGuideModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-[#FF5A1F] hover:bg-[#E04D15] text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Guide</span>
          </button>
        ) : (
          <button
            onClick={() => {
              setEditingHook({
                text: '',
                is_template: false,
                niche: 'general',
                platform: 'all',
                goal: 'views',
                style: 'bold_claim',
                tier_required: 'free',
                status: 'published',
              });
              setHookModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-[#FF5A1F] hover:bg-[#E04D15] text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Hook</span>
          </button>
        )}
      </div>

      {/* Guides Table */}
      {activeTab === 'guides' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400 font-medium uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Title / Slug</th>
                  <th className="px-5 py-3.5">Topic</th>
                  <th className="px-5 py-3.5">Tier</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Read Time</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 font-sans text-zinc-300">
                {initialGuides.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-zinc-500">
                      No guides stored in database yet.
                    </td>
                  </tr>
                ) : (
                  initialGuides.map((g) => (
                    <tr key={g.id || g.slug} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-zinc-100">{g.title}</div>
                        <div className="text-[11px] font-mono text-zinc-500">/studio/guide/{g.slug}</div>
                      </td>
                      <td className="px-5 py-4 capitalize text-zinc-400">
                        {g.topic}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          g.tier_required === 'pro'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : g.tier_required === 'basic'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}>
                          {g.tier_required}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          g.status === 'published'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}>
                          {g.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono text-zinc-400">
                        {g.read_time_mins} mins
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => {
                            setEditingGuide(g);
                            setGuideModalOpen(true);
                          }}
                          className="text-[#FF5A1F] hover:underline font-medium inline-flex items-center space-x-1"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Hooks Table */}
      {activeTab === 'hooks' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400 font-medium uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Hook Content</th>
                  <th className="px-5 py-3.5">Niche</th>
                  <th className="px-5 py-3.5">Platform</th>
                  <th className="px-5 py-3.5">Style</th>
                  <th className="px-5 py-3.5">Tier</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 font-sans text-zinc-300">
                {initialHooks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-zinc-500">
                      No hooks stored in database yet.
                    </td>
                  </tr>
                ) : (
                  initialHooks.map((h) => (
                    <tr key={h.id} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="px-5 py-4 max-w-md font-medium text-zinc-200">
                        {h.text}
                      </td>
                      <td className="px-5 py-4 capitalize text-zinc-400">
                        {h.niche}
                      </td>
                      <td className="px-5 py-4 capitalize text-zinc-400">
                        {h.platform}
                      </td>
                      <td className="px-5 py-4 capitalize text-zinc-400">
                        {h.style.replace('_', ' ')}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          h.tier_required === 'pro'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : h.tier_required === 'basic'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}>
                          {h.tier_required}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => {
                            setEditingHook(h);
                            setHookModalOpen(true);
                          }}
                          className="text-[#FF5A1F] hover:underline font-medium inline-flex items-center space-x-1"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Guide Edit / Create Modal */}
      {guideModalOpen && editingGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4 my-8">
            <h3 className="text-base font-semibold text-zinc-100">
              {editingGuide.id ? 'Edit Viral Guide' : 'Create New Guide'}
            </h3>

            <form onSubmit={handleSaveGuide} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Title</label>
                  <input
                    value={editingGuide.title || ''}
                    onChange={(e) => setEditingGuide({ ...editingGuide, title: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Slug (URL identifier)</label>
                  <input
                    value={editingGuide.slug || ''}
                    onChange={(e) => setEditingGuide({ ...editingGuide, slug: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 font-mono focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Topic</label>
                  <select
                    value={editingGuide.topic || 'hooks'}
                    onChange={(e) => setEditingGuide({ ...editingGuide, topic: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 focus:outline-none"
                  >
                    <option value="hooks">Hooks</option>
                    <option value="retention">Retention</option>
                    <option value="formats">Formats</option>
                    <option value="consistency">Consistency</option>
                    <option value="repurposing">Repurposing</option>
                    <option value="brand_deals">Brand Deals</option>
                    <option value="analytics">Analytics</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Tier Required</label>
                  <select
                    value={editingGuide.tier_required || 'free'}
                    onChange={(e) =>
                      setEditingGuide({
                        ...editingGuide,
                        tier_required: e.target.value as 'free' | 'basic' | 'pro',
                      })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 focus:outline-none"
                  >
                    <option value="free">Free</option>
                    <option value="basic">Basic</option>
                    <option value="pro">Pro</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Status</label>
                  <select
                    value={editingGuide.status || 'published'}
                    onChange={(e) =>
                      setEditingGuide({
                        ...editingGuide,
                        status: e.target.value as 'draft' | 'published' | 'archived',
                      })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 focus:outline-none"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-zinc-400 font-medium">Summary (1-2 sentences)</label>
                <input
                  value={editingGuide.summary || ''}
                  onChange={(e) => setEditingGuide({ ...editingGuide, summary: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-zinc-400 font-medium">Body Content (Markdown)</label>
                <textarea
                  value={editingGuide.body || ''}
                  onChange={(e) => setEditingGuide({ ...editingGuide, body: e.target.value })}
                  rows={8}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-zinc-100 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
                  required
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGuideModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#FF5A1F] hover:bg-[#E04D15] text-white flex items-center space-x-1.5"
                >
                  {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Guide</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hook Edit / Create Modal */}
      {hookModalOpen && editingHook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-semibold text-zinc-100">
              {editingHook.id ? 'Edit Hook Template' : 'Create New Hook'}
            </h3>

            <form onSubmit={handleSaveHook} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="text-zinc-400 font-medium">Hook Text / Template</label>
                <textarea
                  value={editingHook.text || ''}
                  onChange={(e) => setEditingHook({ ...editingHook, text: e.target.value })}
                  rows={3}
                  placeholder="e.g. Stop sending UPI QR codes directly in WhatsApp messages—here is why."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-[#FF5A1F]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Niche</label>
                  <select
                    value={editingHook.niche || 'general'}
                    onChange={(e) => setEditingHook({ ...editingHook, niche: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 focus:outline-none"
                  >
                    <option value="general">General</option>
                    <option value="tech">Tech</option>
                    <option value="finance">Finance</option>
                    <option value="lifestyle">Lifestyle</option>
                    <option value="career">Career</option>
                    <option value="fitness">Fitness</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Platform</label>
                  <select
                    value={editingHook.platform || 'all'}
                    onChange={(e) => setEditingHook({ ...editingHook, platform: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 focus:outline-none"
                  >
                    <option value="all">All</option>
                    <option value="reels">Reels</option>
                    <option value="shorts">Shorts</option>
                    <option value="youtube">YouTube</option>
                    <option value="x">X / Twitter</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Style</label>
                  <select
                    value={editingHook.style || 'bold_claim'}
                    onChange={(e) => setEditingHook({ ...editingHook, style: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 focus:outline-none"
                  >
                    <option value="bold_claim">Bold Claim</option>
                    <option value="question">Question</option>
                    <option value="story">Story</option>
                    <option value="curiosity_gap">Curiosity Gap</option>
                    <option value="contrarian">Contrarian</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Tier Required</label>
                  <select
                    value={editingHook.tier_required || 'free'}
                    onChange={(e) =>
                      setEditingHook({
                        ...editingHook,
                        tier_required: e.target.value as 'free' | 'basic' | 'pro',
                      })
                    }
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-100 focus:outline-none"
                  >
                    <option value="free">Free</option>
                    <option value="basic">Basic</option>
                    <option value="pro">Pro</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setHookModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#FF5A1F] hover:bg-[#E04D15] text-white flex items-center space-x-1.5"
                >
                  {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Hook</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
