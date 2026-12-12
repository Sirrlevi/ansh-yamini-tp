/** Server-side media validation helpers (pure; unit-tested under Node). */

export type Kind = 'image' | 'audio';
export const EXT_TO_MIME: Record<string, { mime: string; kind: Kind }> = {
  jpg: { mime: 'image/jpeg', kind: 'image' },
  png: { mime: 'image/png', kind: 'image' },
  webp: { mime: 'image/webp', kind: 'image' },
  mp3: { mime: 'audio/mpeg', kind: 'audio' },
  ogg: { mime: 'audio/ogg', kind: 'audio' },
  m4a: { mime: 'audio/mp4', kind: 'audio' },
};

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
export const UUID_RE = new RegExp(`^${UUID}$`);

/** The ONLY storage path shape the platform accepts: <ownerId>/<proposalId>/<assetId>.<ext> */
export function parseAssetPath(path: string): { ownerId: string; proposalId: string; assetId: string; ext: string } | null {
  const m = new RegExp(`^(${UUID})/(${UUID})/(${UUID})\\.(jpg|png|webp|mp3|ogg|m4a)$`).exec(path);
  return m ? { ownerId: m[1], proposalId: m[2], assetId: m[3], ext: m[4] } : null;
}

/** Detect the real type from the first bytes. Never trust the file extension or Content-Type header. */
export function sniffMime(bytes: Uint8Array): string | null {
  const at = (i: number) => bytes[i];
  const ascii = (start: number, text: string) => [...text].every((ch, i) => at(start + i) === ch.charCodeAt(0));
  if (bytes.length >= 3 && at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && at(0) === 0x89 && ascii(1, 'PNG') && at(4) === 0x0d && at(5) === 0x0a && at(6) === 0x1a && at(7) === 0x0a) return 'image/png';
  if (bytes.length >= 12 && ascii(0, 'RIFF') && ascii(8, 'WEBP')) return 'image/webp';
  if (bytes.length >= 4 && ascii(0, 'OggS')) return 'audio/ogg';
  if (bytes.length >= 3 && ascii(0, 'ID3')) return 'audio/mpeg';
  if (bytes.length >= 2 && at(0) === 0xff && (at(1) & 0xe0) === 0xe0) return 'audio/mpeg';
  if (bytes.length >= 12 && ascii(4, 'ftyp')) return 'audio/mp4';
  return null;
}

/** Parse a single `Range: bytes=a-b` header. Returns null for "no/ignored range", 'invalid' when unsatisfiable. */
export function parseRange(header: string | null, size: number): { start: number; end: number } | null | 'invalid' {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start: number;
  let end: number;
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (suffix === 0) return 'invalid';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return 'invalid';
  return { start, end };
}
