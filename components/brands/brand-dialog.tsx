'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrandAction, updateBrandAction } from '@/app/(dashboard)/brands/actions';
import { BRAND_CATEGORIES, type BrandCategory } from '@/lib/validations/brand';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2 } from 'lucide-react';

interface BrandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brand?: {
    id: string;
    name: string;
    category: string;
    website: string | null;
  } | null;
}

function BrandForm({
  brand,
  onSuccess,
  onCancel,
}: {
  brand?: BrandDialogProps['brand'];
  onSuccess: (newBrandId?: string) => void;
  onCancel: () => void;
}) {
  const isEditing = !!brand;
  const [name, setName] = useState(brand?.name || '');
  const [category, setCategory] = useState<BrandCategory>(
    (brand?.category as BrandCategory) || 'D2C & Consumer Goods'
  );
  const [website, setWebsite] = useState(brand?.website || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const formData = new FormData();
    formData.append('name', name);
    formData.append('category', category);
    formData.append('website', website);

    const result = isEditing
      ? await updateBrandAction(brand.id, formData)
      : await createBrandAction(formData);

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
    } else {
      onSuccess(result.brandId);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 py-2">
      {error && (
        <Alert variant="destructive" className="py-2 text-xs">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="brand-name" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Brand Name <span className="text-red-500">*</span>
        </Label>
        <Input
          id="brand-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Nykaa, CRED, Mamaearth"
          required
          className="h-11 md:h-9 text-base md:text-xs touch-manipulation"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="brand-category" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Industry Category <span className="text-red-500">*</span>
        </Label>
        <select
          id="brand-category"
          value={category}
          onChange={(e) => setCategory(e.target.value as BrandCategory)}
          className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-1 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-xs focus:outline-hidden focus:ring-1 focus:ring-zinc-400 touch-manipulation"
        >
          {BRAND_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="brand-website" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Website (Optional)
        </Label>
        <Input
          id="brand-website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          placeholder="e.g. brand.in or www.brand.com"
          className="h-11 md:h-9 text-base md:text-xs touch-manipulation"
        />
      </div>

      <DialogFooter className="pt-2 gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium touch-manipulation"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isSubmitting}
          className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 touch-manipulation"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              Saving...
            </>
          ) : isEditing ? (
            'Save Changes'
          ) : (
            'Add Brand'
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function BrandDialog({ open, onOpenChange, brand }: BrandDialogProps) {
  const router = useRouter();
  const isEditing = !!brand;

  const handleSuccess = (newBrandId?: string) => {
    onOpenChange(false);
    router.refresh();
    if (!isEditing && newBrandId) {
      router.push(`/brands/${newBrandId}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {isEditing ? 'Edit Brand' : 'Add New Brand'}
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">
            {isEditing
              ? 'Update brand profile information and industry categorization.'
              : 'Add a sponsor or brand partner to manage deals and contacts.'}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <BrandForm
            key={brand?.id ?? 'new-brand'}
            brand={brand}
            onSuccess={handleSuccess}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
