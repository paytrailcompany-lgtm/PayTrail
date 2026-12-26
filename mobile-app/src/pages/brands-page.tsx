import * as React from 'react';
import { Link } from 'react-router-dom';
import { Building2, Loader2, Plus, Search, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatINR } from '@/lib/utils';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import { createBrand, fetchBrands, type BrandRow } from '@mobile/lib/queries';
import {
  EmptyState,
  ErrorBanner,
  Field,
  LoadingState,
  SuccessBanner,
} from '@mobile/components/ui-helpers';

type BrandSummary = BrandRow & {
  dealCount: number;
  totalValuePaise: number;
  contactCount: number;
  hasFinanceContact: boolean;
};

export function BrandsPage() {
  const { user } = useAuth();
  const [brands, setBrands] = React.useState<BrandSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState('');

  const [showAdd, setShowAdd] = React.useState(false);
  const [name, setName] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [website, setWebsite] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setLoading(true);
    setError(null);
    try {
      setBrands(await fetchBrands(supabase, user.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load brands.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !user || !name.trim()) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await createBrand(supabase, user.id, { name, category, website });
      setName('');
      setCategory('');
      setWebsite('');
      setShowAdd(false);
      setNotice('Brand added.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add brand.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return brands;
    return brands.filter(
      (b) => b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q)
    );
  }, [brands, query]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Brands</h1>
        <Button type="button" variant="brand" size="sm" onClick={() => setShowAdd((p) => !p)}>
          <Plus className="size-4" />
          {showAdd ? 'Close' : 'Add brand'}
        </Button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {notice && <SuccessBanner message={notice} />}

      {showAdd && (
        <Card variant="neo" className="p-4">
          <form onSubmit={handleAdd} className="space-y-3">
            <Field label="Brand name" required>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mamaearth"
                required
              />
            </Field>
            <Field label="Category">
              <Input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Skincare, Tech, Fashion…"
              />
            </Field>
            <Field label="Website (optional)">
              <Input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
              />
            </Field>
            <Button type="submit" variant="brand" size="default" className="w-full" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              Save brand
            </Button>
          </form>
        </Card>
      )}

      <div className="relative">
        <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          placeholder="Search brands…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {loading ? (
        <LoadingState label="Loading brands…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={brands.length === 0 ? 'No brands yet' : 'No matching brands'}
          description="Add sponsors and keep their finance and marketing contacts in one place."
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((brand) => (
            <Link key={brand.id} to={`/brands/${brand.id}`} className="block">
              <Card className="p-4 gap-2 active:scale-[0.99] transition-transform">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{brand.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{brand.category}</p>
                  </div>
                  <p className="font-display text-sm font-bold tabular-nums shrink-0">
                    {formatINR(brand.totalValuePaise)}
                  </p>
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3" />
                    {brand.contactCount} contact{brand.contactCount === 1 ? '' : 's'} · {brand.dealCount} deal{brand.dealCount === 1 ? '' : 's'}
                  </span>
                  {brand.dealCount > 0 && !brand.hasFinanceContact && (
                    <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-700 dark:text-amber-300">
                      No finance contact
                    </Badge>
                  )}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
