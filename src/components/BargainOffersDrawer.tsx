import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Handshake,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { BargainMessage, BargainOffer } from '../types';
import { supabase } from '../supabaceClient.js';

interface BargainOffersDrawerProps {
  open: boolean;
  currentUserId: string | null;
  offers: BargainOffer[];
  loading?: boolean;
  onClose: () => void;
  onSellerRespond: (
    offer: BargainOffer,
    action: 'approved' | 'rejected' | 'countered',
    counterPrice?: number,
    sellerNote?: string
  ) => Promise<void>;
  onBuyerRespond: (
    offer: BargainOffer,
    action: 'accepted' | 'declined'
  ) => Promise<void>;
  onDeleteOffer: (offerId: string) => Promise<void>;
}

const STATUS_STYLES: Record<BargainOffer['status'], { label: string; className: string }> = {
  pending: {
    label: 'Pending',
    className: 'bg-amber-100 text-amber-900 border-amber-200',
  },
  approved: {
    label: 'Approved',
    className: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-rose-100 text-rose-900 border-rose-200',
  },
  countered: {
    label: 'Counter Offer',
    className: 'bg-indigo-100 text-indigo-900 border-indigo-200',
  },
  accepted: {
    label: 'Accepted',
    className: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  },
  declined: {
    label: 'Declined',
    className: 'bg-stone-200 text-stone-700 border-stone-300',
  },
};

function isSafeImgUrl(url?: string): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url) || url.startsWith('/');
}

export function BargainOffersDrawer({
  open,
  currentUserId,
  offers,
  loading = false,
  onClose,
  onSellerRespond,
  onBuyerRespond,
  onDeleteOffer,
}: BargainOffersDrawerProps) {
  const [tab, setTab] = useState<'received' | 'sent'>('received');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [counterOpenId, setCounterOpenId] = useState<string | null>(null);
  const [counterPriceInput, setCounterPriceInput] = useState('');
  const [counterNoteInput, setCounterNoteInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [directOffers, setDirectOffers] = useState<BargainOffer[]>([]);
  const [directLoading, setDirectLoading] = useState(false);
  const [activeUserId, setActiveUserId] = useState<string | null>(currentUserId);

  const fetchDirectBargains = useCallback(async () => {
    setDirectLoading(true);
    setErrorMsg('');
    try {
      const {
        data: { user },
        error: authErr,
      } = await supabase.auth.getUser();
      if (authErr || !user) {
        if (authErr) console.error('BargainOffersDrawer auth error:', authErr);
        setActiveUserId(null);
        setDirectOffers([]);
        setErrorMsg(authErr ? `Auth error: ${authErr.message}` : 'Please sign in to view your bargains.');
        return;
      }
      setActiveUserId(user.id);

      const { data: bargainRows, error: bErr } = await supabase
        .from('bargains')
        .select('*')
        .or('buyer_id.eq.' + user.id + ',seller_id.eq.' + user.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (bErr) {
        console.error('bargains read error:', bErr);
        setErrorMsg(`Failed reading bargains (${bErr.code || 'err'}): ${bErr.message}`);
        setDirectOffers([]);
        return;
      }

      const rows = (bargainRows ?? []) as Array<Record<string, unknown>>;
      const messagesByBargain = new Map<string, BargainMessage[]>();

      if (rows.length > 0) {
        const ids = rows.map((r) => String(r.id));
        const { data: msgRows, error: mErr } = await supabase
          .from('bargain_messages')
          .select('*')
          .in('bargain_id', ids)
          .order('created_at', { ascending: true });

        if (mErr) {
          console.error('bargain_messages read error:', mErr);
          setErrorMsg(`Failed reading bargain_messages (${mErr.code || 'err'}): ${mErr.message}`);
        } else if (Array.isArray(msgRows)) {
          for (const raw of msgRows as Array<Record<string, unknown>>) {
            const bid = String(raw.bargain_id || '');
            const list = messagesByBargain.get(bid) ?? [];
            list.push({
              id: String(raw.id),
              bargainId: bid,
              senderId: String(raw.sender_id || ''),
              messageType: (raw.message_type as BargainMessage['messageType']) || 'note',
              price: raw.price !== null && raw.price !== undefined ? Number(raw.price) : undefined,
              body: String(raw.body || ''),
              createdAt: raw.created_at,
            });
            messagesByBargain.set(bid, list);
          }
        }
      }

      const enrichmentById = new Map<string, BargainOffer>();
      for (const o of offers) enrichmentById.set(o.id, o);

      const mapped: BargainOffer[] = rows.map((r) => {
        const id = String(r.id);
        const enrich = enrichmentById.get(id);
        const currency = String(r.currency || enrich?.currency || 'USD');
        const offeredPrice = Number(r.offered_price);
        const msgs = messagesByBargain.get(id) ?? [];
        const firstNote = msgs.find((m) => m.messageType === 'offer' && m.body)?.body;
        const productName = String(r.product_name || enrich?.productName || `Product ${String(r.product_id || '').slice(0, 8)}`);
        const storeName = String(r.store_name || enrich?.storeName || 'Store');
        const buyerName = String(r.buyer_name || enrich?.buyerName || 'Buyer');
        const sellerName = String(r.seller_name || enrich?.sellerName || 'Seller');
        return {
          id,
          storeId: String(r.store_id || ''),
          storeName,
          productId: String(r.product_id || ''),
          productName,
          productImageUrl: enrich?.productImageUrl,
          currency,
          originalPrice: Number(r.original_price || 0),
          buyerId: String(r.buyer_id || ''),
          buyerName,
          sellerId: String(r.seller_id || ''),
          sellerName,
          offeredPrice,
          counterPrice:
            r.counter_price !== null && r.counter_price !== undefined
              ? Number(r.counter_price)
              : undefined,
          message:
            firstNote ||
            enrich?.message ||
            `${buyerName} wants "${productName}" for ${currency} ${offeredPrice.toFixed(2)}.`,
          sellerNote: typeof r.seller_note === 'string' ? r.seller_note : undefined,
          messages: msgs,
          status: (r.status as BargainOffer['status']) || 'pending',
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        };
      });

      setDirectOffers(mapped);
    } catch (err) {
      console.error('BargainOffersDrawer unexpected error:', err);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load bargains.');
    } finally {
      setDirectLoading(false);
    }
  }, [offers]);

  useEffect(() => {
    if (open) {
      fetchDirectBargains().catch(() => {});
    }
  }, [open, fetchDirectBargains]);

  if (!open) return null;

  const effectiveUserId = activeUserId ?? currentUserId;
  const receivedOffers = directOffers.filter((o) => o.sellerId === effectiveUserId);
  const sentOffers = directOffers.filter((o) => o.buyerId === effectiveUserId);
  const activeList = tab === 'received' ? receivedOffers : sentOffers;

  const pendingReceivedCount = receivedOffers.filter((o) => o.status === 'pending').length;
  const counteredSentCount = sentOffers.filter((o) => o.status === 'countered').length;

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    setErrorMsg('');
    try {
      await fn();
      setCounterOpenId(null);
      setCounterPriceInput('');
      setCounterNoteInput('');
      await fetchDirectBargains();
    } catch (err) {
      console.error('Bargain action error:', err);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update offer.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCounterSubmit = async (e: React.FormEvent, offer: BargainOffer) => {
    e.preventDefault();
    const parsed = Number(counterPriceInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setErrorMsg('Enter a valid positive counter offer price.');
      return;
    }
    await runAction(offer.id, () =>
      onSellerRespond(offer, 'countered', parsed, counterNoteInput.trim() || undefined)
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg h-full bg-[var(--cb-surface-solid)] border-l border-[var(--cb-border-strong)] shadow-2xl p-6 flex flex-col gap-5 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Handshake className="w-5 h-5 text-[var(--cb-accent)]" />
            <h2 className="font-display text-2xl font-semibold">Bargain Offers</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fetchDirectBargains().catch(() => {})}
              disabled={directLoading}
              aria-label="Refresh bargains"
              className="p-2 rounded-xl hover:bg-[var(--cb-surface-alt)] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${directLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bargain offers"
              className="p-2 rounded-xl hover:bg-[var(--cb-surface-alt)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs: Seller Inbox vs Buyer Sent Offers */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--cb-surface-alt)]">
          <button
            type="button"
            onClick={() => {
              setTab('received');
              setErrorMsg('');
            }}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              tab === 'received'
                ? 'bg-white text-[var(--cb-ink)] shadow-sm'
                : 'text-[var(--cb-ink-muted)] hover:text-[var(--cb-ink)]'
            }`}
          >
            Received (Seller)
            {pendingReceivedCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500 text-white tabular-nums">
                {pendingReceivedCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('sent');
              setErrorMsg('');
            }}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              tab === 'sent'
                ? 'bg-white text-[var(--cb-ink)] shadow-sm'
                : 'text-[var(--cb-ink-muted)] hover:text-[var(--cb-ink)]'
            }`}
          >
            Sent (Buyer)
            {counteredSentCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-indigo-600 text-white tabular-nums">
                {counteredSentCount}
              </span>
            )}
          </button>
        </div>

        {errorMsg && (
          <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2" role="alert">
            {errorMsg}
          </p>
        )}

        {loading || directLoading ? (
          <p className="text-xs text-[var(--cb-ink-muted)] py-8 text-center">Loading offers from Supabase...</p>
        ) : activeList.length === 0 ? (
          <div className="rounded-2xl border border-[var(--cb-border)] bg-white/60 p-8 text-center space-y-1.5">
            <p className="text-sm font-medium text-[var(--cb-ink)]">
              {tab === 'received' ? 'No bargain requests received yet.' : 'You have not sent any bargain offers yet.'}
            </p>
            <p className="text-xs text-[var(--cb-ink-muted)]">
              {tab === 'received'
                ? 'When a customer bargains on one of your products, their request appears here.'
                : 'Open any store product and choose Bargain to send a price offer directly to the seller.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeList.map((offer) => {
              const statusMeta = STATUS_STYLES[offer.status];
              const isBusy = busyId === offer.id;
              const isSeller = tab === 'received';
              const isCounterOpen = counterOpenId === offer.id;

              return (
                <div
                  key={offer.id}
                  className="rounded-2xl border border-[var(--cb-border)] bg-white/80 p-4 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    {isSafeImgUrl(offer.productImageUrl) && (
                      <img
                        src={offer.productImageUrl}
                        alt={offer.productName}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-xl object-cover border border-[var(--cb-border)] shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{offer.productName}</p>
                          <p className="text-[11px] text-[var(--cb-ink-subtle)] truncate">
                            {offer.storeName} · {isSeller ? `From ${offer.buyerName}` : `To ${offer.sellerName}`}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${statusMeta.className}`}>
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums pt-0.5">
                        <span className="text-[var(--cb-ink-subtle)] line-through">
                          {offer.currency} {offer.originalPrice.toFixed(2)}
                        </span>
                        <span className="font-semibold text-[var(--cb-accent)]">
                          Offer: {offer.currency} {offer.offeredPrice.toFixed(2)}
                        </span>
                        {offer.counterPrice !== undefined && offer.counterPrice !== null && (
                          <span className="font-semibold text-indigo-700">
                            Counter: {offer.currency} {offer.counterPrice.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Offer Message */}
                  <p className="text-xs text-[var(--cb-ink)] bg-[var(--cb-surface-alt)] rounded-xl px-3 py-2 leading-relaxed">
                    {offer.message}
                  </p>

                  {offer.messages && offer.messages.length > 0 && (
                    <div className="space-y-1.5 pl-2.5 border-l-2 border-[var(--cb-border-strong)]">
                      {offer.messages.map((msg) => (
                        <div key={msg.id} className="text-[11px] text-[var(--cb-ink-muted)] leading-snug">
                          <span className="font-semibold text-[var(--cb-ink)] capitalize">
                            {msg.messageType}
                          </span>
                          {msg.price !== undefined && (
                            <span className="font-mono font-semibold text-[var(--cb-accent)]">
                              {' '}· {offer.currency} {msg.price.toFixed(2)}
                            </span>
                          )}
                          {msg.body ? <span> — {msg.body}</span> : null}
                        </div>
                      ))}
                    </div>
                  )}

                  {offer.sellerNote && (
                    <p className="text-xs text-indigo-900 bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-2 leading-relaxed">
                      <span className="font-semibold">Seller note:</span> {offer.sellerNote}
                    </p>
                  )}

                  {/* Seller Controls for Pending Offers */}
                  {isSeller && offer.status === 'pending' && (
                    <div className="space-y-2.5 pt-1">
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(offer.id, () => onSellerRespond(offer, 'approved'))}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            if (isCounterOpen) {
                              setCounterOpenId(null);
                            } else {
                              setCounterOpenId(offer.id);
                              setCounterPriceInput(
                                ((offer.originalPrice + offer.offeredPrice) / 2).toFixed(2)
                              );
                              setCounterNoteInput('');
                            }
                          }}
                          className="frosted-btn inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-indigo-800 cursor-pointer disabled:opacity-50"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" />
                          Counter
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(offer.id, () => onSellerRespond(offer, 'rejected'))}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>

                      {isCounterOpen && (
                        <form
                          onSubmit={(e) => handleCounterSubmit(e, offer)}
                          className="rounded-xl p-3 bg-indigo-50/70 border border-indigo-200 space-y-2.5"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-indigo-900 shrink-0">
                              {offer.currency}
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              required
                              value={counterPriceInput}
                              onChange={(e) => setCounterPriceInput(e.target.value)}
                              placeholder="Counter price"
                              className="flex-1 rounded-lg px-2.5 py-1.5 text-xs bg-white border border-indigo-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>
                          <input
                            type="text"
                            maxLength={400}
                            value={counterNoteInput}
                            onChange={(e) => setCounterNoteInput(e.target.value)}
                            placeholder="Optional message to buyer (e.g. best I can do)"
                            className="w-full rounded-lg px-2.5 py-1.5 text-xs bg-white border border-indigo-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setCounterOpenId(null)}
                              className="px-3 py-1.5 rounded-lg text-[11px] font-medium text-indigo-900 hover:bg-indigo-100 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isBusy}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-indigo-700 hover:bg-indigo-800 cursor-pointer disabled:opacity-50"
                            >
                              <Send className="w-3 h-3" />
                              Send Counter
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Buyer Controls for Countered Offers */}
                  {!isSeller && offer.status === 'countered' && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => runAction(offer.id, () => onBuyerRespond(offer, 'accepted'))}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Accept {offer.currency} {Number(offer.counterPrice ?? offer.offeredPrice).toFixed(2)}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => runAction(offer.id, () => onBuyerRespond(offer, 'declined'))}
                        className="frosted-btn inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-800 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Decline
                      </button>
                    </div>
                  )}

                  {/* Footer metadata + delete */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--cb-border)]">
                    <span className="text-[10px] text-[var(--cb-ink-subtle)]">
                      {offer.createdAt ? new Date(String(offer.createdAt)).toLocaleString() : 'Just now'}
                    </span>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => runAction(offer.id, () => onDeleteOffer(offer.id))}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </aside>
    </div>
  );
}
