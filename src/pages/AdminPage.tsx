import { LogOut, ShieldCheck, Store, Wrench } from 'lucide-react';
import { supabase } from '../supabaceClient.js';

interface AdminPageProps {
  adminEmail: string | null;
  heldStoresCount: number;
  heldReviewsCount: number;
  openReportsCount: number;
  skillsCount: number;
  onOpenAiStudio: () => void;
  onBackHome: () => void;
  onSignedOut: () => void;
}

export default function AdminPage({
  adminEmail,
  heldStoresCount,
  heldReviewsCount,
  openReportsCount,
  skillsCount,
  onOpenAiStudio,
  onBackHome,
  onSignedOut,
}: AdminPageProps) {
  const handleSignOut = async () => {
    await supabase.auth.signOut();
    onSignedOut();
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl backdrop-blur-2xl bg-slate-950/55 border border-sky-300/25 text-white">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
              Admin Console
            </h1>
            <p className="text-sm text-sky-100/80">
              Manage moderation queues, reports, and platform safety rules.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-sky-500/20 text-sky-100 border border-sky-300/35 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin
          </span>
        </div>

        <div className="rounded-2xl p-4 bg-white/10 border border-white/15 space-y-1">
          <p className="text-[11px] font-medium text-sky-200/75">Signed in as</p>
          <p className="text-sm font-semibold text-white break-all">
            {adminEmail || 'Verified Administrator'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl p-4 bg-white/10 border border-white/15">
            <p className="text-[11px] font-medium text-sky-200/75">Held stores</p>
            <p className="text-2xl font-semibold text-white mt-1">{heldStoresCount}</p>
          </div>
          <div className="rounded-2xl p-4 bg-white/10 border border-white/15">
            <p className="text-[11px] font-medium text-sky-200/75">Held reviews</p>
            <p className="text-2xl font-semibold text-white mt-1">{heldReviewsCount}</p>
          </div>
          <div className="rounded-2xl p-4 bg-white/10 border border-white/15">
            <p className="text-[11px] font-medium text-sky-200/75">Open reports</p>
            <p className="text-2xl font-semibold text-white mt-1">{openReportsCount}</p>
          </div>
          <div className="rounded-2xl p-4 bg-white/10 border border-white/15">
            <p className="text-[11px] font-medium text-sky-200/75">Safety skills</p>
            <p className="text-2xl font-semibold text-white mt-1">{skillsCount}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenAiStudio}
            className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-sky-500/85 hover:bg-sky-400/90 border border-sky-200/35 transition-colors cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            Open Moderation Queue
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-colors cursor-pointer"
          >
            <Store className="w-4 h-4" />
            Back to Street
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
