// TEST-ONLY in-memory stand-in for @supabase/supabase-js. Aliased in by vite.config.ts when E2E_MOCK=1; never part of a production build.
const U = { id: '11111111-1111-4111-8111-111111111111', email: 'me@example.com' };
const seed = { proposals: [], proposal_assets: [], templates: [{ template_key: 'classic-interactive', name: 'Classic Interactive Proposal', description: 'desc', preview_image: '/assets/hearts.jpg', is_active: true }] };
const db = (globalThis.__db ||= (() => { try { return JSON.parse(sessionStorage.getItem('mock-db')) ?? seed; } catch { return seed; } })());
const save = () => { try { sessionStorage.setItem('mock-db', JSON.stringify(db)); } catch {} };
globalThis.__saveDb = save;
let session = null; const listeners = new Set();
try { if (sessionStorage.getItem('mock-auth')) session = { user: U, access_token: 'tok' }; } catch {}
const emit = () => listeners.forEach((f) => f('EVENT', session));
function q(table) {
  const st = { op: 'select', filters: [], order: null, payload: null, single: false, maybe: false };
  const b = {
    select() { return b; }, insert(p) { st.op = 'insert'; st.payload = p; return b; }, update(p) { st.op = 'update'; st.payload = p; return b; }, delete() { st.op = 'delete'; return b; },
    eq(k, v) { st.filters.push([k, v]); return b; }, order(k, o) { st.order = [k, o?.ascending !== false]; return b; },
    single() { st.single = true; return b; }, maybeSingle() { st.maybe = true; return b; },
    then(res, rej) { return Promise.resolve(run()).then(res, rej); },
  };
  function run() {
    const rows = db[table]; const now = new Date().toISOString();
    const match = (r) => st.filters.every(([k, v]) => r[k] === v);
    let out;
    if (st.op === 'insert') { const r = { owner_id: U.id, status: 'draft', published_at: null, expires_at: null, revoked_at: null, cleanup_status: 'none', created_at: now, updated_at: now, ...st.payload }; if (table === 'proposals' && !r.id) r.id = crypto.randomUUID(); rows.push(r); out = [r]; }
    else if (st.op === 'update') { out = rows.filter(match); out.forEach((r) => Object.assign(r, st.payload, { updated_at: new Date().toISOString() })); }
    else if (st.op === 'delete') { for (let i = rows.length - 1; i >= 0; i--) if (match(rows[i])) rows.splice(i, 1); out = []; }
    else { out = rows.filter(match); if (st.order) out = [...out].sort((a, c) => (a[st.order[0]] > c[st.order[0]] ? 1 : -1) * (st.order[1] ? 1 : -1)); }
    save();
    if (st.single) return out[0] ? { data: out[0], error: null } : { data: null, error: { message: 'not found' } };
    if (st.maybe) return { data: out[0] ?? null, error: null };
    return { data: out, error: null };
  }
  return b;
}
export const createClient = () => ({
  auth: {
    getSession: async () => ({ data: { session } }),
    onAuthStateChange: (f) => { listeners.add(f); return { data: { subscription: { unsubscribe: () => listeners.delete(f) } } }; },
    signInWithPassword: async ({ email, password }) => { if (password !== 'correct-horse-battery') return { error: { message: 'Invalid login credentials' } }; session = { user: { ...U, email }, access_token: 'tok' }; sessionStorage.setItem('mock-auth', '1'); emit(); return { data: { session }, error: null }; },
    signUp: async () => ({ data: { session: null, user: U }, error: null }),
    signOut: async () => { session = null; sessionStorage.removeItem('mock-auth'); emit(); return { error: null }; },
    resetPasswordForEmail: async () => ({ data: {}, error: null }),
    updateUser: async () => ({ data: {}, error: null }),
  },
  from: q,
  storage: { from: () => ({
    upload: async (path, blob) => { (globalThis.__uploads ||= {})[path] = blob; return { error: null }; },
    createSignedUrl: async (path) => ({ data: { signedUrl: '/assets/hearts.jpg?signed=' + encodeURIComponent(path) }, error: null }),
  }) },
});
