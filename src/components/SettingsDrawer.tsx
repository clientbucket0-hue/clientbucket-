import { FolderLock, Handshake, LogOut, ShieldCheck, X } from 'lucide-react';
import type { Language, SurfaceMode } from '../types';
import type { Translations } from '../lib/i18n';

interface SettingsDrawerProps {
  open: boolean;
  t: Translations;
  supabaseEmail: string | null;
  isGuest: boolean;
  isAdmin: boolean;
  language: Language;
  surface: SurfaceMode;
  customSurfaceColor: string;
  ageConfirmedOver12: boolean;
  onClose: () => void;
  onChangeLanguage: (lang: Language) => void;
  onChangeSurface: (surface: SurfaceMode) => void;
  onChangeCustomSurfaceColor: (color: string) => void;
  onToggleAgeConfirmed: (val: boolean) => void;
  onOpenSignIn: () => void;
  onOpenSignUp: () => void;
  onContinueAsGuest: () => void;
  onOpenDashboard: () => void;
  onOpenAdmin?: () => void;
  onSignOutSupabase: () => void;
  onOpenFiles: () => void;
  onOpenAiStudio: () => void;
  onOpenBargains?: () => void;
  bargainBadgeCount?: number;
}

export function SettingsDrawer({
  open,
  t,
  supabaseEmail,
  isGuest,
  isAdmin,
  language,
  surface,
  customSurfaceColor,
  ageConfirmedOver12,
  onClose,
  onChangeLanguage,
  onChangeSurface,
  onChangeCustomSurfaceColor,
  onToggleAgeConfirmed,
  onOpenSignIn,
  onOpenSignUp,
  onContinueAsGuest,
  onOpenDashboard,
  onOpenAdmin,
  onSignOutSupabase,
  onOpenFiles,
  onOpenAiStudio,
  onOpenBargains,
  bargainBadgeCount = 0,
}: SettingsDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex justify-start"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-sm h-full bg-[var(--cb-surface-solid)] border-r border-[var(--cb-border-strong)] shadow-2xl p-6 flex flex-col gap-6 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold">{t.settings}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-2 rounded-xl hover:bg-[var(--cb-surface-alt)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account Section */}
        <section className="space-y-3 pb-5 border-b border-[var(--cb-border)]">
          <h3 className="text-xs font-semibold text-[var(--cb-ink-subtle)]">{t.account}</h3>
          {supabaseEmail ? (
            <div className="space-y-2">
              <div className="rounded-2xl p-3 bg-white/75 border border-[var(--cb-border)]">
                <p className="text-[11px] font-medium text-[var(--cb-ink-subtle)]">Signed in as</p>
                <p className="text-xs font-semibold truncate">{supabaseEmail}</p>
                {isAdmin && (
                  <p className="text-[11px] font-medium text-[var(--cb-accent)] mt-1">
                    Administrator access
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDashboard();
                  }}
                  className="frosted-btn px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={onSignOutSupabase}
                  className="frosted-btn inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdmin();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin Console
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              {isGuest && (
                <div className="rounded-2xl p-3 bg-white/75 border border-[var(--cb-border)]">
                  <p className="text-[11px] font-medium text-[var(--cb-ink-subtle)]">Browsing mode</p>
                  <p className="text-xs font-semibold text-[var(--cb-ink)]">Guest (sign in anytime)</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSignIn();
                  }}
                  className="frosted-btn px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSignUp();
                  }}
                  className="frosted-btn px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Sign up
                </button>
              </div>
              {!isGuest && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onContinueAsGuest();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs font-medium text-[var(--cb-ink-muted)] hover:bg-[var(--cb-surface-alt)] transition-colors cursor-pointer"
                >
                  Continue as guest
                </button>
              )}
            </div>
          )}
        </section>

        {/* Language Switcher */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold text-[var(--cb-ink-subtle)]">{t.languageLabel}</h3>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--cb-surface-alt)]">
            {[
              { code: 'en' as Language, label: 'English' },
              { code: 'ml' as Language, label: 'മലയാളം' },
              { code: 'hi' as Language, label: 'हिन्दी' },
            ].map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => onChangeLanguage(lang.code)}
                className={`px-2 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  language === lang.code
                    ? 'bg-white text-[var(--cb-ink)] shadow-sm'
                    : 'text-[var(--cb-ink-muted)] hover:text-[var(--cb-ink)]'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </section>

        {/* Surface Colour Switcher */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold text-[var(--cb-ink-subtle)]">Surface colour</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'mix' as SurfaceMode, label: 'Grainient', swatch: 'linear-gradient(135deg, #240459 0%, #828db3 38%, #3b82f6 65%, #94a3b8 84%, #aab4fe 100%)' },
              { id: 'sand' as SurfaceMode, label: t.surfaceSand, swatch: '#eee4d2' },
              { id: 'paper' as SurfaceMode, label: t.surfacePaper, swatch: '#fcfcfa' },
              { id: 'lilac' as SurfaceMode, label: t.surfaceLilac, swatch: '#efeaf6' },
              { id: 'custom' as SurfaceMode, label: 'Custom', swatch: customSurfaceColor },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeSurface(item.id)}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                  surface === item.id
                    ? 'border-[var(--cb-accent)] bg-white shadow-sm'
                    : 'border-[var(--cb-border)] bg-white/50 hover:bg-white'
                } ${item.id === 'custom' ? 'col-span-2' : ''}`}
              >
                <span
                  className="w-5 h-5 rounded-md border border-black/15 shrink-0"
                  style={{ background: item.swatch }}
                />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>

          {surface === 'custom' && (
            <div className="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--cb-border)] bg-white/75">
              <input
                type="color"
                aria-label="Pick custom surface colour"
                value={/^#[0-9a-fA-F]{6}$/.test(customSurfaceColor) ? customSurfaceColor : '#A6A6A9'}
                onChange={(e) => onChangeCustomSurfaceColor(e.target.value)}
                className="w-10 h-9 rounded-lg border border-[var(--cb-border)] cursor-pointer bg-white px-0.5 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-medium text-[var(--cb-ink-subtle)]">Custom colour (hex)</p>
                <input
                  type="text"
                  value={customSurfaceColor}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    if (/^#[0-9a-fA-F]{0,6}$/.test(val)) {
                      onChangeCustomSurfaceColor(val);
                    }
                  }}
                  placeholder="#A6A6A9"
                  maxLength={7}
                  className="w-full text-xs font-mono font-semibold text-[var(--cb-ink)] bg-transparent focus:outline-none"
                />
              </div>
            </div>
          )}
        </section>

        {/* Age Settings */}
        <section className="space-y-2 pb-5 border-b border-[var(--cb-border)]">
          <h3 className="text-xs font-semibold text-[var(--cb-ink-subtle)]">{t.ageSettings}</h3>
          <p className="text-xs text-[var(--cb-ink-muted)] leading-relaxed">{t.ageRuleText}</p>
          <label className="inline-flex items-center gap-2.5 text-xs font-medium cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={ageConfirmedOver12}
              onChange={(e) => onToggleAgeConfirmed(e.target.checked)}
              className="w-4 h-4 accent-[var(--cb-accent)]"
            />
            {t.over12Confirmed}
          </label>
        </section>

        {/* Quick Workspace Tools */}
        <section className="space-y-2 pb-5 border-b border-[var(--cb-border)]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFiles();
            }}
            className="frosted-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium cursor-pointer"
          >
            <FolderLock className="w-4 h-4 text-[var(--cb-accent)]" />
            {t.myFiles}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAiStudio();
            }}
            className="frosted-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[var(--cb-accent)]" />
            {t.aiStudio}
          </button>
          {onOpenBargains && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenBargains();
              }}
              className="frosted-btn w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-sm font-medium cursor-pointer"
            >
              <span className="inline-flex items-center gap-3">
                <Handshake className="w-4 h-4 text-[var(--cb-accent)]" />
                Bargain Offers
              </span>
              {bargainBadgeCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--cb-accent)] text-white tabular-nums">
                  {bargainBadgeCount}
                </span>
              )}
            </button>
          )}
        </section>

        {/* Policies & Disclaimers */}
        <section className="space-y-3 text-xs leading-relaxed text-[var(--cb-ink-muted)]">
          <h3 className="font-semibold text-[var(--cb-ink)]">{t.policiesTitle}</h3>
          <div>
            <p className="font-semibold text-[var(--cb-ink)]">{t.disclaimerTitle}</p>
            <p>{t.disclaimerBody}</p>
          </div>
          <div>
            <p className="font-semibold text-[var(--cb-ink)]">{t.guidelinesTitle}</p>
            <p>{t.guidelinesBody}</p>
          </div>
          <div>
            <p className="font-semibold text-[var(--cb-ink)]">{t.termsTitle}</p>
            <p>{t.termsBody}</p>
          </div>
          <div>
            <p className="font-semibold text-[var(--cb-ink)]">{t.crossBorderTitle}</p>
            <p>{t.crossBorderBody}</p>
          </div>
        </section>
      </aside>
    </div>
  );
}
