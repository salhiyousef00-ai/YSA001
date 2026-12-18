import Link from 'next/link';
import { requireAdmin } from '@/lib/supabase';
import { Badge } from '@/components/Badge';
import { fmtDate } from '@/lib/format';
import { updateComplaint } from '../actions';

const CATEGORY: Record<string, string> = {
  service_quality: 'Qualité du service', delay_absence: 'Retard ou absence', behavior: 'Comportement',
  off_platform_payment: 'Paiement hors app', fraud: 'Fraude / fausse preuve', other: 'Autre',
};
const STATUS: Record<string, { label: string; tone: string }> = {
  new: { label: 'Nouveau', tone: 'disputed' }, in_review: { label: 'En examen', tone: 'pending' },
  resolved: { label: 'Traité', tone: 'verified' }, dismissed: { label: 'Classé', tone: 'cancelled' },
};
// Catégories prioritaires : affichées en premier dans la file
const URGENT = new Set(['fraud', 'behavior', 'off_platform_payment']);

type Row = {
  id: string; mission_id: string; category: string; description: string; status: string; admin_note: string | null; created_at: string;
  reporter_id: string | null; reported_id: string | null;
  reporter: { full_name: string | null; role: string | null } | null; reported: { full_name: string | null; role: string | null } | null;
  missions: { title: string } | null;
};

export default async function Complaints({ searchParams }: { searchParams: Promise<{ status?: string; error?: string }> }) {
  const { status = 'open', error } = await searchParams;
  const { supabase } = await requireAdmin();
  let q = supabase.from('complaints')
    .select('*, reporter:profiles!complaints_reporter_id_fkey(full_name, role), reported:profiles!complaints_reported_id_fkey(full_name, role), missions(title)')
    .order('created_at', { ascending: false }).limit(200);
  q = status === 'open' ? q.in('status', ['new', 'in_review']) : q.in('status', ['resolved', 'dismissed']);
  const { data } = await q;
  const rows = ((data ?? []) as unknown as Row[]).sort((a, b) => Number(URGENT.has(b.category)) - Number(URGENT.has(a.category)));

  // Nombre total de signalements reçus par personne signalée (signal d'abus ou de récidive)
  const ids = [...new Set(rows.map((r) => r.reported_id).filter(Boolean))] as string[];
  const { data: counts } = ids.length ? await supabase.from('complaints').select('reported_id').in('reported_id', ids) : { data: [] };
  const received = (uid: string | null) => (counts ?? []).filter((c: { reported_id: string }) => c.reported_id === uid).length;
  const role = (r: string | null | undefined) => (r === 'provider' ? 'prestataire' : r === 'client' ? 'client' : '—');

  return (
    <div className="stack">
      <h1>Signalements</h1>
      <p className="muted">Réclamations pour mauvais service ou mauvais comportement. La personne signalée n’a pas accès au signalement ; seule votre décision est communiquée à l’auteur.</p>
      <div className="row">
        <Link href="/complaints?status=open" className={`btn ${status === 'open' ? '' : 'btn-secondary'}`}>À traiter</Link>
        <Link href="/complaints?status=closed" className={`btn ${status !== 'open' ? '' : 'btn-secondary'}`}>Clôturés</Link>
      </div>
      {error ? <p className="alert" role="alert">{decodeURIComponent(error)}</p> : null}
      {rows.length === 0 ? <p className="muted">Aucun signalement.</p> : null}
      {rows.map((c) => (
        <div key={c.id} className="card stack">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong>{URGENT.has(c.category) ? '⚠️ ' : ''}{CATEGORY[c.category] ?? c.category}</strong>
            <Badge status={STATUS[c.status]?.tone ?? c.status} label={STATUS[c.status]?.label} />
          </div>
          <p>« {c.description} »</p>
          <p className="muted">
            <strong>{c.reporter?.full_name ?? 'Compte supprimé'}</strong> ({role(c.reporter?.role)}) signale{' '}
            <strong>{c.reported?.full_name ?? 'Compte supprimé'}</strong> ({role(c.reported?.role)}) —{' '}
            {received(c.reported_id)} signalement(s) reçu(s) au total · Mission{' '}
            <Link href={`/missions/${c.mission_id}`}>{c.missions?.title ?? '—'}</Link> · {fmtDate(c.created_at)}
          </p>
          {c.admin_note ? <p className="muted">Note envoyée : {c.admin_note}</p> : null}
          {c.status === 'new' || c.status === 'in_review' ? (
            <form action={updateComplaint} className="stack">
              <input type="hidden" name="complaint" value={c.id} />
              <label>Réponse à l’auteur (obligatoire pour clôturer)<textarea name="note" defaultValue={c.admin_note ?? ''} /></label>
              <div className="row">
                {c.status === 'new' ? <button className="btn btn-secondary" name="status" value="in_review">Passer en examen</button> : null}
                <button className="btn" name="status" value="resolved">Traité</button>
                <button className="btn btn-secondary" name="status" value="dismissed">Classer sans suite</button>
                <Link className="btn btn-danger" href={`/users?q=${encodeURIComponent(c.reported?.full_name ?? '')}`}>Suspendre la personne signalée…</Link>
              </div>
            </form>
          ) : null}
        </div>
      ))}
    </div>
  );
}
