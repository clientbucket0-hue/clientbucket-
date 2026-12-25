import React, { useEffect, useState } from 'react';
import { Crosshair, MapPin, Pencil, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import type { Store, StoreInteriorTheme, StoreItem } from '../types';
import { COUNTRIES, STORE_CATEGORIES } from '../types';
import { CITY_PRESETS } from '../data/showcase';
import type { Translations } from '../lib/i18n';
import { VendoraMediaUploader } from './VendoraMediaUploader';

interface StoreEditorModalProps {
  mode: 'add' | 'manage';
  myStores: Store[];
  initialEditStore?: Store | null;
  t: Translations;
  ageConfirmedDefault: boolean;
  onClose: () => void;
  onSaveStore: (
    payload: Omit<Store, 'id' | 'ownerId' | 'ownerName' | 'createdAt' | 'updatedAt' | 'status'>,
    existingStoreId?: string
  ) => Promise<{ status: string; aiMatchedSkill?: string; aiRiskReason?: string; adminQuestion?: string }>;
  onDeleteStore: (storeId: string) => Promise<void>;
}

const IMAGE_CHOICES = [
  { label: 'Spice House', url: '/src/assets/images/store_malabar_spice_1797843940223.jpg' },
  { label: 'Ceramics Studio', url: '/src/assets/images/store_kyoto_ceramics_1797843939540.jpg' },
  { label: 'Textile Guild', url: '/src/assets/images/store_jaipur_textiles_1797843941239.jpg' },
  { label: 'Audio Room', url: '/src/assets/images/store_nordic_audio_1797843941878.jpg' },
  { label: 'Botanical Apothecary', url: '/src/assets/images/store_botanical_apothecary_1797843941207.jpg' },
  { label: 'Paper & Leather', url: '/src/assets/images/store_lisbon_leather_1797843940559.jpg' },
];

export function StoreEditorModal({
  mode,
  myStores,
  initialEditStore,
  t,
  ageConfirmedDefault,
  onClose,
  onSaveStore,
  onDeleteStore,
}: StoreEditorModalProps) {
  const [view, setView] = useState<'list' | 'form'>(mode === 'manage' && !initialEditStore ? 'list' : 'form');
  const [editingId, setEditingId] = useState<string | undefined>(initialEditStore?.id);

  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(STORE_CATEGORIES[0]);
  const [country, setCountry] = useState<string>('India');
  const [region, setRegion] = useState('');
  const [imageUrl, setImageUrl] = useState(IMAGE_CHOICES[0].url);
  const [bannerMode, setBannerMode] = useState<'preset' | 'custom'>('preset');
  const [customBannerUrl, setCustomBannerUrl] = useState('');
  const [accentColor, setAccentColor] = useState('#5a432c');
  const [interiorTheme, setInteriorTheme] = useState<StoreInteriorTheme>('sand');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [socialHandle, setSocialHandle] = useState('');
  const [hasOfflineStore, setHasOfflineStore] = useState(false);
  const [locationAddress, setLocationAddress] = useState('');
  const [locationCity, setLocationCity] = useState('');
  const [locationLat, setLocationLat] = useState<string>('');
  const [locationLng, setLocationLng] = useState<string>('');
  const [clipsText, setClipsText] = useState('');
  const [items, setItems] = useState<StoreItem[]>([]);
  const [ageConfirmed, setAgeConfirmed] = useState(ageConfirmedDefault);

  // Item draft (unlimited products & unlimited images per product)
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCurrency, setItemCurrency] = useState('USD');
  const [itemDesc, setItemDesc] = useState('');
  const [itemClip, setItemClip] = useState('');
  const [itemImageUrls, setItemImageUrls] = useState<string[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resultMsg, setResultMsg] = useState('');
  const [geoBusy, setGeoBusy] = useState(false);

  const loadStoreIntoForm = (s: Store | null) => {
    setEditingId(s?.id);
    setName(s?.name || '');
    setTagline(s?.tagline || '');
    setDescription(s?.description || '');
    setCategory(s?.category || STORE_CATEGORIES[0]);
    setCountry(s?.country || 'India');
    setRegion(s?.region || '');
    const initialImg = s?.imageUrl || IMAGE_CHOICES[0].url;
    const isPreset = IMAGE_CHOICES.some((c) => c.url === initialImg);
    setBannerMode(isPreset ? 'preset' : 'custom');
    setCustomBannerUrl(isPreset ? '' : initialImg);
    setImageUrl(isPreset ? initialImg : IMAGE_CHOICES[0].url);
    setAccentColor(s?.accentColor || '#5a432c');
    setInteriorTheme(s?.interiorTheme || 'sand');
    setContactEmail(s?.contactEmail || '');
    setContactPhone(s?.contactPhone || '');
    setWebsiteUrl(s?.websiteUrl || '');
    setSocialHandle(s?.socialHandle || '');
    setHasOfflineStore(Boolean(s?.hasOfflineStore));
    setLocationAddress(s?.locationAddress || '');
    setLocationCity(s?.locationCity || '');
    setLocationLat(typeof s?.locationLat === 'number' ? String(s.locationLat) : '');
    setLocationLng(typeof s?.locationLng === 'number' ? String(s.locationLng) : '');
    setClipsText((s?.categoryClips || []).join(', '));
    setItems(s?.items || []);
    setAgeConfirmed(s ? s.ageConfirmedOver12 : ageConfirmedDefault);
    setError('');
    setResultMsg('');
  };

  useEffect(() => {
    if (initialEditStore) {
      loadStoreIntoForm(initialEditStore);
      setView('form');
    } else if (mode === 'add') {
      loadStoreIntoForm(null);
      setView('form');
    } else {
      setView('list');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialEditStore]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationLat(pos.coords.latitude.toFixed(5));
        setLocationLng(pos.coords.longitude.toFixed(5));
        setHasOfflineStore(true);
        setGeoBusy(false);
      },
      () => {
        setError('Unable to read your current location. Choose a city preset or enter coordinates manually.');
        setGeoBusy(false);
      }
    );
  };

  const resetItemDraft = () => {
    setEditingItemId(null);
    setItemName('');
    setItemPrice('');
    setItemDesc('');
    setItemClip('');
    setItemImageUrls([]);
  };

  const handleEditItem = (item: StoreItem) => {
    setEditingItemId(item.id);
    setItemName(item.name);
    setItemPrice(String(item.price));
    setItemCurrency(item.currency || 'USD');
    setItemDesc(item.description || '');
    setItemClip(item.categoryClip || '');
    const merged = Array.from(
      new Set([
        ...(Array.isArray(item.imageUrls) ? item.imageUrls : []),
        ...(item.imageUrl ? [item.imageUrl] : []),
      ].filter(Boolean))
    );
    setItemImageUrls(merged);
  };

  const handleAddOrUpdateItem = () => {
    if (!itemName.trim() || !itemPrice.trim()) {
      setError('Please enter a product name and price.');
      return;
    }
    const priceNum = Number(itemPrice);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setError('Please enter a valid non-negative price.');
      return;
    }
    setError('');
    const cleanedUrls = itemImageUrls
      .map((u) => u.trim())
      .filter((u) => u && (/^https?:\/\//i.test(u) || u.startsWith('/')));
    const uniqueUrls = Array.from(new Set(cleanedUrls));

    if (editingItemId) {
      setItems((prev) =>
        prev.map((existing) =>
          existing.id === editingItemId
            ? {
                ...existing,
                name: itemName.trim().slice(0, 80),
                price: priceNum,
                currency: itemCurrency,
                description: itemDesc.trim().slice(0, 500) || 'Contact seller for details.',
                categoryClip: itemClip.trim().slice(0, 40) || category,
                imageUrl: uniqueUrls[0] || undefined,
                imageUrls: uniqueUrls,
              }
            : existing
        )
      );
    } else {
      setItems((prev) => [
        ...prev,
        {
          id: `item-${Date.now()}-${prev.length}`,
          name: itemName.trim().slice(0, 80),
          price: priceNum,
          currency: itemCurrency,
          description: itemDesc.trim().slice(0, 500) || 'Contact seller for details.',
          categoryClip: itemClip.trim().slice(0, 40) || category,
          imageUrl: uniqueUrls[0] || undefined,
          imageUrls: uniqueUrls,
        },
      ]);
    }
    resetItemDraft();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResultMsg('');
    if (!ageConfirmed) {
      setError(t.ageRuleText);
      return;
    }
    if (name.trim().length < 2 || tagline.trim().length < 2 || description.trim().length < 4) {
      setError('Please complete store name, tagline, and description.');
      return;
    }

    const clips = clipsText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
      .slice(0, 8);

    const latNum = locationLat.trim() ? Number(locationLat) : undefined;
    const lngNum = locationLng.trim() ? Number(locationLng) : undefined;

    const trimmedCustom = customBannerUrl.trim();
    const isSafeCustomUrl =
      trimmedCustom === '' ||
      /^https?:\/\//i.test(trimmedCustom) ||
      trimmedCustom.startsWith('/');
    if (bannerMode === 'custom' && trimmedCustom && !isSafeCustomUrl) {
      setError('Custom banner URL must start with https://, http://, or /.');
      return;
    }
    const resolvedBannerUrl =
      bannerMode === 'custom'
        ? trimmedCustom || undefined
        : imageUrl.trim().slice(0, 500) || undefined;

    setBusy(true);
    try {
      const outcome = await onSaveStore(
        {
          name: name.trim().slice(0, 100),
          tagline: tagline.trim().slice(0, 200),
          description: description.trim().slice(0, 1500),
          category,
          country,
          region: region.trim().slice(0, 80) || undefined,
          imageUrl: resolvedBannerUrl ? resolvedBannerUrl.slice(0, 500) : undefined,
          accentColor,
          interiorTheme,
          contactEmail: contactEmail.trim().slice(0, 160) || undefined,
          contactPhone: contactPhone.trim().slice(0, 40) || undefined,
          websiteUrl: websiteUrl.trim().slice(0, 300) || undefined,
          socialHandle: socialHandle.trim().slice(0, 80) || undefined,
          hasOfflineStore,
          locationAddress: hasOfflineStore ? locationAddress.trim().slice(0, 240) || undefined : undefined,
          locationCity: hasOfflineStore ? locationCity.trim().slice(0, 80) || undefined : undefined,
          locationLat: hasOfflineStore && typeof latNum === 'number' && Number.isFinite(latNum) ? latNum : undefined,
          locationLng: hasOfflineStore && typeof lngNum === 'number' && Number.isFinite(lngNum) ? lngNum : undefined,
          items,
          categoryClips: clips,
          ageConfirmedOver12: true,
        },
        editingId
      );

      setResultMsg(
        `Saved as "${outcome.status}". Routed via ${outcome.aiMatchedSkill || 'Hero Router Skill'}. ${
          outcome.aiRiskReason || ''
        }`
      );
      window.setTimeout(() => {
        onClose();
      }, 2100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save store.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[var(--cb-surface-solid)] border border-[var(--cb-border-strong)] shadow-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">
              {view === 'list' ? t.manageStore : editingId ? `Edit Store` : t.addStore}
            </h2>
            <p className="text-xs text-[var(--cb-ink-subtle)] mt-0.5">
              Every store is screened by the Hero Router Skill and AI safety filter.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {view === 'list' && (
              <button
                type="button"
                onClick={() => {
                  loadStoreIntoForm(null);
                  setView('form');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.addStore}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="p-2 rounded-xl hover:bg-[var(--cb-surface-alt)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {view === 'list' ? (
          <div className="space-y-3">
            {myStores.length === 0 ? (
              <div className="rounded-2xl p-8 text-center border border-dashed border-[var(--cb-border-strong)] space-y-3">
                <p className="text-sm text-[var(--cb-ink-muted)]">
                  You haven&apos;t opened a storefront on ClientBucket yet.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    loadStoreIntoForm(null);
                    setView('form');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {t.addStore}
                </button>
              </div>
            ) : (
              myStores.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl border border-[var(--cb-border)] bg-white/70"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm truncate">{s.name}</span>
                      <span aria-hidden="true" className="text-xs text-[var(--cb-ink-subtle)]">·</span>
                      <span
                        className={`text-xs font-medium ${
                          s.status === 'approved'
                            ? 'text-emerald-800'
                            : s.status === 'hold'
                            ? 'text-amber-800'
                            : 'text-rose-800'
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--cb-ink-muted)] truncate mt-0.5">
                      {s.category} · {s.country}
                      {s.aiMatchedSkill ? ` · ${s.aiMatchedSkill}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        loadStoreIntoForm(s);
                        setView('form');
                      }}
                      className="frosted-btn px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteStore(s.id)}
                      className="px-3 py-1.5 rounded-xl text-xs font-medium text-rose-800 hover:bg-rose-50 cursor-pointer"
                    >
                      {t.delete}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
                Store name *
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  placeholder="e.g. Backwater Loom Studio"
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)]"
                />
              </label>

              <label className="space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
                Category *
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)]"
                >
                  {STORE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
              Tagline *
              <input
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                maxLength={200}
                placeholder="Short headline visitors see on the shop street"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)]"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
              About your shop *
              <textarea
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                maxLength={1500}
                placeholder="Describe what you craft or sell, shipping/pickup details, and policies."
                className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
                Country *
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)]"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
                State / Region
                <input
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. Kerala"
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)]"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
                {t.interiorTheme}
                <select
                  value={interiorTheme}
                  onChange={(e) => setInteriorTheme(e.target.value as StoreInteriorTheme)}
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)]"
                >
                  <option value="sand">{t.surfaceSand}</option>
                  <option value="paper">{t.surfacePaper}</option>
                  <option value="lilac">{t.surfaceLilac}</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
                Store banner
                <select
                  value={bannerMode === 'custom' ? '__custom__' : imageUrl}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setBannerMode('custom');
                    } else {
                      setBannerMode('preset');
                      setImageUrl(e.target.value);
                    }
                  }}
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)]"
                >
                  {IMAGE_CHOICES.map((img) => (
                    <option key={img.url} value={img.url}>
                      {img.label}
                    </option>
                  ))}
                  <option value="__custom__">Custom</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
                Banner accent colour
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[var(--cb-border)] bg-white cursor-pointer px-1"
                />
              </label>
            </div>

            <div className="rounded-2xl p-4 bg-white/60 border border-[var(--cb-border)]">
              <VendoraMediaUploader
                folder="stores"
                label="Upload store banner image"
                initialPreviewUrl={bannerMode === 'custom' ? customBannerUrl : ''}
                onUploaded={(media) => {
                  setBannerMode('custom');
                  setCustomBannerUrl(media.publicUrl);
                }}
                onClear={() => {
                  setCustomBannerUrl('');
                  setBannerMode('preset');
                }}
              />
            </div>

            {bannerMode === 'custom' && (
              <div className="space-y-2">
                <label className="block space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
                  Custom banner image URL
                  <input
                    type="url"
                    value={customBannerUrl}
                    onChange={(e) => setCustomBannerUrl(e.target.value)}
                    maxLength={500}
                    placeholder="https://example.com/my-store-banner.jpg"
                    className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)]"
                  />
                </label>
                {(/^https?:\/\//i.test(customBannerUrl.trim()) || customBannerUrl.trim().startsWith('/')) && (
                  <div className="relative h-28 rounded-2xl overflow-hidden border border-[var(--cb-border)] bg-[var(--cb-surface-alt)]">
                    <div className="h-4 cb-awning-stripes" style={{ backgroundColor: accentColor }} />
                    <img
                      src={customBannerUrl.trim()}
                      alt="Custom store banner preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-24 object-cover"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Category Clips */}
            <label className="block space-y-1 text-xs font-medium text-[var(--cb-ink-muted)]">
              Category clips (comma-separated, up to 8)
              <input
                value={clipsText}
                onChange={(e) => setClipsText(e.target.value)}
                placeholder="Handwoven, Linen, Gift Sets"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm text-[var(--cb-ink)] bg-white border border-[var(--cb-border)]"
              />
            </label>

            {/* Direct Contact */}
            <div className="pt-3 border-t border-[var(--cb-border)] space-y-3">
              <h3 className="text-sm font-semibold">{t.directContact}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Email address"
                  className="rounded-xl px-3.5 py-2.5 text-sm bg-white border border-[var(--cb-border)]"
                />
                <input
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Phone / WhatsApp"
                  className="rounded-xl px-3.5 py-2.5 text-sm bg-white border border-[var(--cb-border)]"
                />
                <input
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="Website URL (https://...)"
                  className="rounded-xl px-3.5 py-2.5 text-sm bg-white border border-[var(--cb-border)]"
                />
                <input
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  placeholder="Social handle (@shop)"
                  className="rounded-xl px-3.5 py-2.5 text-sm bg-white border border-[var(--cb-border)]"
                />
              </div>
            </div>

            {/* Offline Store Location Choice */}
            <div className="pt-3 border-t border-[var(--cb-border)] space-y-3">
              <label className="inline-flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasOfflineStore}
                  onChange={(e) => setHasOfflineStore(e.target.checked)}
                  className="w-4 h-4 accent-[var(--cb-accent)]"
                />
                <MapPin className="w-4 h-4 text-[var(--cb-accent)]" />
                I have an offline store location visitors can visit
              </label>

              {hasOfflineStore && (
                <div className="rounded-2xl p-4 bg-white/60 border border-[var(--cb-border)] space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[var(--cb-ink-subtle)]">Quick city:</span>
                    {CITY_PRESETS.slice(0, 5).map((p) => (
                      <button
                        key={p.city}
                        type="button"
                        onClick={() => {
                          setLocationCity(p.city);
                          setCountry(p.country);
                          setLocationLat(String(p.lat));
                          setLocationLng(String(p.lng));
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs border border-[var(--cb-border)] bg-white hover:bg-[var(--cb-surface-alt)] cursor-pointer"
                      >
                        {p.city}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleUseMyLocation}
                      disabled={geoBusy}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[var(--cb-accent)] border border-[var(--cb-border-strong)] bg-white hover:bg-[var(--cb-accent-soft)] cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      {geoBusy ? 'Locating...' : 'Use my location'}
                    </button>
                  </div>

                  <input
                    value={locationAddress}
                    onChange={(e) => setLocationAddress(e.target.value)}
                    placeholder="Street address for visitors"
                    className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-white border border-[var(--cb-border)]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      value={locationCity}
                      onChange={(e) => setLocationCity(e.target.value)}
                      placeholder="City"
                      className="rounded-xl px-3.5 py-2.5 text-sm bg-white border border-[var(--cb-border)]"
                    />
                    <input
                      value={locationLat}
                      onChange={(e) => setLocationLat(e.target.value)}
                      placeholder="Latitude (e.g. 9.9658)"
                      className="rounded-xl px-3.5 py-2.5 text-sm font-mono bg-white border border-[var(--cb-border)]"
                    />
                    <input
                      value={locationLng}
                      onChange={(e) => setLocationLng(e.target.value)}
                      placeholder="Longitude (e.g. 76.2421)"
                      className="rounded-xl px-3.5 py-2.5 text-sm font-mono bg-white border border-[var(--cb-border)]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Products / Featured Items (Unlimited products & images) */}
            <div className="pt-3 border-t border-[var(--cb-border)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">
                  {t.featuredItems} ({items.length})
                </h3>
                <span className="text-[11px] text-[var(--cb-ink-subtle)]">
                  No product or photo limit
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Product name"
                  className="sm:col-span-2 rounded-xl px-3 py-2 text-xs bg-white border border-[var(--cb-border)]"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  placeholder="Price"
                  className="rounded-xl px-3 py-2 text-xs bg-white border border-[var(--cb-border)]"
                />
                <select
                  value={itemCurrency}
                  onChange={(e) => setItemCurrency(e.target.value)}
                  className="rounded-xl px-3 py-2 text-xs bg-white border border-[var(--cb-border)]"
                >
                  <option value="USD">USD</option>
                  <option value="INR">INR</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                  <option value="JPY">JPY</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  placeholder="Short description"
                  className="flex-1 min-w-[180px] rounded-xl px-3 py-2 text-xs bg-white border border-[var(--cb-border)]"
                />
                <input
                  value={itemClip}
                  onChange={(e) => setItemClip(e.target.value)}
                  placeholder="Clip tag"
                  className="w-32 rounded-xl px-3 py-2 text-xs bg-white border border-[var(--cb-border)]"
                />
                <button
                  type="button"
                  onClick={handleAddOrUpdateItem}
                  className="frosted-btn px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {editingItemId ? 'Update item' : 'Add item'}
                </button>
                {editingItemId && (
                  <button
                    type="button"
                    onClick={resetItemDraft}
                    className="px-3 py-2 rounded-xl text-xs font-medium text-[var(--cb-ink-muted)] hover:bg-[var(--cb-surface-alt)] cursor-pointer"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              <div className="rounded-2xl p-3 bg-white/60 border border-[var(--cb-border)] space-y-3">
                <VendoraMediaUploader
                  folder="products"
                  label={`Product images (${itemImageUrls.length} added)`}
                  helperText="Select one or many images — JPEG, PNG, WebP, GIF up to 5 MB each"
                  multiple
                  resetAfterUpload
                  onUploadedMany={(mediaList) => {
                    setItemImageUrls((prev) =>
                      Array.from(new Set([...prev, ...mediaList.map((m) => m.publicUrl)]))
                    );
                  }}
                />

                {itemImageUrls.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {itemImageUrls.map((url, idx) => (
                      <div
                        key={url}
                        className="relative group rounded-xl overflow-hidden border border-[var(--cb-border)] bg-white aspect-square"
                      >
                        <img
                          src={url}
                          alt={`Product preview ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[9px] font-medium">
                            Cover
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setItemImageUrls((prev) => prev.filter((u) => u !== url))
                          }
                          aria-label={`Remove product image ${idx + 1}`}
                          className="absolute top-1 right-1 p-1 rounded-full bg-black/65 text-white hover:bg-rose-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {items.length > 0 && (
                <div className="space-y-1.5">
                  {items.map((it) => {
                    const gallery = Array.from(
                      new Set([
                        ...(Array.isArray(it.imageUrls) ? it.imageUrls : []),
                        ...(it.imageUrl ? [it.imageUrl] : []),
                      ].filter((u) => /^https?:\/\//i.test(u) || u.startsWith('/')))
                    );
                    return (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/70 border border-[var(--cb-border)] text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {gallery[0] && (
                            <div className="relative shrink-0">
                              <img
                                src={gallery[0]}
                                alt={it.name}
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-lg object-cover border border-[var(--cb-border)]"
                              />
                              {gallery.length > 1 && (
                                <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[var(--cb-accent)] text-white text-[9px] font-mono leading-tight">
                                  {gallery.length}
                                </span>
                              )}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {it.name} — <span className="font-mono">{it.currency} {it.price}</span>
                            </p>
                            <p className="text-[11px] text-[var(--cb-ink-subtle)] truncate">
                              {gallery.length} {gallery.length === 1 ? 'image' : 'images'} · {it.categoryClip}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEditItem(it)}
                            aria-label={`Edit ${it.name}`}
                            className="text-[var(--cb-ink-muted)] hover:bg-[var(--cb-surface-alt)] p-1.5 rounded-lg cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setItems((prev) => prev.filter((x) => x.id !== it.id));
                              if (editingItemId === it.id) resetItemDraft();
                            }}
                            aria-label={`Remove ${it.name}`}
                            className="text-rose-700 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Age Confirmation Gate (>12) */}
            <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[var(--cb-accent-soft)] border border-[var(--cb-border)] text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[var(--cb-accent)]"
              />
              <span className="leading-relaxed">
                <strong>{t.over12Confirmed}.</strong> {t.crossBorderBody}
              </span>
            </label>

            {error && <p className="text-xs font-medium text-rose-800">{error}</p>}
            {resultMsg && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{resultMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              {myStores.length > 0 && (
                <button
                  type="button"
                  onClick={() => setView('list')}
                  className="frosted-btn px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Back to my stores
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="frosted-btn px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Checking safety & saving...' : editingId ? 'Save changes' : 'Submit store'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
