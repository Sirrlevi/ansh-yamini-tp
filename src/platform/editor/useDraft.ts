import { useCallback, useEffect, useRef, useState } from 'react';
import { saveDraft } from '../api.ts';
import type { ProposalConfig } from '../../../supabase/functions/_shared/config.ts';

export type SaveState = 'saved' | 'dirty' | 'saving' | 'failed';

/** Autosaving draft state. Debounced; warns on tab close while unsaved; keeps edits on screen if a save fails. */
export function useDraft(id: string, initialTitle: string, initialConfig: ProposalConfig) {
  const [config, setConfig] = useState(initialConfig);
  const [title, setTitle] = useState(initialTitle);
  const [state, setState] = useState<SaveState>('saved');
  const latest = useRef({ config, title });
  const version = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const inFlight = useRef(false);
  latest.current = { config, title };

  const flush = useCallback(async () => {
    if (inFlight.current) return;
    const mine = version.current;
    inFlight.current = true;
    setState('saving');
    try {
      await saveDraft(id, latest.current.title, latest.current.config);
      inFlight.current = false;
      if (version.current !== mine) { void flush(); return; } // edited while saving
      setState('saved');
    } catch {
      inFlight.current = false;
      setState('failed');
    }
  }, [id]);

  const touch = useCallback(() => {
    version.current += 1;
    setState('dirty');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), 1500);
  }, [flush]);

  const update = useCallback((fn: (draft: ProposalConfig) => void) => {
    setConfig((prev) => { const next = structuredClone(prev); fn(next); return next; });
    touch();
  }, [touch]);
  const rename = useCallback((t: string) => { setTitle(t); touch(); }, [touch]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (state !== 'saved') { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { config, title, state, update, rename, saveNow: flush };
}
