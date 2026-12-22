import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../supabaceClient.js';

interface ProtectedRouteProps {
  children: ReactNode | ((session: Session) => ReactNode);
  onRedirectToLogin?: () => void;
}

export default function ProtectedRoute({
  children,
  onRedirectToLogin,
}: ProtectedRouteProps) {
  const [checking, setChecking] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const onRedirectRef = useRef(onRedirectToLogin);

  useEffect(() => {
    onRedirectRef.current = onRedirectToLogin;
  }, [onRedirectToLogin]);

  useEffect(() => {
    let active = true;

    const redirectToLogin = () => {
      if (window.location.pathname !== '/login' || window.location.hash) {
        window.history.replaceState(null, '', '/login');
      }
      if (onRedirectRef.current) {
        onRedirectRef.current();
      } else {
        window.location.replace('/login');
      }
    };

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        const activeSession = error ? null : data.session;
        setSession(activeSession);
        setChecking(false);
        if (!activeSession) {
          redirectToLogin();
        }
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
        setChecking(false);
        redirectToLogin();
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setChecking(false);
      if (!nextSession) {
        redirectToLogin();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (checking || !session) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
        <div className="frosted-panel rounded-2xl px-6 py-4 text-sm font-medium text-[var(--cb-ink-muted)]">
          Checking session...
        </div>
      </div>
    );
  }

  return <>{typeof children === 'function' ? children(session) : children}</>;
}
