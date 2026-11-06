'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteBrandAction, deleteContactAction } from '@/app/(dashboard)/brands/actions';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertTriangle, Loader2 } from 'lucide-react';

interface DeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: 'brand' | 'contact';
  id: string;
  name: string;
  brandId?: string; // used when deleting a contact
  redirectTo?: string;
}

export function DeleteDialog({
  open,
  onOpenChange,
  type,
  id,
  name,
  brandId,
  redirectTo,
}: DeleteDialogProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);

    const result =
      type === 'brand'
        ? await deleteBrandAction(id)
        : await deleteContactAction(id, brandId);

    setIsDeleting(false);

    if (result.error) {
      setError(result.error);
    } else {
      onOpenChange(false);
      if (redirectTo) {
        router.push(redirectTo);
      } else {
        router.refresh();
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
        <DialogHeader>
          <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
            <AlertTriangle className="size-5" />
            <DialogTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Delete {type === 'brand' ? 'Brand' : 'Contact'}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-zinc-500 pt-1">
            Are you sure you want to delete <strong className="text-zinc-800 dark:text-zinc-200">{name}</strong>?
            {type === 'brand'
              ? ' This will also remove associated contacts. Brands with active deals cannot be removed.'
              : ' Automated follow-ups will no longer be routed to this contact.'}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive" className="py-2 text-xs">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <DialogFooter className="pt-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium touch-manipulation"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isDeleting}
            onClick={handleDelete}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium bg-red-600 hover:bg-red-700 text-white touch-manipulation"
          >
            {isDeleting ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Deleting...
              </>
            ) : (
              'Confirm Delete'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

