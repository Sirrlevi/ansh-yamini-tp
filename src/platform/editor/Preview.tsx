import { useEffect, useRef } from 'react';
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
  useEffect(() => { ready.current = false; }, [reloadKey]);
  useEffect(() => {
    const t = window.setTimeout(send, 250);
    return () => window.clearTimeout(t);
  }, [config, assetUrls]);

  return (
    <iframe
      key={reloadKey}
      ref={ref}
      className={`preview-frame preview-frame--${device}`}
      title="Proposal preview"
      src="/p.html?embed=1"
      sandbox="allow-scripts allow-same-origin"
    />
  );
}
