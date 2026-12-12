import { useEffect, useRef, useState } from 'react';
import type { ProposalConfig } from '../../../supabase/functions/_shared/config.ts';

/** Same-origin iframe running the real public renderer. Config is pushed via postMessage; nothing is published. */
export function PreviewFrame({ config, assetUrls, device = 'phone', reloadKey = 0 }: { config: ProposalConfig; assetUrls: Record<string, string>; device?: 'phone' | 'desktop'; reloadKey?: number }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const latest = useRef({ config, assetUrls });
  latest.current = { config, assetUrls };

  const send = () => {
    if (ready.current) ref.current?.contentWindow?.postMessage({ type: 'config', config: latest.current.config, assetUrls: latest.current.assetUrls }, window.location.origin);
  };
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== ref.current?.contentWindow) return;
      if (e.data?.type === 'ready') { ready.current = true; send(); }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);
  // The public renderer builds the story once per page load, so a change is shown by remounting the iframe
  // (debounced, and only when the content really changed). It restarts at the first slide, which is intended.
  const [rev, setRev] = useState(0);
  const signature = JSON.stringify([config, assetUrls]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = window.setTimeout(() => setRev((n) => n + 1), 900);
    return () => window.clearTimeout(t);
  }, [signature]);
  useEffect(() => { ready.current = false; }, [reloadKey, rev]);

  return (
    <iframe
      key={`${reloadKey}-${rev}`}
      ref={ref}
      className={`preview-frame preview-frame--${device}`}
      title="Proposal preview"
      src="/p.html?embed=1"
      sandbox="allow-scripts allow-same-origin"
    />
  );
}
