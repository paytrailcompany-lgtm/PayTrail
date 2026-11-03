'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import { BrandCard, type BrandData } from './brand-card';
import { BrandDialog } from './brand-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BRAND_CATEGORIES } from '@/lib/validations/brand';
import {
  Building2,
  Search,
  Plus,
} from 'lucide-react';

interface BrandListProps {
  initialBrands: BrandData[];
  currentUserId: string;
}

export function BrandList({ initialBrands, currentUserId }: BrandListProps) {
  const [brands] = useState<BrandData[]>(initialBrands);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [newBrandOpen, setNewBrandOpen] = useState(false);

  const filteredBrands = useMemo(() => {
    return brands.filter((brand) => {
      const matchesSearch =
        brand.name.toLowerCase().includes(search.toLowerCase()) ||
        (brand.website && brand.website.toLowerCase().includes(search.toLowerCase()));

      const matchesCategory =
        selectedCategory === 'all' || brand.category === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [brands, search, selectedCategory]);

  return (
    <div className="space-y-6">
      {/* Search and Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2 max-w-md">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-zinc-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brands by name or domain..."
              className="pl-9 h-9 text-xs"
            />
          </div>

          <div className="relative shrink-0">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 py-1 text-xs text-zinc-700 dark:text-zinc-300 shadow-xs focus:outline-hidden"
              aria-label="Filter by industry category"
            >
              <option value="all">All Industries</option>
              {BRAND_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Button
          onClick={() => setNewBrandOpen(true)}
          className="h-9 px-3.5 text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-xs"
        >
          <Plus className="size-3.5 mr-1.5" />
          Add Brand
        </Button>
      </div>

      {/* Brands Grid */}
      {filteredBrands.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBrands.map((brand) => (
            <BrandCard key={brand.id} brand={brand} currentUserId={currentUserId} />
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 p-12 text-center bg-white/50 dark:bg-zinc-900/30">
          <div className="mx-auto size-12 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 mb-4">
            <Building2 className="size-6 text-zinc-400" />
          </div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {search || selectedCategory !== 'all' ? 'No matching brands found' : 'No brands added yet'}
          </h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1 mb-6">
            {search || selectedCategory !== 'all'
              ? 'Try modifying your search criteria or category filter.'
              : 'Add brands you collaborate with to track contacts, log deals, and direct automated payment follow-ups.'}
          </p>
          <Button
            onClick={() => setNewBrandOpen(true)}
            size="sm"
            className="h-9 px-4 text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Plus className="size-3.5 mr-1.5" />
            Add First Brand
          </Button>
        </div>
      )}

      <BrandDialog open={newBrandOpen} onOpenChange={setNewBrandOpen} />
    </div>
  );
}
