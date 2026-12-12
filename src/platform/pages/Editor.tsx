import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layout } from '../Layout.tsx';
import { Link, useParams } from '../router.tsx';
import { useAuth } from '../auth.tsx';
import { deleteAsset, effectiveStatus, getProposal, listAssets, signedAssetUrls, type AssetRow, type ProposalRow } from '../api.ts';
import { ConfigSchema, defaultConfig, pruneMissingAssets, type ProposalConfig } from '../../../supabase/functions/_shared/config.ts';
import { Button, Notice, PageLoader, TextInput, useToast } from '../ui.tsx';
import { PublishDialog } from '../PublishDialog.tsx';
import { PreviewFrame } from '../editor/Preview.tsx';
import { useDraft, type SaveState } from '../editor/useDraft.ts';
import { ContentPanel, LookPanel, MascotPanel, MusicPanel, NamesPanel, PhotosPanel, SectionsPanel, type MediaProps } from '../editor/panels.tsx';

const TABS = [['names', 'Names'], ['content', 'Words'], ['sections', 'Sections'], ['look', 'Look'], ['photos', 'Photos'], ['music', 'Music'], ['mascot', 'Mascot']] as const;
type Tab = (typeof TABS)[number][0];

const SAVE_TEXT: Record<SaveState, string> = { saved: 'All changes saved', dirty: 'Unsaved changes…', saving: 'Saving…', failed: 'Save failed — retrying on next change' };

export function EditorPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [loaded, setLoaded] = useState<{ proposal: ProposalRow; config: ProposalConfig; assets: AssetRow[]; urls: Record<string, string>; invalid: boolean } | 'missing' | null>(null);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      const proposal = await getProposal(id);
      if (!proposal) return alive && setLoaded('missing');
      const assets = await listAssets(id);
      const parsed = ConfigSchema.safeParse(proposal.draft_config);
      const base = parsed.success ? parsed.data : defaultConfig();
      const config = pruneMissingAssets(base, new Set(assets.map((a) => a.id)));
      const urls = await signedAssetUrls(user.id, id, assets);
      if (alive) setLoaded({ proposal, config, assets, urls, invalid: !parsed.success });
    })().catch(() => alive && setLoaded('missing'));
    return () => { alive = false; };
  }, [id, user]);

  if (!loaded) return <Layout><PageLoader label="Opening editor…" /></Layout>;
  if (loaded === 'missing' || !user) return <Layout><Notice tone="error">This proposal could not be found. <Link to="/dashboard">Back to your proposals</Link></Notice></Layout>;
  return <Editor userId={user.id} {...loaded} />;
}

function Editor({ userId, proposal, config: initial, assets: initialAssets, urls: initialUrls, invalid }: { userId: string; proposal: ProposalRow; config: ProposalConfig; assets: AssetRow[]; urls: Record<string, string>; invalid: boolean }) {
  const { config, title, state, update, rename } = useDraft(proposal.id, proposal.title, initial);
  const [tab, setTab] = useState<Tab>('names');
  const [assets, setAssets] = useState(initialAssets);
  const [urls, setUrls] = useState(initialUrls);
  const [publishing, setPublishing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [status, setStatus] = useState(effectiveStatus(proposal));
  const toast = useToast();

  const issues = useMemo(() => {
    const r = ConfigSchema.safeParse(config);
    return r.success ? [] : r.error.issues.slice(0, 5).map((i) => `${i.path.join(' › ')}: ${i.message}`);
  }, [config]);

  const onAssetAdded = useCallback(async (a: AssetRow) => {
    setAssets((list) => [...list, a]);
    const fresh = await signedAssetUrls(userId, proposal.id, [a]);
    setUrls((u) => ({ ...u, ...fresh }));
  }, [userId, proposal.id]);
  const onAssetRemoved = useCallback(async (assetId: string) => {
    try {
      await deleteAsset(assetId);
      setAssets((list) => list.filter((a) => a.id !== assetId));
      // Anything still pointing to it is cleared so the draft never references a missing file.
      update((d) => {
        const gone = `asset:${assetId}`;
        for (const k of ['hero', 'confession', 'letter'] as const) if (d.content[k].image === gone) d.content[k].image = null;
        if (d.background.image === gone) { d.background.image = null; if (d.background.type === 'image') d.background.type = 'default'; }
      });
    } catch (e) { toast((e as Error).message, 'error'); }
  }, [update, toast]);

  const media: MediaProps = { userId, proposalId: proposal.id, assets, urls, onAssetAdded: (a) => void onAssetAdded(a), onAssetRemoved: (a) => void onAssetRemoved(a) };
  const props = { cfg: config, update };

  return (
    <Layout wide>
      <div className="editor-head">
        <input className="title-input" aria-label="Proposal title" value={title} maxLength={80} onChange={(e) => rename(e.target.value)} />
        <span className={`save-state save-state--${state}`} role="status">{SAVE_TEXT[state]}</span>
        <Link to="/dashboard" className="btn btn--ghost">Close</Link>
        <Button variant="secondary" className="only-small" onClick={() => setShowPreview((v) => !v)}>{showPreview ? 'Edit' : 'Preview'}</Button>
        <Button disabled={issues.length > 0 || state === 'saving'} onClick={() => setPublishing(true)}>{status === 'published' ? 'Republish' : 'Publish'}</Button>
      </div>
      {invalid ? <Notice tone="warn">This draft had invalid content, so defaults were restored where needed.</Notice> : null}
      {issues.length ? <Notice tone="error">Fix these before publishing:<ul>{issues.map((i) => <li key={i}>{i}</li>)}</ul></Notice> : null}
      <div className={showPreview ? 'editor editor--show-preview' : 'editor'}>
        <section className="editor__controls" aria-label="Editor">
          <div className="tabs" role="tablist">
            {TABS.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'tab is-on' : 'tab'} onClick={() => setTab(k)}>{label}</button>)}
          </div>
          {tab === 'names' ? <NamesPanel {...props} /> : null}
          {tab === 'content' ? <ContentPanel {...props} /> : null}
          {tab === 'sections' ? <SectionsPanel {...props} /> : null}
          {tab === 'look' ? <LookPanel {...props} media={media} /> : null}
          {tab === 'photos' ? <PhotosPanel {...props} media={media} /> : null}
          {tab === 'music' ? <MusicPanel {...props} media={media} /> : null}
          {tab === 'mascot' ? <MascotPanel {...props} /> : null}
        </section>
        <aside className="editor__preview" aria-label="Live preview">
          <PreviewFrame config={config} assetUrls={urls} />
        </aside>
      </div>
      {publishing ? <PublishDialog proposalId={proposal.id} republish={status !== 'draft'} onClose={() => setPublishing(false)} onPublished={() => setStatus('published')} /> : null}
    </Layout>
  );
}
