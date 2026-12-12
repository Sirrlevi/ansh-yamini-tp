import { useEffect, useState } from 'react';
import { Layout } from '../Layout.tsx';
import { Link, useParams } from '../router.tsx';
import { useAuth } from '../auth.tsx';
import { getProposal, listAssets, signedAssetUrls } from '../api.ts';
import { ConfigSchema, defaultConfig, type ProposalConfig } from '../../../supabase/functions/_shared/config.ts';
import { PageLoader, Notice, Button } from '../ui.tsx';
import { PreviewFrame } from '../editor/Preview.tsx';

export function PreviewPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [state, setState] = useState<{ cfg: ProposalConfig; urls: Record<string, string> } | 'missing' | null>(null);
  const [device, setDevice] = useState<'phone' | 'desktop'>('phone');
  const [key, setKey] = useState(0);
  useEffect(() => {
    if (!user) return;
    (async () => {
      const p = await getProposal(id);
      if (!p) return setState('missing');
      const parsed = ConfigSchema.safeParse(p.draft_config);
      const assets = await listAssets(id);
      setState({ cfg: parsed.success ? parsed.data : defaultConfig(), urls: await signedAssetUrls(user.id, id, assets) });
    })().catch(() => setState('missing'));
  }, [id, user]);
  if (!state) return <Layout><PageLoader label="Loading preview…" /></Layout>;
  if (state === 'missing') return <Layout><Notice tone="error">Proposal not found.</Notice></Layout>;
  return (
    <Layout wide>
      <div className="page-head">
        <h1>Preview</h1>
        <div className="actions">
          <Button variant={device === 'phone' ? 'secondary' : 'ghost'} onClick={() => setDevice('phone')}>Phone</Button>
          <Button variant={device === 'desktop' ? 'secondary' : 'ghost'} onClick={() => setDevice('desktop')}>Desktop</Button>
          <Button variant="ghost" onClick={() => setKey((k) => k + 1)}>Restart</Button>
          <Link to={`/editor/${id}`} className="btn btn--primary">Back to editor</Link>
        </div>
      </div>
      <PreviewFrame config={state.cfg} assetUrls={state.urls} device={device} reloadKey={key} />
    </Layout>
  );
}
