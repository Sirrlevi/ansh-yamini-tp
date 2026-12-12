import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Router, type RouteDef } from './router.tsx';
import { AuthProvider, RequireAuth } from './auth.tsx';
import { ToastProvider } from './ui.tsx';
import { Landing } from './pages/Landing.tsx';
import { Login, ResetPassword, Signup } from './pages/Auth.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { EditorPage } from './pages/Editor.tsx';
import { PreviewPage } from './pages/PreviewPage.tsx';
import { Contact, Expired, NotFound, Privacy, Report, Settings, Templates, Terms } from './pages/Static.tsx';
import './platform.css';

const guard = (node: JSX.Element) => <RequireAuth>{node}</RequireAuth>;
const routes: RouteDef[] = [
  { path: '/', element: () => <Landing /> },
  { path: '/login', element: () => <Login /> },
  { path: '/signup', element: () => <Signup /> },
  { path: '/reset-password', element: () => <ResetPassword /> },
  { path: '/dashboard', element: () => guard(<Dashboard />) },
  { path: '/templates', element: () => guard(<Templates />) },
  { path: '/editor/:id', element: (p) => guard(<EditorPage key={p.id} />) },
  { path: '/preview/:id', element: (p) => guard(<PreviewPage key={p.id} />) },
  { path: '/settings', element: () => guard(<Settings />) },
  { path: '/expired', element: () => <Expired /> },
  { path: '/privacy', element: () => <Privacy /> },
  { path: '/terms', element: () => <Terms /> },
  { path: '/contact', element: () => <Contact /> },
  { path: '/report', element: () => <Report /> },
  { path: '*', element: () => <NotFound /> },
];

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <Router routes={routes} />
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
);
