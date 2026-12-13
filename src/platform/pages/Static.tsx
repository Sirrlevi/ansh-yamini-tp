import { useState, type FormEvent } from 'react';
import { Layout } from '../Layout.tsx';
import { Link, useNavigate } from '../router.tsx';
import { useAuth } from '../auth.tsx';
import { ApiError, createProposal, deleteAccount, reportAbuse } from '../api.ts';
import { Button, ConfirmDialog, Notice, Select, TextArea, TextInput, useToast } from '../ui.tsx';
import { createTemplateConfig, TEMPLATE_PRESETS, type TemplatePresetId } from '../templatePresets.ts';

export function Templates() {
  const [busy, setBusy] = useState<TemplatePresetId | null>(null);
  const navigate = useNavigate();
  const toast = useToast();

  const useTemplate = async (id: TemplatePresetId, name: string) => {
    setBusy(id);
    try {
      const proposal = await createProposal(name, createTemplateConfig(id));
      navigate(`/editor/${proposal.id}`);
    } catch (e) {
      toast((e as Error).message, 'error');
      setBusy(null);
    }
  };

  return (
    <Layout wide>
      <section className="templates-heading">
        <p className="eyebrow">START WITH A FEELING</p>
        <h1>Choose your story.</h1>
        <p className="lead">Each template is a starting point. You can change every word, colour, photo, section and mascot later.</p>
      </section>
      <div className="template-gallery">
        {TEMPLATE_PRESETS.map((template, index) => (
          <article key={template.id} className="template-option" data-visual-style={template.visualStyle}>
            <div className="template-option__visual" data-visual-style={template.visualStyle} style={{ '--template-accent': template.accent } as React.CSSProperties}>
              <img src={template.image} alt="" loading="lazy" />
              <span className="template-option__number">{String(index + 1).padStart(2, '0')}</span>
              <span className="template-option__mood">{template.mood}</span>
              <span className="template-option__style">{template.visualStyle}</span>
            </div>
            <div className="template-option__body">
              <h2>{template.name}</h2>
              <p>{template.description}</p>
              <Button className="template-option__button" busy={busy === template.id} disabled={busy !== null} onClick={() => void useTemplate(template.id, template.name)}>
                Use this template
              </Button>
            </div>
          </article>
        ))}
      </div>
      <p className="template-footnote">No template locks you in. Everything stays editable after you create it.</p>
    </Layout>
  );
}

export function Settings() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const remove = async () => {
    setBusy(true);
    try { await deleteAccount(); navigate('/'); }
    catch (e) { toast((e as Error).message, 'error'); setBusy(false); setOpen(false); }
  };
  return (
    <Layout>
      <h1>Settings</h1>
      <div className="card"><h2>Account</h2><p>Signed in as <strong>{user?.email}</strong></p></div>
      <div className="card danger-zone">
        <h2>Delete account</h2>
        <p>Permanently deletes your account, every proposal, every live link and all uploaded files. This cannot be undone.</p>
        <Button variant="danger" onClick={() => setOpen(true)}>Delete my account</Button>
      </div>
      {open ? <ConfirmDialog danger title="Delete your account?" message="All proposals, links and uploads will be permanently removed." confirmLabel="Delete everything" busy={busy} onConfirm={remove} onCancel={() => setOpen(false)} /> : null}
    </Layout>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Layout><div className="center-msg"><h1>{title}</h1><p>{children}</p><Link to="/" className="btn btn--primary">Back to home</Link></div></Layout>
  );
}
export const Expired = () => <Message title="This link has expired">Proposal links only work for a short time. Ask the sender for a new one.</Message>;
export const NotFound = () => <Message title="Page not found">We could not find that page.</Message>;

export function Privacy() {
  return (
    <Layout>
      <article className="prose">
        <h1>Privacy notice</h1>
        <p>This is a plain-language summary and not legal advice. The site owner should review it before wider use.</p>
        <h2>What we store</h2>
        <ul>
          <li>Your account email and optional display name.</li>
          <li>Proposal drafts you write, and photos or music you upload (in private storage).</li>
          <li>For published links: only a hash of the secret link token, and the expiry time. The token itself is never stored.</li>
          <li>Short-lived rate-limit records and abuse reports. A report may include an optional email or social handle for follow-up; it is visible only to moderators.</li>
        </ul>
        <h2>Retention</h2>
        <p>Published links expire automatically (1–24 hours). When a link expires or is revoked, its snapshot and uploaded files are deleted by a scheduled cleanup. Deleting your account removes everything.</p>
        <h2>Sharing &amp; analytics</h2>
        <p>We do not sell data and do not use advertising trackers. Fonts are loaded from Google Fonts.</p>
      </article>
    </Layout>
  );
}

export function Terms() {
  return (
    <Layout>
      <article className="prose">
        <h1>Terms of use</h1>
        <ul>
          <li>Only upload photos and audio you have the right to use. Do not upload other people’s copyrighted songs without permission.</li>
          <li>Do not use the service for harassment, unwanted contact, illegal content, or anything involving minors.</li>
          <li>Links are temporary and may be removed at any time. We may remove content that breaks these terms.</li>
          <li>The service is provided as is, without guarantees of availability.</li>
          <li>Every public proposal shows the credit “Designed &amp; built by Neeraj.” and it cannot be removed.</li>
        </ul>
      </article>
    </Layout>
  );
}

export function Contact() {
  return (
    <Layout>
      <article className="prose">
        <h1>Contact</h1>
        <p>To report a link that breaks the rules, use the <Link to="/report">report form</Link>. For anything else, contact the site owner through the repository linked from the project page.</p>
      </article>
    </Layout>
  );
}

export function Report() {
  const [reason, setReason] = useState('other');
  const [link, setLink] = useState(() => new URLSearchParams(window.location.search).get('link') ?? '');
  const [details, setDetails] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await reportAbuse({ reason, link: link.trim(), details: details.trim(), contact: contact.trim() });
      setDone(true);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Layout>
      <form className="card auth-card" onSubmit={submit}>
        <h1>Report a link</h1>
        <p className="fineprint">Reports are reviewed by the site owner. Your contact is optional and is used only if follow-up is needed.</p>
        {done ? <Notice tone="ok">Thank you. Your report has been received.</Notice> : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <TextInput label="Link you are reporting" value={link} onChange={(e) => setLink(e.target.value)} maxLength={500} required />
        <Select label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="illegal">Illegal content</option>
          <option value="harassment">Harassment</option>
          <option value="non-consensual">Unwanted / non-consensual</option>
          <option value="minor-safety">Child safety</option>
          <option value="spam">Spam</option>
          <option value="other">Other</option>
        </Select>
        <TextArea label="Details (optional)" value={details} maxLength={1000} onChange={(e) => setDetails(e.target.value)} />
        <TextInput label="Email or social username (optional)" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={160} placeholder="you@example.com or @username" />
        <Button type="submit" busy={busy}>Send report</Button>
      </form>
    </Layout>
  );
}
