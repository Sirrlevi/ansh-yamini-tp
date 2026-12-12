import { useState } from 'react';
import { DEFAULT_DURATION_HOURS, DURATION_OPTIONS_HOURS } from '../../supabase/functions/_shared/config.ts';
import { ApiError, publishProposal } from './api.ts';
import { Button, Modal, Notice, useToast } from './ui.tsx';

export function PublishDialog({ proposalId, republish, onClose, onPublished }: { proposalId: string; republish?: boolean; onClose: () => void; onPublished: () => void }) {
  const [hours, setHours] = useState<number>(DEFAULT_DURATION_HOURS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; issues: string[] } | null>(null);
  const [result, setResult] = useState<{ url: string; expiresAt: string } | null>(null);
  const toast = useToast();

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await publishProposal(proposalId, hours));
      onPublished();
    } catch (e) {
      const err = e as ApiError;
      setError({ message: err.message, issues: err.issues ?? [] });
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.url);
      toast('Link copied', 'ok');
    } catch {
      toast('Copy failed. Select the link and copy it manually.', 'error');
    }
  };

  if (result) {
    return (
      <Modal title="Your link is live" onClose={onClose} footer={<Button onClick={onClose}>Done</Button>}>
        <p>Share this private link. It stops working on <strong>{new Date(result.expiresAt).toLocaleString()}</strong>.</p>
        <input className="link-box" readOnly value={result.url} onFocus={(e) => e.currentTarget.select()} aria-label="Proposal link" />
        <Button variant="secondary" onClick={copy}>Copy link</Button>
        <p className="fineprint">This link is shown only now. If you lose it, publish again to get a new one (the old one stops working).</p>
      </Modal>
    );
  }
  return (
    <Modal title={republish ? 'Publish again' : 'Publish proposal'} onClose={onClose} footer={<>
      <Button variant="ghost" onClick={onClose}>Cancel</Button>
      <Button busy={busy} onClick={go}>Publish</Button>
    </>}>
      <fieldset className="radio-group">
        <legend>How long should the link work?</legend>
        {DURATION_OPTIONS_HOURS.map((h) => (
          <label key={h} className={hours === h ? 'radio is-on' : 'radio'}>
            <input type="radio" name="hours" checked={hours === h} onChange={() => setHours(h)} />
            {h} hour{h > 1 ? 's' : ''}{h === DEFAULT_DURATION_HOURS ? ' (default)' : ''}
          </label>
        ))}
      </fieldset>
      <p className="fineprint">After this time the page, link and uploaded files are removed automatically. The maximum is 24 hours. {republish ? 'Publishing again replaces the previous link.' : ''}</p>
      {error ? <Notice tone="error">{error.message}{error.issues.length ? <ul>{error.issues.map((i) => <li key={i}>{i}</li>)}</ul> : null}</Notice> : null}
    </Modal>
  );
}
