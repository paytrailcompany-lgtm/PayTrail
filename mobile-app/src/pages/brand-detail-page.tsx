import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExternalLink, Loader2, Mail, Phone, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatDate, formatINR } from '@/lib/utils';
import type { ContactRole } from '@/lib/types/database';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import {
  createContact,
  type BrandRow,
  type ContactRow,
  type DealRow,
} from '@mobile/lib/queries';
import {
  BackHeader,
  ErrorBanner,
  Field,
  LoadingState,
  StatusBadge,
  SuccessBanner,
} from '@mobile/components/ui-helpers';

const ROLES: ContactRole[] = ['finance', 'marketing', 'agency', 'manager'];

export function BrandDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [brand, setBrand] = React.useState<BrandRow | null>(null);
  const [contacts, setContacts] = React.useState<ContactRow[]>([]);
  const [deals, setDeals] = React.useState<DealRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [showAdd, setShowAdd] = React.useState(false);
  const [cName, setCName] = React.useState('');
  const [cEmail, setCEmail] = React.useState('');
  const [cPhone, setCPhone] = React.useState('');
  const [cRole, setCRole] = React.useState<ContactRole>('finance');
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [bRes, cRes, dRes] = await Promise.all([
        supabase.from('brands').select('*').eq('id', id).maybeSingle(),
        supabase
          .from('contacts')
          .select('*')
          .eq('brand_id', id)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('deals')
          .select('*')
          .eq('brand_id', id)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
      ]);
      if (bRes.error) throw new Error(bRes.error.message);
      if (cRes.error) throw new Error(cRes.error.message);
      if (dRes.error) throw new Error(dRes.error.message);
      setBrand(bRes.data as BrandRow | null);
      setContacts((cRes.data || []) as ContactRow[]);
      setDeals((dRes.data || []) as DealRow[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load brand.');
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !user || !id) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await createContact(supabase, user.id, {
        brandId: id,
        name: cName,
        email: cEmail,
        phone: cPhone,
        role: cRole,
      });
      setCName('');
      setCEmail('');
      setCPhone('');
      setShowAdd(false);
      setNotice('Contact added.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add contact.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteContact = async (contactId: string) => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    if (!window.confirm('Remove this contact?')) return;
    try {
      const { error: delErr } = await supabase
        .from('contacts')
        .delete()
        .eq('id', contactId)
        .eq('user_id', user.id);
      if (delErr) throw new Error(delErr.message);
      setContacts((prev) => prev.filter((c) => c.id !== contactId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete contact.');
    }
  };

  if (loading) return <LoadingState label="Loading brand…" />;
  if (!brand) {
    return (
      <div className="space-y-4">
        <BackHeader title="Brand" fallbackTo="/brands" />
        <ErrorBanner message={error || 'Brand not found.'} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <BackHeader title={brand.name} subtitle={brand.category} fallbackTo="/brands" />

      {error && <ErrorBanner message={error} />}
      {notice && <SuccessBanner message={notice} />}

      {brand.website && (
        <Card className="p-4">
          <a
            href={brand.website}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-brand-dark dark:text-brand inline-flex items-center gap-1.5 break-all"
          >
            <ExternalLink className="size-4 shrink-0" />
            {brand.website}
          </a>
        </Card>
      )}

      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold">Contacts</h2>
          <Button type="button" variant="neo" size="xs" onClick={() => setShowAdd((p) => !p)}>
            <Plus className="size-3.5" />
            {showAdd ? 'Close' : 'Add contact'}
          </Button>
        </div>

        {showAdd && (
          <Card variant="neo" className="p-4">
            <form onSubmit={handleAddContact} className="space-y-3">
              <Field label="Name" required>
                <Input value={cName} onChange={(e) => setCName(e.target.value)} required />
              </Field>
              <Field label="Role">
                <select
                  value={cRole}
                  onChange={(e) => setCRole(e.target.value as ContactRole)}
                  className="h-11 min-h-[44px] w-full rounded-lg border border-input bg-card px-3 text-sm capitalize"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Email" required>
                <Input
                  type="email"
                  inputMode="email"
                  value={cEmail}
                  onChange={(e) => setCEmail(e.target.value)}
                  required
                />
              </Field>
              <Field label="Phone (optional)">
                <Input
                  type="tel"
                  inputMode="tel"
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                />
              </Field>
              <Button type="submit" variant="brand" size="default" className="w-full" disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                Save contact
              </Button>
            </form>
          </Card>
        )}

        {contacts.length === 0 ? (
          <Card variant="flat" className="p-4 text-xs text-muted-foreground">
            No contacts saved yet. Add a finance contact to track payment follow-ups.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {contacts.map((c) => (
              <Card key={c.id} className="p-4 gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{c.name}</p>
                    <Badge variant="outline" className="text-[10px] capitalize mt-1">
                      {c.role}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteContact(c.id)}
                    aria-label="Delete contact"
                    className="size-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={`mailto:${c.email}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-secondary text-foreground"
                  >
                    <Mail className="size-3.5" />
                    {c.email}
                  </a>
                  {c.phone && (
                    <a
                      href={`tel:${c.phone.replace(/[\s-]/g, '')}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-secondary text-foreground"
                    >
                      <Phone className="size-3.5" />
                      {c.phone}
                    </a>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2.5">
        <h2 className="font-display text-base font-bold">Deals ({deals.length})</h2>
        {deals.length === 0 ? (
          <Card variant="flat" className="p-4 text-xs text-muted-foreground">
            No deals logged with this brand yet.
          </Card>
        ) : (
          deals.map((d) => (
            <Link key={d.id} to={`/deals/${d.id}`} className="block">
              <Card className="p-4 flex-row items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{d.campaign_name}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(d.deal_date)}</p>
                </div>
                <div className="text-right space-y-1 shrink-0">
                  <p className="font-display text-sm font-bold tabular-nums">
                    {formatINR(d.total_amount_paise)}
                  </p>
                  <StatusBadge status={d.status} />
                </div>
              </Card>
            </Link>
          ))
        )}
      </section>
    </div>
  );
}
