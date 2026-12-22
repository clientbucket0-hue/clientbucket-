import { useState } from 'react';
import { DoorOpen, MapPin, Store as StoreIcon } from 'lucide-react';
import type { Store } from '../types';

interface StorefrontCardProps {
  store: Store;
  stepInsideLabel: string;
  holdBadge: string;
  onEnter: (store: Store) => void;
  isFirst?: boolean;
}

export function StorefrontCard({
  store,
  stepInsideLabel,
  holdBadge,
  onEnter,
  isFirst = false,
}: StorefrontCardProps) {
  const [opening, setOpening] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleOpen = () => {
    if (opening) return;
    setOpening(true);
    window.setTimeout(() => {
      onEnter(store);
      setOpening(false);
    }, 520);
  };

  const accent = store.accentColor || '#55476e';

  return (
    <article
      className={`group flex flex-col h-full rounded-2xl overflow-hidden bg-[var(--cb-surface-solid)] border border-[var(--cb-border)] shadow-sm transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        opening ? 'cb-doors-open' : ''
      }`}
    >
      {/* Storefront Awning Roof */}
      <div
        className="relative h-8 cb-awning-stripes flex items-center justify-between px-4 border-b border-black/10"
        style={{ backgroundColor: accent }}
      >
        <span className="text-[11px] font-medium tracking-wide text-white/95 truncate max-w-[75%]">
          {store.category}
        </span>
        <span className="text-[11px] font-mono text-white/85 whitespace-nowrap shrink-0">
          {store.country}
        </span>
      </div>

      {/* Storefront Window + Sliding Glass Doors */}
      <button
        type="button"
        onClick={handleOpen}
        aria-label={`${stepInsideLabel}: ${store.name}`}
        className="relative block w-full aspect-[4/3] overflow-hidden cursor-pointer text-left focus-visible:outline-offset-[-2px]"
      >
        {store.imageUrl &&
        (/^https?:\/\//i.test(store.imageUrl) || store.imageUrl.startsWith('/')) &&
        !imgFailed ? (
          <img
            src={store.imageUrl}
            alt={store.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[var(--cb-surface-alt)] text-[var(--cb-ink-muted)]">
            <StoreIcon className="w-9 h-9 opacity-60" />
            <span className="text-xs font-medium">{store.name}</span>
          </div>
        )}

        {/* Scrim for readable bottom sign */}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 via-black/30 to-transparent pointer-events-none" />

        {/* Sliding Double Glass Doors Overlay */}
        <div className="absolute inset-0 flex pointer-events-none">
          <div
            className={`cb-door-left w-1/2 h-full border-r border-white/50 transition-opacity duration-300 ${
              opening ? 'opacity-95' : 'opacity-0 group-hover:opacity-100'
            }`}
            style={{
              background:
                'linear-gradient(120deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0.18) 100%)',
              backdropFilter: 'blur(2px)',
            }}
          >
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 w-1 h-11 rounded-full bg-white/80 shadow" />
          </div>
          <div
            className={`cb-door-right w-1/2 h-full border-l border-white/50 transition-opacity duration-300 ${
              opening ? 'opacity-95' : 'opacity-0 group-hover:opacity-100'
            }`}
            style={{
              background:
                'linear-gradient(240deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 55%, rgba(255,255,255,0.18) 100%)',
              backdropFilter: 'blur(2px)',
            }}
          >
            <div className="absolute left-2.5 top-1/2 -translate-y-1/2 w-1 h-11 rounded-full bg-white/80 shadow" />
          </div>
        </div>

        {/* Store entry sign */}
        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-white">
          <span className="font-display text-lg font-semibold leading-tight truncate drop-shadow">
            {store.name}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/20">
            <DoorOpen className="w-3.5 h-3.5" />
            {stepInsideLabel}
          </span>
        </div>
      </button>

      {/* Storefront Plinth Metadata (unboxed typography, zero pill clutter) */}
      <div className={`flex flex-col flex-1 p-4 gap-2.5 ${isFirst ? 'bg-[#f3f3f8]' : ''}`}>
        <p className={`text-sm line-clamp-2 leading-relaxed ${isFirst ? 'text-[#000000]' : 'text-[var(--cb-ink-muted)]'}`}>
          {store.tagline}
        </p>

        <div className="mt-auto pt-2.5 border-t border-[var(--cb-border)] flex items-center justify-between gap-2 text-xs text-[var(--cb-ink-subtle)]">
          <div className="flex items-center gap-1.5 truncate">
            {store.hasOfflineStore && <MapPin className="w-3.5 h-3.5 shrink-0 opacity-75" />}
            <span className="truncate">
              {store.locationCity ? `${store.locationCity}, ` : ''}
              {store.country}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums whitespace-nowrap shrink-0">
              {(store.items?.length ?? 0)} items
            </span>
          </div>

          {store.status === 'hold' && (
            <span className="font-medium text-amber-800 whitespace-nowrap shrink-0">
              {holdBadge}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
