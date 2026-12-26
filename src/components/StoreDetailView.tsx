import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Flag,
  Globe,
  Handshake,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Star,
  Store as StoreIcon,
  X,
} from 'lucide-react';
import type { Review, Store, StoreInteriorTheme, StoreItem } from '../types';
import type { Translations } from '../lib/i18n';
import { VendoraMediaUploader } from './VendoraMediaUploader';
import { supabase } from '../supabaceClient.js';

interface StoreDetailViewProps {
  store: Store;
  reviews: Review[];
  t: Translations;
  isAuthenticated?: boolean;
  currentUserId?: string | null;
  currentUserName?: string;
  onBack: () => void;
  onSubmitReview: (
    store: Store,
    rating: number,
    comment: string,
    imageUrl?: string
  ) => Promise<{ status: Review['status']; reason?: string } | void>;
  onSubmitReport: (targetType: 'store' | 'review', targetId: string, targetName: string, reason: string, details: string) => Promise<void>;
  onCreateBargainOffer?: (
    store: Store,
    item: StoreItem,
    offeredPrice: number,
    note?: string
  ) => Promise<void>;
  onBargainSent?: () => void;
  onRequireAuth: () => void;
}

const INTERIOR_SURFACE_MAP: Record<StoreInteriorTheme, string> = {
  sand: 'bg-[#f4ede0] border-[#d9ccb6]',
  paper: 'bg-[#fbfbfa] border-[#dedcd6]',
  lilac: 'bg-[#f1edf8] border-[#d6cde6]',
};

export function StoreDetailView({
  store,
  reviews,
  t,
  isAuthenticated = false,
  currentUserId = null,
  currentUserName = 'Buyer',
  onBack,
  onSubmitReview,
  onSubmitReport,
  onCreateBargainOffer,
  onBargainSent,
  onRequireAuth,
}: StoreDetailViewProps) {
  const [interiorTheme, setInteriorTheme] = useState<StoreInteriorTheme>(store.interiorTheme || 'paper');
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // Per-item selected gallery photo index & lightbox preview
  const [activePhotoByItem, setActivePhotoByItem] = useState<Record<string, number>>({});
  const [lightboxImage, setLightboxImage] = useState<{ url: string; alt: string } | null>(null);

  // Location / Navigation popup state
  const [locationMenuOpen, setLocationMenuOpen] = useState(false);
  const [locationModalMode, setLocationModalMode] = useState<'location' | 'navigation' | null>(null);
  const [coordsCopied, setCoordsCopied] = useState(false);

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewImageUrl, setReviewImageUrl] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState('');

  // Report modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Suspicious or scam listing');
  const [reportDetails, setReportDetails] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportDone, setReportDone] = useState('');

  // Bargain offer modal state
  const [bargainItem, setBargainItem] = useState<StoreItem | null>(null);
  const [bargainPrice, setBargainPrice] = useState('');
  const [bargainNote, setBargainNote] = useState('');
  const [bargainBusy, setBargainBusy] = useState(false);
  const [bargainFeedback, setBargainFeedback] = useState('');

  const isStoreOwner = Boolean(currentUserId && currentUserId === store.ownerId);

  const getItemGallery = (item: StoreItem): string[] => {
    const raw = [
      ...(Array.isArray(item.imageUrls) ? item.imageUrls : []),
      ...(item.imageUrl ? [item.imageUrl] : []),
    ]
      .map((u) => (typeof u === 'string' ? u.trim() : ''))
      .filter((u) => u && (/^https?:\/\//i.test(u) || u.startsWith('/')));
    return Array.from(new Set(raw));
  };

  useEffect(() => {
    setInteriorTheme(store.interiorTheme || 'paper');
    setDoorsOpen(false);
    const timer = window.setTimeout(() => setDoorsOpen(true), 60);
    return () => window.clearTimeout(timer);
  }, [store.id, store.interiorTheme]);

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#store/${store.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyCoords = async () => {
    const text = store.locationAddress || `${store.locationLat}, ${store.locationLng}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* ignore clipboard fallback */
    }
    setCoordsCopied(true);
    window.setTimeout(() => setCoordsCopied(false), 1800);
  };

  const getErrMsg = (err: unknown, fallback: string) => {
    if (err instanceof Error && err.message) return err.message;
    if (typeof err === 'object' && err !== null && 'message' in err && typeof (err as { message?: unknown }).message === 'string') {
      return (err as { message: string }).message;
    }
    return fallback;
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setReviewFeedback('Please sign in to submit a review.');
      onRequireAuth();
      return;
    }
    if (!comment.trim()) {
      setReviewFeedback('Please write a review comment before submitting.');
      return;
    }
    setReviewBusy(true);
    setReviewFeedback('');
    try {
      const result = await onSubmitReview(
        store,
        rating,
        comment.trim(),
        reviewImageUrl.trim() || undefined
      );
      setComment('');
      setReviewImageUrl('');
      if (result && result.status === 'approved') {
        setReviewFeedback('Review approved by AI and published!');
      } else {
        setReviewFeedback(t.aiHoldNotice);
      }
    } catch (err) {
      setReviewFeedback(getErrMsg(err, 'Unable to submit review.'));
    } finally {
      setReviewBusy(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setReportDone('Please sign in to submit a report.');
      onRequireAuth();
      return;
    }
    setReportBusy(true);
    setReportDone('');
    try {
      await onSubmitReport('store', store.id, store.name, reportReason, reportDetails.trim());
      setReportDone('Report submitted for moderation review.');
      setReportDetails('');
      window.setTimeout(() => {
        setReportOpen(false);
        setReportDone('');
      }, 1400);
    } catch (err) {
      setReportDone(getErrMsg(err, 'Unable to submit report.'));
    } finally {
      setReportBusy(false);
    }
  };

  const openBargainModal = (item: StoreItem) => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setBargainItem(item);
    const suggested = Math.max(0.01, Number(item.price) * 0.85);
    setBargainPrice(suggested.toFixed(2));
    setBargainNote('');
    setBargainFeedback('');
  };

  const handleBargainSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('CLICKED SEND OFFER', {
      hasSupabase: typeof supabase !== 'undefined',
      product: bargainItem,
      offer: bargainPrice,
    });

    if (!bargainItem) {
      setBargainFeedback('DEBUG: No product selected.');
      return;
    }

    const offered = Math.round(Number(bargainPrice) * 100) / 100;
    const listed = Math.round(Number(bargainItem.price) * 100) / 100;
    if (!Number.isFinite(offered) || offered <= 0 || offered > 999999999.99) {
      setBargainFeedback('Please enter a valid positive offer price.');
      return;
    }
    if (listed > 0 && offered >= listed) {
      setBargainFeedback(`Offer must be lower than ${bargainItem.currency} ${listed.toFixed(2)}.`);
      return;
    }

    setBargainBusy(true);
    setBargainFeedback('DEBUG: Send Offer handler running...');
    try {
      const { data: authData, error: authErr } = await supabase.auth.getUser();
      const buyer = authData?.user;
      if (authErr || !buyer) {
        console.error('auth.getUser error:', authErr);
        setBargainFeedback(`Failed at auth: ${authErr?.message || 'Please sign in before sending an offer.'}`);
        onRequireAuth();
        return;
      }
      if (!store.ownerId) {
        setBargainFeedback('Failed at seller_id: Store owner_id is missing.');
        return;
      }
      if (buyer.id === store.ownerId) {
        setBargainFeedback('Failed at self_offer: You cannot bargain on your own item.');
        return;
      }

      const safeStoreId = String(store.id || `store-${store.ownerId}`).slice(0, 128);
      const safeProductId = String(bargainItem.id || `item-${Date.now()}`).slice(0, 128);
      const safeCurrency = String(bargainItem.currency || 'USD').slice(0, 10);
      const safeNote = bargainNote.trim().slice(0, 600);

      // 1. public_sales_stores (check first so buyers don't overwrite an existing seller store)
      const { data: existingStore, error: storeReadErr } = await supabase
        .from('public_sales_stores')
        .select('id')
        .eq('id', safeStoreId)
        .maybeSingle();
      if (storeReadErr) {
        console.error('public_sales_stores select error:', storeReadErr);
      }
      if (!existingStore) {
        const { error: storeErr } = await supabase
          .from('public_sales_stores')
          .upsert(
            {
              id: safeStoreId,
              owner_id: store.ownerId,
              store_name: (store.name || 'ClientBucket Store').slice(0, 140),
              is_active: true,
            },
            { onConflict: 'id' }
          );
        if (storeErr) {
          console.error('public_sales_stores upsert error:', storeErr);
          if (storeErr.code !== '42501') {
            setBargainFeedback(`Failed at public_sales_stores (${storeErr.code || 'err'}): ${storeErr.message}`);
            return;
          }
        }
      }

      // 2. store_products (check first so buyers don't overwrite an existing seller product price)
      const { data: existingProduct, error: prodReadErr } = await supabase
        .from('store_products')
        .select('id')
        .eq('id', safeProductId)
        .maybeSingle();
      if (prodReadErr) {
        console.error('store_products select error:', prodReadErr);
      }
      if (!existingProduct) {
        const { error: prodErr } = await supabase
          .from('store_products')
          .upsert(
            {
              id: safeProductId,
              store_id: safeStoreId,
              seller_id: store.ownerId,
              title: (bargainItem.name || 'Item').slice(0, 160),
              price: Math.max(0, listed),
              currency: safeCurrency,
              is_active: true,
            },
            { onConflict: 'id' }
          );
        if (prodErr) {
          console.error('store_products upsert error:', prodErr);
          if (prodErr.code !== '42501') {
            setBargainFeedback(`Failed at store_products (${prodErr.code || 'err'}): ${prodErr.message}`);
            return;
          }
        }
      }

      // 3. bargains insert
      const bargainPayload = {
        store_id: safeStoreId,
        product_id: safeProductId,
        buyer_id: buyer.id,
        seller_id: store.ownerId,
        original_price: listed,
        offered_price: offered,
        currency: safeCurrency,
        status: 'pending',
      };
      let { data: bargainRow, error: bargainErr } = await supabase
        .from('bargains')
        .insert(bargainPayload)
        .select('*')
        .single();

      if (bargainErr && (bargainErr.code === '42703' || bargainErr.code === 'PGRST204')) {
        console.error('bargains insert currency retry:', bargainErr);
        const { currency: _omit, ...fallbackPayload } = bargainPayload;
        void _omit;
        const retry = await supabase
          .from('bargains')
          .insert(fallbackPayload)
          .select('*')
          .single();
        bargainRow = retry.data;
        bargainErr = retry.error;
      }

      if (bargainErr || !bargainRow) {
        console.error('bargains insert error:', bargainErr);
        setBargainFeedback(
          `Failed at bargains (${bargainErr?.code || 'err'}): ${bargainErr?.message || 'No row returned.'}`
        );
        return;
      }

      // 4. bargain_messages insert
      const { error: msgErr } = await supabase
        .from('bargain_messages')
        .insert({
          bargain_id: bargainRow.id,
          sender_id: buyer.id,
          message_type: 'offer',
          price: offered,
          body: safeNote || `Offered ${safeCurrency} ${offered.toFixed(2)}`,
        })
        .select('*')
        .single();

      if (msgErr) {
        console.error('bargain_messages insert error:', msgErr);
        setBargainFeedback(`Failed at bargain_messages (${msgErr.code || 'err'}): ${msgErr.message}`);
        return;
      }

      onBargainSent?.();
      setBargainFeedback(`Offer saved to Supabase! (bargain id: ${String(bargainRow.id).slice(0, 8)})`);
      window.setTimeout(() => {
        setBargainItem(null);
        setBargainFeedback('');
      }, 1500);
    } catch (err) {
      console.error('Send Offer unexpected error:', err);
      setBargainFeedback(`Error: ${getErrMsg(err, 'Unable to send bargain offer.')}`);
    } finally {
      setBargainBusy(false);
    }
  };

  const hasCoords = typeof store.locationLat === 'number' && typeof store.locationLng === 'number';
  const navQuery = hasCoords
    ? `${store.locationLat},${store.locationLng}`
    : encodeURIComponent(store.locationAddress || `${store.locationCity || ''} ${store.country}`);
  const googleMapsNavUrl = `https://www.google.com/maps/dir/?api=1&destination=${navQuery}`;
  const googleMapsPlaceUrl = hasCoords
    ? `https://www.google.com/maps/search/?api=1&query=${store.locationLat},${store.locationLng}`
    : `https://www.google.com/maps/search/?api=1&query=${navQuery}`;
  const appleMapsNavUrl = `https://maps.apple.com/?daddr=${navQuery}`;
  const osmEmbedUrl = hasCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${store.locationLng! - 0.012}%2C${store.locationLat! - 0.009}%2C${store.locationLng! + 0.012}%2C${store.locationLat! + 0.009}&layer=mapnik&marker=${store.locationLat}%2C${store.locationLng}`
    : '';

  return (
    <div className={`max-w-6xl mx-auto px-4 sm:px-6 pb-16 pt-4 ${doorsOpen ? 'cb-doors-open' : ''}`}>
      {/* Top action strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={onBack}
          className="frosted-btn-chrome inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          {t.backToStreet}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {/* Switchable Interior Surface */}
          <div
            className="frosted-panel flex items-center gap-1 p-1 rounded-xl"
            role="group"
            aria-label={t.interiorTheme}
          >
            {(['sand', 'paper', 'lilac'] as StoreInteriorTheme[]).map((theme) => (
              <button
                key={theme}
                type="button"
                onClick={() => setInteriorTheme(theme)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  interiorTheme === theme
                    ? 'bg-[var(--cb-accent)] text-white shadow-sm'
                    : 'text-[var(--cb-ink-muted)] hover:text-[var(--cb-ink)]'
                }`}
              >
                {theme === 'sand' ? t.surfaceSand : theme === 'paper' ? t.surfacePaper : t.surfaceLilac}
              </button>
            ))}
          </div>

          {/* Copy Store Link */}
          <button
            type="button"
            onClick={handleCopyLink}
            className="frosted-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? t.linkCopied : t.copyLink}
          </button>

          {/* Offline Store Location Popup Trigger */}
          {store.hasOfflineStore && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setLocationMenuOpen((prev) => !prev)}
                className="frosted-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                <MapPin className="w-3.5 h-3.5 text-[var(--cb-accent)]" />
                {t.locationBtn}
              </button>
              {locationMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl bg-[var(--cb-surface-solid)] border border-[var(--cb-border-strong)] shadow-xl p-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setLocationMenuOpen(false);
                      setLocationModalMode('location');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-left hover:bg-[var(--cb-surface-alt)] cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-[var(--cb-accent)]" />
                    {t.locationBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLocationMenuOpen(false);
                      setLocationModalMode('navigation');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-left hover:bg-[var(--cb-surface-alt)] cursor-pointer"
                  >
                    <Navigation className="w-4 h-4 text-[var(--cb-accent)]" />
                    {t.navigationBtn}
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="frosted-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-rose-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Flag className="w-3.5 h-3.5" />
            {t.reportListing}
          </button>
        </div>
      </div>

      {/* Main Store Interior Container with Sliding Door Entrance */}
      <section
        className={`relative overflow-hidden rounded-3xl border shadow-sm transition-colors duration-300 ${INTERIOR_SURFACE_MAP[interiorTheme]}`}
      >
        {/* Sliding entrance curtain doors (part smoothly on mount) */}
        <div className="absolute inset-0 flex pointer-events-none z-20">
          <div
            className="cb-door-left w-1/2 h-full border-r border-black/15"
            style={{ backgroundColor: store.accentColor || '#4d4166' }}
          />
          <div
            className="cb-door-right w-1/2 h-full border-l border-black/15"
            style={{ backgroundColor: store.accentColor || '#4d4166' }}
          />
        </div>

        {/* Store Banner */}
        <div className="relative h-64 sm:h-80 w-full overflow-hidden">
          {store.imageUrl && !imgFailed ? (
            <img
              src={store.imageUrl}
              alt={store.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[var(--cb-surface-alt)]">
              <StoreIcon className="w-16 h-16 text-[var(--cb-ink-subtle)] opacity-50" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-white">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/85 mb-2">
              <span>{store.category}</span>
              <span aria-hidden="true">·</span>
              <span>
                {store.locationCity ? `${store.locationCity}, ` : ''}
                {store.country}
              </span>
              {store.region && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{store.region}</span>
                </>
              )}
              {store.status === 'hold' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-medium">{t.holdBadge}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight max-w-3xl">
              {store.name}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-white/90 max-w-2xl leading-relaxed">
              {store.tagline}
            </p>
          </div>
        </div>

        {/* Store Body Grid */}
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left 2 Columns: Story, Category Clips, Featured Items, Reviews */}
          <div className="lg:col-span-2 space-y-8">
            <div className="space-y-3">
              <p className="text-[15px] leading-relaxed text-[var(--cb-ink)]">
                {store.description}
              </p>

              {/* Category Clips — clean unboxed typographic sequence */}
              {store.categoryClips && store.categoryClips.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 text-xs font-medium text-[var(--cb-ink-muted)]">
                  {store.categoryClips.map((clip, i) => (
                    <span key={clip} className="inline-flex items-center gap-3">
                      <span>{clip}</span>
                      {i < store.categoryClips!.length - 1 && (
                        <span aria-hidden="true" className="opacity-40">/</span>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Products / Featured Items */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-semibold tracking-tight">
                  {t.featuredItems}
                </h2>
                {store.items && store.items.length > 0 && (
                  <span className="text-xs text-[var(--cb-ink-subtle)] tabular-nums">
                    {store.items.length} {store.items.length === 1 ? 'product' : 'products'}
                  </span>
                )}
              </div>
              {store.items && store.items.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {store.items.map((item) => {
                    const gallery = getItemGallery(item);
                    const activeIdx = Math.min(activePhotoByItem[item.id] ?? 0, Math.max(0, gallery.length - 1));
                    const activeImg = gallery[activeIdx];
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl overflow-hidden border border-[var(--cb-border)] bg-white/60 flex flex-col"
                      >
                        {activeImg && (
                          <div className="relative bg-[var(--cb-surface-alt)] border-b border-[var(--cb-border)]">
                            <button
                              type="button"
                              onClick={() => setLightboxImage({ url: activeImg, alt: item.name })}
                              className="block w-full cursor-zoom-in"
                              aria-label={`View larger photo of ${item.name}`}
                            >
                              <img
                                src={activeImg}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-44 object-cover"
                              />
                            </button>
                            {gallery.length > 1 && (
                              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-mono tabular-nums">
                                {activeIdx + 1}/{gallery.length}
                              </span>
                            )}
                          </div>
                        )}
                        {gallery.length > 1 && (
                          <div className="flex items-center gap-1.5 px-3 py-2 bg-white/50 border-b border-[var(--cb-border)] overflow-x-auto">
                            {gallery.map((url, idx) => (
                              <button
                                key={url}
                                type="button"
                                onClick={() =>
                                  setActivePhotoByItem((prev) => ({ ...prev, [item.id]: idx }))
                                }
                                aria-label={`Show photo ${idx + 1} for ${item.name}`}
                                className={`w-10 h-10 rounded-lg overflow-hidden shrink-0 border-2 cursor-pointer transition-all ${
                                  idx === activeIdx
                                    ? 'border-[var(--cb-accent)] opacity-100'
                                    : 'border-transparent opacity-65 hover:opacity-100'
                                }`}
                              >
                                <img
                                  src={url}
                                  alt={`${item.name} thumbnail ${idx + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="p-4 flex flex-col flex-1 gap-2">
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="font-semibold text-[15px] leading-snug">
                              {item.name}
                            </h3>
                            <span className="font-mono text-sm font-medium tabular-nums shrink-0 text-[var(--cb-accent)]">
                              {item.currency} {Number(item.price).toFixed(2)}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--cb-ink-muted)] leading-relaxed">
                            {item.description}
                          </p>
                          <div className="flex items-center justify-between gap-2 mt-auto pt-2 border-t border-[var(--cb-border)]/70">
                            <span className="text-[11px] text-[var(--cb-ink-subtle)] truncate">
                              {item.categoryClip}
                            </span>
                            {onCreateBargainOffer && !isStoreOwner && Number(item.price) > 0 && (
                              <button
                                type="button"
                                onClick={() => openBargainModal(item)}
                                className="frosted-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--cb-accent)] cursor-pointer shrink-0 whitespace-nowrap"
                              >
                                <Handshake className="w-3.5 h-3.5" />
                                Bargain
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[var(--cb-ink-muted)]">
                  Contact the shop directly to explore current availability.
                </p>
              )}
            </div>

            {/* Customer Reviews */}
            <div className="space-y-4 pt-4 border-t border-[var(--cb-border)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-semibold tracking-tight">
                  {t.reviews}
                </h2>
                <span className="text-xs text-[var(--cb-ink-subtle)] tabular-nums">
                  {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
                </span>
              </div>

              <form onSubmit={handleReviewSubmit} className="space-y-3 rounded-2xl p-4 bg-white/55 border border-[var(--cb-border)]">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} stars`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          n <= rating ? 'fill-amber-500 text-amber-500' : 'text-stone-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  maxLength={800}
                  placeholder={t.writeReview}
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-white/80 border border-[var(--cb-border)] focus:outline-none focus:ring-2 focus:ring-[var(--cb-accent)]"
                />
                {isAuthenticated && (
                  <VendoraMediaUploader
                    folder="reviews"
                    label="Add a photo (optional)"
                    initialPreviewUrl={reviewImageUrl}
                    disabled={reviewBusy}
                    onUploaded={(media) => setReviewImageUrl(media.publicUrl)}
                    onClear={() => setReviewImageUrl('')}
                  />
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[var(--cb-ink-subtle)]">
                    {t.guidelinesBody}
                  </span>
                  <button
                    type="submit"
                    disabled={reviewBusy}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {reviewBusy ? 'Checking...' : t.submitReview}
                  </button>
                </div>
                {reviewFeedback && (
                  <p
                    className={`text-xs font-medium ${
                      /unable|error|blocked|denied|missing|sign in|write a review/i.test(reviewFeedback)
                        ? 'text-rose-700'
                        : 'text-emerald-800'
                    }`}
                    role="status"
                  >
                    {reviewFeedback}
                  </p>
                )}
              </form>

              <div className="space-y-3">
                {reviews.length === 0 ? (
                  <p className="text-sm text-[var(--cb-ink-muted)]">
                    No approved reviews yet. Be the first visitor to leave feedback.
                  </p>
                ) : (
                  reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl p-4 bg-white/55 border border-[var(--cb-border)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">{rev.authorName}</span>
                          {rev.status === 'hold' && (
                            <span className="text-xs text-amber-800 font-medium">{t.holdBadge}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`w-3.5 h-3.5 ${
                                n <= rev.rating ? 'fill-amber-500 text-amber-500' : 'text-stone-300'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-[var(--cb-ink-muted)] leading-relaxed">
                        {rev.comment}
                      </p>
                      {rev.imageUrl && (/^https?:\/\//i.test(rev.imageUrl) || rev.imageUrl.startsWith('/')) && (
                        <img
                          src={rev.imageUrl}
                          alt={`Review photo by ${rev.authorName}`}
                          referrerPolicy="no-referrer"
                          className="w-full max-w-xs h-40 object-cover rounded-xl border border-[var(--cb-border)]"
                        />
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Direct Contact & Offline Store Location Card */}
          <aside className="space-y-5">
            <div className="rounded-2xl p-5 bg-white/65 border border-[var(--cb-border)] space-y-4">
              <h2 className="font-display text-xl font-semibold">{t.directContact}</h2>
              <p className="text-xs text-[var(--cb-ink-subtle)] leading-relaxed">
                Transactions, payment, and delivery happen directly between you and {store.ownerName}.
              </p>

              <div className="space-y-2.5 text-sm">
                {store.contactEmail && (
                  <a
                    href={`mailto:${store.contactEmail}`}
                    className="flex items-center gap-2.5 text-[var(--cb-ink)] hover:text-[var(--cb-accent)] transition-colors break-all"
                  >
                    <Mail className="w-4 h-4 shrink-0 opacity-70" />
                    <span>{store.contactEmail}</span>
                  </a>
                )}
                {store.contactPhone && (
                  <a
                    href={`tel:${store.contactPhone}`}
                    className="flex items-center gap-2.5 text-[var(--cb-ink)] hover:text-[var(--cb-accent)] transition-colors"
                  >
                    <Phone className="w-4 h-4 shrink-0 opacity-70" />
                    <span className="tabular-nums">{store.contactPhone}</span>
                  </a>
                )}
                {store.websiteUrl && (
                  <a
                    href={store.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 text-[var(--cb-ink)] hover:text-[var(--cb-accent)] transition-colors break-all"
                  >
                    <Globe className="w-4 h-4 shrink-0 opacity-70" />
                    <span>{store.websiteUrl.replace(/^https?:\/\//, '')}</span>
                  </a>
                )}
                {store.socialHandle && (
                  <div className="flex items-center gap-2.5 text-[var(--cb-ink-muted)]">
                    <span className="w-4 h-4 text-center font-mono text-xs opacity-70">@</span>
                    <span>{store.socialHandle.replace(/^@/, '')}</span>
                  </div>
                )}
              </div>
            </div>

            {store.hasOfflineStore && (
              <div className="rounded-2xl p-5 bg-white/65 border border-[var(--cb-border)] space-y-3">
                <h2 className="font-display text-xl font-semibold">{t.offlineLocation}</h2>
                <p className="text-sm text-[var(--cb-ink-muted)] leading-relaxed">
                  {store.locationAddress || `${store.locationCity}, ${store.country}`}
                </p>
                {hasCoords && (
                  <p className="font-mono text-xs text-[var(--cb-ink-subtle)] tabular-nums">
                    {store.locationLat!.toFixed(4)}, {store.locationLng!.toFixed(4)}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setLocationModalMode('location')}
                    className="frosted-btn inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {t.locationBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLocationModalMode('navigation')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] transition-colors cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    {t.navigationBtn}
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-2xl p-4 bg-white/45 border border-[var(--cb-border)] text-xs text-[var(--cb-ink-subtle)] leading-relaxed">
              {t.disclaimerBody}
            </div>
          </aside>
        </div>
      </section>

      {/* Location / Navigation Modal */}
      {locationModalMode && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLocationModalMode(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-[var(--cb-surface-solid)] border border-[var(--cb-border-strong)] shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-2xl font-semibold">
                {locationModalMode === 'location' ? t.offlineLocation : t.navigationBtn}
              </h3>
              <button
                type="button"
                onClick={() => setLocationModalMode(null)}
                aria-label={t.close}
                className="p-2 rounded-xl hover:bg-[var(--cb-surface-alt)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-sm">{store.name}</p>
              <p className="text-sm text-[var(--cb-ink-muted)]">
                {store.locationAddress || `${store.locationCity}, ${store.country}`}
              </p>
              {hasCoords && (
                <p className="font-mono text-xs text-[var(--cb-ink-subtle)] tabular-nums">
                  Coordinates: {store.locationLat!.toFixed(5)}, {store.locationLng!.toFixed(5)}
                </p>
              )}
            </div>

            {osmEmbedUrl && (
              <div className="rounded-2xl overflow-hidden border border-[var(--cb-border)] h-60 bg-[var(--cb-surface-alt)]">
                <iframe
                  title={`Map for ${store.name}`}
                  src={osmEmbedUrl}
                  className="w-full h-full border-0"
                  loading="lazy"
                />
              </div>
            )}

            {locationModalMode === 'location' ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyCoords}
                  className="frosted-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {coordsCopied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                  {coordsCopied ? 'Address copied' : 'Copy location'}
                </button>
                <a
                  href={googleMapsPlaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  View on Google Maps
                </a>
                <button
                  type="button"
                  onClick={() => setLocationModalMode('navigation')}
                  className="frosted-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <Navigation className="w-4 h-4" />
                  Switch to navigation
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[var(--cb-ink-muted)]">
                  Choose a navigation app to start turn-by-turn directions to {store.name}:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a
                    href={googleMapsNavUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] transition-colors"
                  >
                    <Navigation className="w-4 h-4" />
                    Google Maps Directions
                  </a>
                  <a
                    href={appleMapsNavUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="frosted-btn inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Apple Maps Directions
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Report Listing Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReportOpen(false)}
        >
          <form
            onSubmit={handleReportSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[var(--cb-surface-solid)] border border-[var(--cb-border-strong)] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-2xl font-semibold">{t.reportListing}</h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label={t.close}
                className="p-2 rounded-xl hover:bg-[var(--cb-surface-alt)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--cb-ink-muted)]">
              {t.crossBorderBody}
            </p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-white border border-[var(--cb-border)]"
            >
              <option>Suspicious or scam listing</option>
              <option>Prohibited item (drugs, weapons, hazardous)</option>
              <option>Abusive words or spam</option>
              <option>Personal details exposed</option>
              <option>Under-12 seller violation</option>
              <option>Other policy violation</option>
            </select>
            <textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              rows={3}
              maxLength={600}
              placeholder="Optional details to help moderation review..."
              className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-white border border-[var(--cb-border)]"
            />
            {reportDone && (
              <p
                className={`text-xs font-medium ${
                  /unable|error|denied|missing|sign in/i.test(reportDone)
                    ? 'text-rose-700'
                    : 'text-emerald-800'
                }`}
                role="status"
              >
                {reportDone}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="frosted-btn px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={reportBusy}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                {reportBusy ? 'Sending...' : t.submitReport}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bargain Offer Modal */}
      {bargainItem && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setBargainItem(null)}
        >
          <form
            onSubmit={handleBargainSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[var(--cb-surface-solid)] border border-[var(--cb-border-strong)] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Handshake className="w-5 h-5 text-[var(--cb-accent)]" />
                <h3 className="font-display text-2xl font-semibold">Make an Offer</h3>
              </div>
              <button
                type="button"
                onClick={() => setBargainItem(null)}
                aria-label={t.close}
                className="p-2 rounded-xl hover:bg-[var(--cb-surface-alt)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/75 border border-[var(--cb-border)]">
              {getItemGallery(bargainItem)[0] && (
                <img
                  src={getItemGallery(bargainItem)[0]}
                  alt={bargainItem.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover border border-[var(--cb-border)] shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">{bargainItem.name}</p>
                <p className="text-xs text-[var(--cb-ink-muted)] font-mono tabular-nums">
                  Listed price: {bargainItem.currency} {Number(bargainItem.price).toFixed(2)}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--cb-ink)]">
                Your offer price ({bargainItem.currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={Math.max(0.01, Number(bargainItem.price) - 0.01).toFixed(2)}
                required
                value={bargainPrice}
                onChange={(e) => setBargainPrice(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 text-sm font-mono bg-white border border-[var(--cb-border)] focus:outline-none focus:ring-2 focus:ring-[var(--cb-accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--cb-ink)]">
                Optional note for {store.ownerName}
              </label>
              <textarea
                value={bargainNote}
                onChange={(e) => setBargainNote(e.target.value)}
                rows={2}
                maxLength={250}
                placeholder="e.g., Buying today if you can do this price"
                className="w-full rounded-xl px-3.5 py-2 text-sm bg-white border border-[var(--cb-border)] focus:outline-none focus:ring-2 focus:ring-[var(--cb-accent)]"
              />
            </div>

            {/* Live message preview sent to seller */}
            <div className="rounded-xl p-3 bg-[var(--cb-surface-alt)] border border-[var(--cb-border)] text-xs text-[var(--cb-ink-muted)]">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--cb-ink-subtle)] mb-1">
                Message sent to seller
              </p>
              <p className="text-[var(--cb-ink)] leading-relaxed">
                {currentUserName} wants &ldquo;{bargainItem.name}&rdquo; for{' '}
                <span className="font-mono font-semibold">
                  {bargainItem.currency} {Number.isFinite(Number(bargainPrice)) && Number(bargainPrice) > 0 ? Number(bargainPrice).toFixed(2) : '0.00'}
                </span>
                .{bargainNote.trim() ? ` Note: ${bargainNote.trim()}` : ''}
              </p>
            </div>

            {bargainFeedback && (
              <div
                className={`text-xs font-medium rounded-xl px-3 py-2 border break-words ${
                  /failed|error|unable|must be|valid|sign in/i.test(bargainFeedback)
                    ? 'text-rose-800 bg-rose-50 border-rose-200'
                    : /saved/i.test(bargainFeedback)
                      ? 'text-emerald-900 bg-emerald-50 border-emerald-200'
                      : 'text-[var(--cb-ink)] bg-[var(--cb-surface-alt)] border-[var(--cb-border)]'
                }`}
                role="alert"
              >
                {bargainFeedback}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBargainItem(null)}
                className="frosted-btn px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={bargainBusy}
                onClick={() => {
                  console.log('CLICKED SEND OFFER', {
                    hasSupabase: typeof supabase !== 'undefined',
                    product: bargainItem,
                    offer: bargainPrice,
                  });
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] transition-colors cursor-pointer disabled:opacity-50"
              >
                {bargainBusy ? 'Sending...' : 'Send Offer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Product Image Lightbox */}
      {lightboxImage && (/^https?:\/\//i.test(lightboxImage.url) || lightboxImage.url.startsWith('/')) && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-3xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close image preview"
              className="absolute -top-11 right-0 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.alt}
              referrerPolicy="no-referrer"
              className="max-h-[82vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
            />
            <p className="text-xs text-white/85 font-medium">{lightboxImage.alt}</p>
          </div>
        </div>
      )}
    </div>
  );
}
