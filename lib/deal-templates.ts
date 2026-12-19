export interface DealTemplate {
  id: 'reel' | 'youtube_integration' | 'ugc_pack' | 'story_set';
  name: string;
  defaultDeliverables: string;
  defaultPaymentTermsDays: number;
  defaultMilestoneSplit: { label: string; percent: number }[];
  usageRightsNote: string;
}

export const DEAL_TEMPLATES: DealTemplate[] = [
  {
    id: 'reel',
    name: 'Instagram Reel Campaign',
    defaultDeliverables: '1x 45-60s Instagram Reel (Collab) + 2x Story frames with link',
    defaultPaymentTermsDays: 15,
    defaultMilestoneSplit: [
      { label: 'Advance (Before Shoot)', percent: 50 },
      { label: 'Balance (On Live Reel)', percent: 50 },
    ],
    usageRightsNote: 'Organic usage on creator handle; paid whitelisting billed separately.',
  },
  {
    id: 'youtube_integration',
    name: 'YouTube Integration',
    defaultDeliverables: '1x 60-90s Mid-roll Integration + Pinned Comment Link + 1x Short cutdown',
    defaultPaymentTermsDays: 30,
    defaultMilestoneSplit: [
      { label: 'Advance (Script Lock)', percent: 40 },
      { label: 'Final (Video Live)', percent: 60 },
    ],
    usageRightsNote: '30-day organic exclusivity in same brand category.',
  },
  {
    id: 'ugc_pack',
    name: 'UGC Video Pack',
    defaultDeliverables: '3x Raw + Edited Vertical UGC Videos (15-30s) with 2 hook variations each',
    defaultPaymentTermsDays: 15,
    defaultMilestoneSplit: [
      { label: 'Advance (Brief Confirmation)', percent: 50 },
      { label: 'Final (Asset Handover)', percent: 50 },
    ],
    usageRightsNote: '90-day digital ad usage rights included.',
  },
  {
    id: 'story_set',
    name: 'Instagram Story Set',
    defaultDeliverables: '3-5x Sequential Instagram Stories with link sticker & brand tag',
    defaultPaymentTermsDays: 7,
    defaultMilestoneSplit: [
      { label: 'Full Payment (Advance)', percent: 100 },
    ],
    usageRightsNote: '24-hour story live window; reshare permitted on brand handle.',
  },
];

export function getDealTemplateById(id: DealTemplate['id']): DealTemplate | undefined {
  return DEAL_TEMPLATES.find((t) => t.id === id);
}
