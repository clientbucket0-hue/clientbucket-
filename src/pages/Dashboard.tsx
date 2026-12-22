import type { Session } from '@supabase/supabase-js';
import { LogOut, ShieldCheck, Store } from 'lucide-react';
import { supabase } from '../supabaceClient.js';

interface DashboardProps {
  session: Session;
  onBackHome: () => void;
  onSignedOut: () => void;
}

export default function Dashboard({
  session,
  onBackHome,
  onSignedOut,
}: DashboardProps) {
  const handleSignOut = async () => {
    await supabase.auth.signOut();
    onSignedOut();
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="frosted-panel w-full max-w-lg rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--cb-ink)]">
              Account Dashboard
            </h1>
            <p className="text-sm text-[var(--cb-ink-muted)]">
              Signed in with a verified session.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            Active
          </span>
        </div>

        <div className="rounded-2xl p-4 bg-white/80 border border-[var(--cb-border)] space-y-1">
          <p className="text-[11px] font-medium text-[var(--cb-ink-subtle)]">Email</p>
          <p className="text-sm font-semibold text-[var(--cb-ink)] break-all">
            {session.user.email || 'Unknown'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] transition-colors cursor-pointer"
          >
            <Store className="w-4 h-4" />
            Browse Store Street
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="frosted-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
