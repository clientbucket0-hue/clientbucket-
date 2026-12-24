import { useEffect, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../supabaceClient.js';
import { getUserRole } from '../lib/authRedirect';

type GuardState = 'loading' | 'allowed' | 'denied';

function useAdminRobotsMeta() {
  useEffect(() => {
    const selector = 'meta[name="robots"][data-clientbucket-admin="true"]';
    let meta = document.querySelector<HTMLMetaElement>(selector);
    const created = !meta;

    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      meta.setAttribute('data-clientbucket-admin', 'true');
      document.head.appendChild(meta);
    }
    meta.content = 'noindex, nofollow';

    return () => {
      if (created && meta?.parentNode) {
        meta.parentNode.removeChild(meta);
      }
    };
  }, []);
}

interface AdminRouteGuardProps {
  children: ReactNode;
  onDenied?: () => void;
}

export function AdminRouteGuard({ children, onDenied }: AdminRouteGuardProps) {
  useAdminRobotsMeta();
  const [status, setStatus] = useState<GuardState>('loading');
  const onDeniedRef = useRef(onDenied);

  useEffect(() => {
    onDeniedRef.current = onDenied;
  }, [onDenied]);

  useEffect(() => {
    let active = true;

    async function verifyAdmin() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!active) return;

        if (error || !data.user) {
          setStatus('denied');
          return;
        }

        const role = await getUserRole(data.user.id);
        if (!active) return;

        setStatus(role === 'admin' ? 'allowed' : 'denied');
      } catch {
        if (!active) return;
        setStatus('denied');
      }
    }

    void verifyAdmin();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (status !== 'denied') return;
    if (onDeniedRef.current) {
      onDeniedRef.current();
    } else {
      window.location.replace('/');
    }
  }, [status]);

  if (status === 'loading') {
    return (
      <div
        aria-busy="true"
        className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12"
      >
        <div className="frosted-panel rounded-2xl px-6 py-4 text-sm font-medium text-[var(--cb-ink-muted)]">
          Verifying access...
        </div>
      </div>
    );
  }

  if (status === 'denied') {
    return null;
  }

  return <>{children}</>;
}

export default AdminRouteGuard;
