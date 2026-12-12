import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase.ts';
import { Navigate } from './router.tsx';
import { PageLoader } from './ui.tsx';

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
}
const AuthCtx = createContext<AuthState>({ user: null, session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, session: null, loading: true });
  useEffect(() => {
    let active = true;
    // getSession() restores the persisted session, so a refresh does not log the user out.
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setState({ user: data.session?.user ?? null, session: data.session, loading: false });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setState({ user: session?.user ?? null, session, loading: false });
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return <AuthCtx.Provider value={state}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);

/** Route guard. NOTE: this is only UX; real protection is row level security + server-side checks. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader label="Checking your session…" />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(window.location.pathname)}`} />;
  return <>{children}</>;
}
