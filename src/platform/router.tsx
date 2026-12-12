/**
 * A tiny History-API router (about 100 lines) so the platform needs no extra dependency.
 * Supports: <Router>, <Route>-less pattern table, <Link>, useNavigate(), useParams(), <Navigate>.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from 'react';

type Params = Record<string, string>;
export interface RouteDef {
  path: string; // "/editor/:id", "/", "*" (catch-all)
  element: (params: Params) => ReactNode;
}

interface RouterState {
  path: string;
  search: string;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  params: Params;
}
const Ctx = createContext<RouterState | null>(null);
const ParamsCtx = createContext<Params>({});

export function matchPath(pattern: string, path: string): Params | null {
  if (pattern === '*') return {};
  const a = pattern.split('/').filter(Boolean);
  const b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Params = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

export function Router({ routes }: { routes: RouteDef[] }) {
  const [loc, setLoc] = useState(() => ({ path: window.location.pathname, search: window.location.search }));
  useEffect(() => {
    const onPop = () => setLoc({ path: window.location.pathname, search: window.location.search });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    const url = new URL(to, window.location.origin);
    if (url.origin !== window.location.origin) {
      window.location.assign(to);
      return;
    }
    // Public links and the demo are separate HTML entries: leave the SPA with a real page load.
    if (url.pathname.startsWith('/p/') || url.pathname === '/demo') {
      window.location.assign(url.pathname + url.search);
      return;
    }
    if (opts?.replace) window.history.replaceState(null, '', url.pathname + url.search);
    else window.history.pushState(null, '', url.pathname + url.search);
    setLoc({ path: url.pathname, search: url.search });
    window.scrollTo(0, 0);
  }, []);

  const match = useMemo(() => {
    for (const route of routes) {
      const params = matchPath(route.path, loc.path);
      if (params) return { route, params };
    }
    return null;
  }, [routes, loc.path]);

  const state = useMemo<RouterState>(() => ({ ...loc, navigate, params: match?.params ?? {} }), [loc, navigate, match]);
  return (
    <Ctx.Provider value={state}>
      <ParamsCtx.Provider value={match?.params ?? {}}>{match ? match.route.element(match.params) : null}</ParamsCtx.Provider>
    </Ctx.Provider>
  );
}

function useRouter(): RouterState {
  const value = useContext(Ctx);
  if (!value) throw new Error('Router missing');
  return value;
}
export const useNavigate = () => useRouter().navigate;
export const useParams = () => useContext(ParamsCtx);
export const useSearch = () => new URLSearchParams(useRouter().search);

export function Link({ to, onClick, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const navigate = useNavigate();
  const handle = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  };
  return <a href={to} onClick={handle} {...rest} />;
}

export function Navigate({ to, replace = true }: { to: string; replace?: boolean }) {
  const navigate = useNavigate();
  useEffect(() => navigate(to, { replace }), [navigate, to, replace]);
  return null;
}
