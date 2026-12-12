import { useCallback, useEffect, useState } from 'react';
import { Layout } from '../Layout.tsx';
import { Link, useNavigate } from '../router.tsx';
import { createProposal, deleteProposal, duplicateProposal, effectiveStatus, listProposals, revokeProposal, type ProposalRow } from '../api.ts';
import { Button, ConfirmDialog, EmptyState, Notice, Skeleton, StatusBadge, useToast } from '../ui.tsx';
import { PublishDialog } from '../PublishDialog.tsx';

function remaining(expiresAt: string | null): string {
  if (!expiresAt) return '';
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return 'expired';
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m left` : `${m}m left`;
}

export function Dashboard() {
  const [items, setItems] = useState<ProposalRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'delete' | 'revoke'; p: ProposalRow } | null>(null);
  const [publishing, setPublishing] = useState<ProposalRow | null>(null);
  const [, tick] = useState(0);
  const navigate = useNavigate();
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      setItems(await listProposals());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const t = window.setInterval(() => tick((n) => n + 1), 30000); return () => window.clearInterval(t); }, []);

  const create = async () => {
    setBusyId('new');
    try {
      const p = await createProposal('My proposal');
      navigate(`/editor/${p.id}`);
    } catch (e) {
      toast((e as Error).message, 'error');
      setBusyId(null);
    }
  };
  const duplicate = async (p: ProposalRow) => {
    setBusyId(p.id);
    try { await duplicateProposal(p); toast('Duplicated (photos and music are not copied).', 'ok'); await load(); }
    catch (e) { toast((e as Error).message, 'error'); }
    setBusyId(null);
  };
  const runConfirm = async () => {
    if (!confirm) return;
    setBusyId(confirm.p.id);
    try {
      if (confirm.kind === 'delete') await deleteProposal(confirm.p.id);
      else await revokeProposal(confirm.p.id);
      toast(confirm.kind === 'delete' ? 'Proposal deleted.' : 'Link revoked.', 'ok');
      await load();
    } catch (e) { toast((e as Error).message, 'error'); }
    setBusyId(null);
    setConfirm(null);
  };

  const counts = (items ?? []).reduce((a, p) => { const s = effectiveStatus(p); a[s] = (a[s] ?? 0) + 1; return a; }, {} as Record<string, number>);

  return (
    <Layout wide>
      <div className="page-head">
        <h1>My proposals</h1>
        <Button busy={busyId === 'new'} onClick={create}>+ New proposal</Button>
      </div>
      {error ? <Notice tone="error">{error} <button className="linklike" onClick={load}>Retry</button></Notice> : null}
      {items ? (
        <p className="counts">{items.length} total · {counts.draft ?? 0} drafts · {counts.published ?? 0} live · {counts.expired ?? 0} expired</p>
      ) : null}
      {!items && !error ? <div className="grid"><Skeleton /><Skeleton /><Skeleton /></div> : null}
      {items && items.length === 0 ? (
        <EmptyState title="No proposals yet" action={<Button onClick={create}>Create your first proposal</Button>}>Start from the classic template and make it yours.</EmptyState>
      ) : null}
      <div className="grid">
        {(items ?? []).map((p) => {
          const status = effectiveStatus(p);
          const live = status === 'published';
          return (
            <article key={p.id} className="card proposal-card">
              <header><h2>{p.title}</h2><StatusBadge status={live ? 'live' : status} /></header>
              <p className="meta">Edited {new Date(p.updated_at).toLocaleString()}{live ? ` · ${remaining(p.expires_at)}` : ''}</p>
              <div className="actions">
                <Link to={`/editor/${p.id}`} className="btn btn--secondary">Edit</Link>
                <Link to={`/preview/${p.id}`} className="btn btn--ghost">Preview</Link>
                <Button variant="ghost" onClick={() => setPublishing(p)}>{live ? 'Republish' : status === 'draft' ? 'Publish' : 'Publish again'}</Button>
                {live ? <Button variant="ghost" onClick={() => setConfirm({ kind: 'revoke', p })}>Revoke</Button> : null}
                <Button variant="ghost" busy={busyId === p.id} onClick={() => duplicate(p)}>Duplicate</Button>
                <Button variant="ghost" onClick={() => setConfirm({ kind: 'delete', p })}>Delete</Button>
              </div>
              {live ? <p className="fineprint">The link itself is shown only when you publish. Republish for a fresh one.</p> : null}
            </article>
          );
        })}
      </div>
      {confirm ? (
        <ConfirmDialog
          danger
          title={confirm.kind === 'delete' ? 'Delete this proposal?' : 'Revoke the link?'}
          message={confirm.kind === 'delete' ? 'The draft, any live link and all uploaded files will be permanently deleted.' : 'The link stops working immediately and its uploaded files are cleaned up.'}
          confirmLabel={confirm.kind === 'delete' ? 'Delete' : 'Revoke'}
          busy={busyId === confirm.p.id}
          onConfirm={runConfirm}
          onCancel={() => setConfirm(null)}
        />
      ) : null}
      {publishing ? <PublishDialog proposalId={publishing.id} republish={effectiveStatus(publishing) !== 'draft'} onClose={() => setPublishing(null)} onPublished={load} /> : null}
    </Layout>
  );
}
