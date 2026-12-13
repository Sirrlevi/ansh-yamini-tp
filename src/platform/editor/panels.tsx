import { useRef, useState, type ReactNode } from 'react';
import {
  BUILTIN_IMAGES, FIXED_SECTIONS, FONT_CHOICES, LIMITS, THEME_COLORS, THEME_PRESETS, TRANSITIONS,
  contrastRatio, resolveSectionOrder, type ProposalConfig,
} from '../../../supabase/functions/_shared/config.ts';
import { MASCOT_PICKER_CHOICES, getCanonicalMascotVariant, getMascotPreviewDataUrl } from '../../../mascot-react/bot-avatars.ts';
import { uploadAsset, type AssetRow } from '../api.ts';
import { Button, ColorInput, Notice, Select, TextArea, TextInput, Toggle, useToast } from '../ui.tsx';

export type Update = (fn: (d: ProposalConfig) => void) => void;
export interface PanelProps { cfg: ProposalConfig; update: Update }
export interface MediaProps { userId: string; proposalId: string; assets: AssetRow[]; urls: Record<string, string>; onAssetAdded: (a: AssetRow) => void; onAssetRemoved: (id: string) => void }

const LABELS: Record<string, string> = {
  hero: 'Opening', confession: 'Confession', compliments: 'Compliments', letter: 'Letter', game: 'Heart game',
  scratch: 'Scratch card', gallery: 'Gallery', notes: 'Notes', meter: 'Love meter', finale: 'The question', last: 'Closing',
};
const PRESET_LABELS: Record<string, string> = {
  'soft-pink': 'Soft pink', 'lavender-dream': 'Lavender dream', 'midnight-romance': 'Midnight romance', 'minimal-white': 'Minimal white',
  'pastel-hearts': 'Pastel hearts', 'rose-gold': 'Rose gold', 'dark-love': 'Dark love', custom: 'Custom',
};

/* ------------------------------ Names ------------------------------ */
export function NamesPanel({ cfg, update }: PanelProps) {
  const n = cfg.names;
  return (
    <div className="panel">
      <TextInput label="From (your name)" value={n.proposedBy} maxLength={40} error={n.proposedBy.trim() ? null : 'Required'} onChange={(e) => update((d) => { d.names.proposedBy = e.target.value; })} />
      <TextInput label="For (their name)" value={n.recipient} maxLength={40} error={n.recipient.trim() ? null : 'Required'} onChange={(e) => update((d) => { d.names.recipient = e.target.value; })} />
      <TextInput label="Nickname (optional)" value={n.nickname} maxLength={40} onChange={(e) => update((d) => { d.names.nickname = e.target.value; })} />
      <TextInput label="Personal title (optional)" value={n.personalTitle} maxLength={60} onChange={(e) => update((d) => { d.names.personalTitle = e.target.value; })} />
      <Notice>The line “Designed &amp; built by Neeraj.” is added to every public proposal and cannot be edited.</Notice>
    </div>
  );
}

/* ------------------------------ Content ------------------------------ */
type FieldDef = [key: string, label: string, kind?: 'area'];
const BASE: FieldDef[] = [['eyebrow', 'Small heading'], ['heading', 'Heading'], ['emphasis', 'Highlighted words'], ['body', 'Text', 'area']];
const EXTRA: Record<string, FieldDef[]> = {
  confession: [['script', 'Handwritten line']],
  letter: [['reveal', 'Secret message', 'area']],
  scratch: [['line1', 'Hidden line 1'], ['line2', 'Hidden line 2']],
  gallery: [['caption', 'Gallery caption']],
  finale: [['yesLabel', 'Yes button'], ['maybeLabel', 'Maybe button'], ['noLabel', 'No button'], ['yesReply', 'Reply to Yes', 'area'], ['maybeReply', 'Reply to Maybe', 'area'], ['noReply', 'Reply to No', 'area'], ['signature', 'Signature']],
  last: [['signature', 'Signature']],
};

export function ContentPanel({ cfg, update }: PanelProps) {
  const [open, setOpen] = useState<string>('hero');
  const ids = resolveSectionOrder(cfg.layout).map((s) => s.id);
  const c = cfg.content as unknown as Record<string, Record<string, unknown>>;
  return (
    <div className="panel">
      <details className="acc" open={open === 'intro'} onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && setOpen('intro')}>
        <summary>Welcome screen</summary>
        {(['eyebrow', 'title', 'copy', 'button', 'hint'] as const).map((k) => (
          <TextInput key={k} label={k[0].toUpperCase() + k.slice(1)} value={cfg.content.intro[k]} onChange={(e) => update((d) => { d.content.intro[k] = e.target.value; })} />
        ))}
      </details>
      {ids.map((id) => {
        const fields: FieldDef[] = id === 'compliments' || id === 'notes' ? [...BASE, ...(EXTRA[id] ?? [])] : [...BASE, ...(EXTRA[id] ?? [])];
        return (
          <details key={id} className="acc" open={open === id} onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && setOpen(id)}>
            <summary>{LABELS[id]}</summary>
            {fields.map(([key, label, kind]) => {
              const value = String(c[id][key] ?? '');
              const set = (v: string) => update((d) => { ((d.content as unknown as Record<string, Record<string, unknown>>)[id])[key] = v; });
              return kind === 'area'
                ? <TextArea key={key} label={label} value={value} rows={3} onChange={(e) => set(e.target.value)} />
                : <TextInput key={key} label={label} value={value} onChange={(e) => set(e.target.value)} />;
            })}
            {id === 'compliments' ? cfg.content.compliments.cards.map((card, i) => (
              <fieldset key={i} className="mini">
                <legend>Card {i + 1}</legend>
                <TextInput label="Icon" value={card.icon} maxLength={4} onChange={(e) => update((d) => { d.content.compliments.cards[i].icon = e.target.value; })} />
                <TextInput label="Title" value={card.title} onChange={(e) => update((d) => { d.content.compliments.cards[i].title = e.target.value; })} />
                <TextInput label="Text" value={card.text} onChange={(e) => update((d) => { d.content.compliments.cards[i].text = e.target.value; })} />
                {cfg.content.compliments.cards.length > 1 ? <Button variant="ghost" onClick={() => update((d) => { d.content.compliments.cards.splice(i, 1); })}>Remove card</Button> : null}
              </fieldset>
            )) : null}
            {id === 'compliments' && cfg.content.compliments.cards.length < 6 ? <Button variant="secondary" onClick={() => update((d) => { d.content.compliments.cards.push({ icon: '♡', title: 'New card', text: 'Something sweet' }); })}>Add card</Button> : null}
            {id === 'notes' ? cfg.content.notes.notes.map((note, i) => (
              <div key={i} className="row">
                <TextInput label={`Note ${i + 1}`} value={note} onChange={(e) => update((d) => { d.content.notes.notes[i] = e.target.value; })} />
                {cfg.content.notes.notes.length > 1 ? <Button variant="ghost" aria-label={`Remove note ${i + 1}`} onClick={() => update((d) => { d.content.notes.notes.splice(i, 1); })}>×</Button> : null}
              </div>
            )) : null}
            {id === 'notes' && cfg.content.notes.notes.length < 6 ? <Button variant="secondary" onClick={() => update((d) => { d.content.notes.notes.push('A new note'); })}>Add note</Button> : null}
          </details>
        );
      })}
      <p className="fineprint">Use <code>{'{name}'}</code> for their name and <code>{'{from}'}</code> for yours. Text is plain text only.</p>
    </div>
  );
}

/* ------------------------------ Sections ------------------------------ */
export function SectionsPanel({ cfg, update }: PanelProps) {
  const list = resolveSectionOrder(cfg.layout).filter((s) => !(FIXED_SECTIONS as readonly string[]).includes(s.id));
  const commit = (next: { id: string; hidden: boolean }[]) => update((d) => {
    d.layout.order = next.map((s) => s.id) as typeof d.layout.order;
    d.layout.hidden = next.filter((s) => s.hidden).map((s) => s.id) as typeof d.layout.hidden;
  });
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    commit(next);
  };
  return (
    <div className="panel">
      <p className="fineprint">The opening, the final question and the closing always stay in place. Reorder or hide the rest.</p>
      <ol className="order-list">
        {list.map((s, i) => (
          <li key={s.id} className={s.hidden ? 'is-hidden' : ''}>
            <span>{LABELS[s.id]}</span>
            <span className="order-actions">
              <button className="icon-btn" aria-label={`Move ${LABELS[s.id]} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button className="icon-btn" aria-label={`Move ${LABELS[s.id]} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
              <Toggle label="Show" checked={!s.hidden} onChange={(v) => commit(list.map((x) => (x.id === s.id ? { ...x, hidden: !v } : x)))} />
            </span>
          </li>
        ))}
      </ol>
      <Select label="Slide transition" value={cfg.layout.transition} onChange={(e) => update((d) => { d.layout.transition = e.target.value as typeof d.layout.transition; })}>
        {TRANSITIONS.map((t) => <option key={t} value={t}>{t}</option>)}
      </Select>
    </div>
  );
}

/* ------------------------------ Look ------------------------------ */
const COLOR_KEYS = ['primary', 'secondary', 'background', 'text', 'accent', 'button', 'cardBackground', 'highlight'] as const;
export function LookPanel({ cfg, update, media }: PanelProps & { media: MediaProps }) {
  const t = cfg.theme;
  const ratio = contrastRatio(t.colors.text, t.colors.background);
  return (
    <div className="panel">
      <Select label="Theme" value={t.preset} onChange={(e) => update((d) => {
        const p = e.target.value as typeof d.theme.preset;
        d.theme.preset = p;
        if (p !== 'custom') d.theme.colors = { ...THEME_COLORS[p] };
      })}>
        {THEME_PRESETS.map((p) => <option key={p} value={p}>{PRESET_LABELS[p]}</option>)}
      </Select>
      <div className="swatches" aria-hidden="true">{COLOR_KEYS.map((k) => <i key={k} style={{ background: t.colors[k] }} />)}</div>
      {t.preset === 'custom' ? (
        <div className="color-grid">
          {COLOR_KEYS.map((k) => <ColorInput key={k} label={k} value={t.colors[k]} onChange={(v) => update((d) => { d.theme.colors[k] = v; })} />)}
        </div>
      ) : <p className="fineprint">Choose “Custom” to pick your own colours.</p>}
      {ratio < 4.5 ? <Notice tone={ratio < 3 ? 'error' : 'warn'}>Text on background contrast is {ratio.toFixed(1)}:1. {ratio < 3 ? 'Too low: this cannot be published.' : 'Below the recommended 4.5:1; hard to read for some people.'}</Notice> : null}
      <Select label="Heading font" value={t.headingFont} onChange={(e) => update((d) => { d.theme.headingFont = e.target.value as typeof d.theme.headingFont; })}>
        {FONT_CHOICES.heading.map((f) => <option key={f}>{f}</option>)}
      </Select>
      <Select label="Body font" value={t.bodyFont} onChange={(e) => update((d) => { d.theme.bodyFont = e.target.value as typeof d.theme.bodyFont; })}>
        {FONT_CHOICES.body.map((f) => <option key={f}>{f}</option>)}
      </Select>
      <Select label="Font weight" value={t.fontWeight} onChange={(e) => update((d) => { d.theme.fontWeight = e.target.value as typeof d.theme.fontWeight; })}>
        <option value="regular">Regular</option><option value="medium">Medium</option><option value="bold">Bold</option>
      </Select>
      <Select label="Text size" value={t.textSize} onChange={(e) => update((d) => { d.theme.textSize = e.target.value as typeof d.theme.textSize; })}>
        <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option>
      </Select>

      <h3>Background</h3>
      <Select label="Type" value={cfg.background.type} onChange={(e) => update((d) => { d.background.type = e.target.value as typeof d.background.type; })}>
        <option value="default">Theme default</option><option value="solid">Solid colour</option><option value="gradient">Gradient</option><option value="image">Image</option>
      </Select>
      {cfg.background.type === 'solid' ? <ColorInput label="Colour" value={cfg.background.solid} onChange={(v) => update((d) => { d.background.solid = v; })} /> : null}
      {cfg.background.type === 'gradient' ? (<>
        <ColorInput label="From" value={cfg.background.gradientFrom} onChange={(v) => update((d) => { d.background.gradientFrom = v; })} />
        <ColorInput label="To" value={cfg.background.gradientTo} onChange={(v) => update((d) => { d.background.gradientTo = v; })} />
        <TextInput label="Angle" type="number" min={0} max={360} value={cfg.background.gradientAngle} onChange={(e) => update((d) => { d.background.gradientAngle = Math.min(360, Math.max(0, Math.round(Number(e.target.value) || 0))); })} />
      </>) : null}
      {cfg.background.type === 'image' ? <ImagePicker label="Background image" value={cfg.background.image} media={media} onChange={(v) => update((d) => { d.background.image = v; })} /> : null}

      <h3>Effects</h3>
      <Toggle label="Floating hearts" checked={cfg.effects.hearts} onChange={(v) => update((d) => { d.effects.hearts = v; })} />
      <Toggle label="Confetti" checked={cfg.effects.confetti} onChange={(v) => update((d) => { d.effects.confetti = v; })} />
      <Toggle label="Floating shapes" checked={cfg.effects.floating} onChange={(v) => update((d) => { d.effects.floating = v; })} />
      <Toggle label="Reduce motion" checked={cfg.effects.reduceMotion} onChange={(v) => update((d) => { d.effects.reduceMotion = v; })} />
    </div>
  );
}

/* ------------------------------ Images ------------------------------ */
export function ImagePicker({ label, value, media, onChange }: { label: string; value: string | null; media: MediaProps; onChange: (v: string | null) => void }) {
  const images = media.assets.filter((a) => a.asset_type === 'image');
  const src = (ref: string) => (ref.startsWith('builtin:') ? `/assets/${ref.slice(8)}.jpg` : media.urls[ref.slice(6)] ?? '');
  return (
    <fieldset className="picker">
      <legend>{label}</legend>
      <div className="thumbs">
        <button type="button" className={value === null ? 'thumb is-on' : 'thumb'} onClick={() => onChange(null)}>None</button>
        {BUILTIN_IMAGES.map((b) => (
          <button type="button" key={b} className={value === `builtin:${b}` ? 'thumb is-on' : 'thumb'} onClick={() => onChange(`builtin:${b}`)} aria-label={`Built-in ${b}`}>
            <img src={`/assets/${b}.jpg`} alt="" loading="lazy" />
          </button>
        ))}
        {images.map((a) => (
          <button type="button" key={a.id} className={value === `asset:${a.id}` ? 'thumb is-on' : 'thumb'} onClick={() => onChange(`asset:${a.id}`)} aria-label="Uploaded photo">
            {media.urls[a.id] ? <img src={src(`asset:${a.id}`)} alt="" loading="lazy" /> : '…'}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function useUploader(media: MediaProps) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const run = async (file: File, opts?: { audioConsent?: boolean }) => {
    setBusy(true);
    try {
      const a = await uploadAsset(media.userId, media.proposalId, file, opts);
      media.onAssetAdded(a);
      return a;
    } catch (e) {
      toast((e as Error).message, 'error');
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

export function PhotosPanel({ cfg, update, media }: PanelProps & { media: MediaProps }) {
  const input = useRef<HTMLInputElement>(null);
  const up = useUploader(media);
  const g = cfg.content.gallery;
  const images = media.assets.filter((a) => a.asset_type === 'image');
  const total = media.assets.reduce((s, a) => s + a.size_bytes, 0);

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const f of [...files]) {
      const room = LIMITS.maxGalleryImages - cfg.content.gallery.items.length;
      if (room <= 0) break;
      const a = await up.run(f);
      if (a) update((d) => { if (d.content.gallery.items.length < LIMITS.maxGalleryImages) d.content.gallery.items.push({ image: `asset:${a.id}`, caption: '', focalX: 50, focalY: 50 }); });
    }
    if (input.current) input.current.value = '';
  };
  const removeFromGallery = (i: number) => update((d) => { d.content.gallery.items.splice(i, 1); });
  const swap = (i: number, dir: -1 | 1) => update((d) => {
    const items = d.content.gallery.items; const j = i + dir;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
  });
  const purge = async (a: AssetRow) => {
    media.onAssetRemoved(a.id);
    update((d) => { d.content.gallery.items = d.content.gallery.items.filter((x) => x.image !== `asset:${a.id}`); });
  };

  return (
    <div className="panel">
      <Select label="Gallery layout" value={g.layout} onChange={(e) => update((d) => { d.content.gallery.layout = e.target.value as 'grid' | 'stack'; })}>
        <option value="stack">Stack (swipe)</option><option value="grid">Grid</option>
      </Select>
      <p className="fineprint">{g.items.length}/{LIMITS.maxGalleryImages} photos · {(total / 1048576).toFixed(1)} of {LIMITS.maxBytesPerProposal / 1048576} MB used · photos are resized in your browser.</p>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => void addFiles(e.target.files)} />
      <Button variant="secondary" busy={up.busy} disabled={g.items.length >= LIMITS.maxGalleryImages} onClick={() => input.current?.click()}>Add photos</Button>
      <ul className="gallery-edit">
        {g.items.map((item, i) => {
          const url = item.image.startsWith('builtin:') ? `/assets/${item.image.slice(8)}.jpg` : media.urls[item.image.slice(6)];
          return (
            <li key={i}>
              <div className="focal" style={{ backgroundImage: url ? `url(${url})` : undefined, backgroundPosition: `${item.focalX}% ${item.focalY}%` }} />
              <div className="gallery-edit__fields">
                <TextInput label="Caption" value={item.caption} maxLength={80} onChange={(e) => update((d) => { d.content.gallery.items[i].caption = e.target.value; })} />
                <label className="range">Focus left–right
                  <input type="range" min={0} max={100} value={item.focalX} onChange={(e) => update((d) => { d.content.gallery.items[i].focalX = Number(e.target.value); })} />
                </label>
                <label className="range">Focus up–down
                  <input type="range" min={0} max={100} value={item.focalY} onChange={(e) => update((d) => { d.content.gallery.items[i].focalY = Number(e.target.value); })} />
                </label>
                <div className="actions">
                  <button className="icon-btn" aria-label="Move earlier" disabled={i === 0} onClick={() => swap(i, -1)}>↑</button>
                  <button className="icon-btn" aria-label="Move later" disabled={i === g.items.length - 1} onClick={() => swap(i, 1)}>↓</button>
                  <Button variant="ghost" onClick={() => removeFromGallery(i)}>Remove</Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <h3>Slide pictures</h3>
      <ImagePicker label="Opening" value={cfg.content.hero.image} media={media} onChange={(v) => update((d) => { d.content.hero.image = v; })} />
      <ImagePicker label="Confession" value={cfg.content.confession.image} media={media} onChange={(v) => update((d) => { d.content.confession.image = v; })} />
      <ImagePicker label="Letter" value={cfg.content.letter.image} media={media} onChange={(v) => update((d) => { d.content.letter.image = v; })} />
      {images.length ? (<>
        <h3>Your uploads</h3>
        <ul className="uploads">
          {images.map((a) => (
            <li key={a.id}>{media.urls[a.id] ? <img src={media.urls[a.id]} alt="" width="48" height="48" /> : null}
              <span>{(a.size_bytes / 1024).toFixed(0)} KB</span>
              <Button variant="ghost" onClick={() => void purge(a)}>Delete file</Button></li>
          ))}
        </ul>
      </>) : null}
    </div>
  );
}

/* ------------------------------ Music ------------------------------ */
export function MusicPanel({ cfg, update, media }: PanelProps & { media: MediaProps }) {
  const input = useRef<HTMLInputElement>(null);
  const [consent, setConsent] = useState(false);
  const up = useUploader(media);
  const m = cfg.music;
  const audio = media.assets.filter((a) => a.asset_type === 'audio');
  const pick = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const a = await up.run(f, { audioConsent: consent });
    if (a) update((d) => { d.music.source = 'upload'; d.music.asset = `asset:${a.id}`; d.music.title = f.name.replace(/\.[^.]+$/, '').slice(0, 60); });
    if (input.current) input.current.value = '';
  };
  return (
    <div className="panel">
      <Select label="Music" value={m.source} onChange={(e) => update((d) => { d.music.source = e.target.value as typeof d.music.source; })}>
        <option value="none">No music</option>
        <option value="upload">My own audio file</option>
        <option value="library" disabled>Free library (no tracks added yet)</option>
      </Select>
      {m.source === 'upload' ? (<>
        <Notice tone="warn">Only upload music you have the right to share. Copyrighted songs without permission are not allowed.</Notice>
        <Toggle label="I own this audio or have permission to use it" checked={consent} onChange={setConsent} />
        <input ref={input} type="file" accept="audio/mpeg,audio/ogg,audio/mp4" hidden onChange={(e) => void pick(e.target.files)} />
        <Button variant="secondary" busy={up.busy} disabled={!consent} onClick={() => input.current?.click()}>Upload MP3 / OGG / M4A (max {LIMITS.maxAudioBytes / 1048576} MB)</Button>
        {audio.length ? (
          <Select label="Track" value={m.asset ?? ''} onChange={(e) => update((d) => { d.music.asset = e.target.value || null; })}>
            <option value="">Choose…</option>
            {audio.map((a) => <option key={a.id} value={`asset:${a.id}`}>{`Upload ${(a.size_bytes / 1048576).toFixed(1)} MB`}</option>)}
          </Select>
        ) : null}
        <TextInput label="Track title shown to viewer" value={m.title} maxLength={60} onChange={(e) => update((d) => { d.music.title = e.target.value; })} />
        <label className="range">Volume
          <input type="range" min={0} max={1} step={0.05} value={m.volume} onChange={(e) => update((d) => { d.music.volume = Number(e.target.value); })} />
        </label>
        {m.asset && media.urls[m.asset.slice(6)] ? <audio controls src={media.urls[m.asset.slice(6)]} className="audio-preview" /> : null}
        {audio.map((a) => <Button key={a.id} variant="ghost" onClick={() => { media.onAssetRemoved(a.id); update((d) => { if (d.music.asset === `asset:${a.id}`) { d.music.asset = null; d.music.source = 'none'; } }); }}>Delete uploaded audio ({(a.size_bytes / 1048576).toFixed(1)} MB)</Button>)}
      </>) : null}
      <p className="fineprint">Visitors always see a play/pause control; music never starts without a tap.</p>
    </div>
  );
}

/* ------------------------------ Mascot ------------------------------ */
import { useRef, useState, type ReactNode } from 'react';
import {
  BUILTIN_IMAGES, FIXED_SECTIONS, FONT_CHOICES, LIMITS, THEME_COLORS, THEME_PRESETS, TRANSITIONS,
  contrastRatio, resolveSectionOrder, type ProposalConfig,
} from '../../../supabase/functions/_shared/config.ts';
import { MASCOT_PICKER_CHOICES, getCanonicalMascotVariant, getMascotPreviewDataUrl } from '../../../mascot-react/bot-avatars.ts';
import { uploadAsset, type AssetRow } from '../api.ts';
import { Button, ColorInput, Notice, Select, TextArea, TextInput, Toggle, useToast } from '../ui.tsx';

export type Update = (fn: (d: ProposalConfig) => void) => void;
export interface PanelProps { cfg: ProposalConfig; update: Update }
export interface MediaProps { userId: string; proposalId: string; assets: AssetRow[]; urls: Record<string, string>; onAssetAdded: (a: AssetRow) => void; onAssetRemoved: (id: string) => void }

const LABELS: Record<string, string> = {
  hero: 'Opening', confession: 'Confession', compliments: 'Compliments', letter: 'Letter', game: 'Heart game',
  scratch: 'Scratch card', gallery: 'Gallery', notes: 'Notes', meter: 'Love meter', finale: 'The …'
};

export function MascotPanel({ cfg, update }: PanelProps) {
  const selected = getCanonicalMascotVariant(cfg.mascot.variant);
  return (
    <div className="panel">
      <fieldset className="mascot-picker">
        <legend>Choose your little bot</legend>
        <div className="mascot-picker__grid">
          {MASCOT_PICKER_CHOICES.map((choice) => (
            <button
              key={choice.value}
              type="button"
              className={selected === choice.value ? 'mascot-picker__choice is-selected' : 'mascot-picker__choice'}
              aria-pressed={selected === choice.value}
              onClick={() => update((d) => { d.mascot.variant = choice.value; })}
            >
              <img src={getMascotPreviewDataUrl(choice.value)} alt="" aria-hidden="true" />
              <span>{choice.title}</span>
              <small>{choice.subtitle}</small>
            </button>
          ))}
          <button
            type="button"
            className={cfg.mascot.variant === 'none' ? 'mascot-picker__choice mascot-picker__none is-selected' : 'mascot-picker__choice mascot-picker__none'}
            aria-pressed={cfg.mascot.variant === 'none'}
            onClick={() => update((d) => { d.mascot.variant = 'none'; })}
          >
            <span className="mascot-picker__none-mark">×</span>
            <span>No mascot</span>
            <small>keep it simple</small>
          </button>
        </div>
      </fieldset>
      <Select label="Side of the screen" value={cfg.mascot.placement} onChange={(e) => update((d) => { d.mascot.placement = e.target.value as 'left' | 'right'; })}>
        <option value="right">Right</option><option value="left">Left</option>
      </Select>
      <Select label="Movement" value={cfg.mascot.animation} onChange={(e) => update((d) => { d.mascot.animation = e.target.value as typeof d.mascot.animation; })}>
        <option value="lively">Lively</option><option value="calm">Calm</option><option value="still">Still</option>
      </Select>
    </div>
  );
}

export type { ReactNode };
