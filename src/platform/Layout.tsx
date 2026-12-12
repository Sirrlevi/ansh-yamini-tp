import type { ReactNode } from 'react';
import { Link, useNavigate } from './router.tsx';
import { useAuth } from './auth.tsx';
import { supabase } from './supabase.ts';
import { Button, Footer } from './ui.tsx';

export function Layout({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const signOut = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };
  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar">
        <Link to={user ? '/dashboard' : '/'} className="brand"><span aria-hidden="true">♡</span> Little Proposal Studio</Link>
        <nav aria-label="Main">
          {user ? (
            <>
              <Link to="/dashboard">My proposals</Link>
              <Link to="/templates">Templates</Link>
              <Link to="/settings">Settings</Link>
              <Button variant="ghost" onClick={signOut}>Sign out</Button>
            </>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/signup" className="btn btn--primary">Get started</Link>
            </>
          )}
        </nav>
      </header>
      <main id="main" className={wide ? 'main main--wide' : 'main'}>{children}</main>
      <Footer />
    </div>
  );
}
