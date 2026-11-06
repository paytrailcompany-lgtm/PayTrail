'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import { BrandCard, type BrandData } from './brand-card';
import { BrandDialog } from './brand-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/empty-state';
import { BRAND_CATEGORIES } from '@/lib/validations/brand';
import {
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
        <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-2.5 w-full sm:max-w-md">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brands by name or domain..."
              className="pl-9 h-11 md:h-10 text-base md:text-xs touch-manipulation"
            />
          </div>

          <div className="relative shrink-0">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-11 md:h-10 rounded-xl border-2 border-border bg-card px-3 py-1 text-base md:text-xs text-foreground shadow-xs focus:outline-hidden touch-manipulation w-full sm:w-auto"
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
          variant="brand"
          size="sm"
          className="w-full sm:w-auto justify-center font-semibold gap-1.5 min-h-[44px] md:min-h-9 h-11 md:h-9 text-base md:text-sm touch-manipulation"
        >
          <Plus className="size-3.5" />
          <span>Add Brand</span>
        </Button>
      </div>

      {/* Brands Grid */}
      {filteredBrands.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
          {filteredBrands.map((brand) => (
            <BrandCard key={brand.id} brand={brand} currentUserId={currentUserId} />
          ))}
        </div>
      ) : (
        /* Empty State with Official Illustration */
        <EmptyState
          card
          preset="brand"
          title={search || selectedCategory !== 'all' ? 'No matching brands found' : 'No brands added yet'}
          description={
            search || selectedCategory !== 'all'
              ? 'Try modifying your search criteria or industry category filter.'
              : 'Add brands you collaborate with to track finance contacts, log deals, and automate payment reminders.'
          }
          action={
            <Button
              onClick={() => setNewBrandOpen(true)}
              variant="brand"
              size="sm"
              className="font-semibold gap-1.5"
            >
              <Plus className="size-3.5" />
              Add First Brand
            </Button>
          }
        />
      )}

      <BrandDialog open={newBrandOpen} onOpenChange={setNewBrandOpen} />
    </div>
  );
}
