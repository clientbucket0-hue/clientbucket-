import type { SupabaseClient } from '@supabase/supabase-js';
import type { BargainMessage, BargainStatus } from '../types';

export interface BargainRow {
  id: string;
  store_id: string;
  store_name?: string | null;
  product_id: string;
  product_name?: string | null;
  product_image_url?: string | null;
  currency?: string | null;
  original_price: number | string;
  buyer_id: string;
  buyer_name?: string | null;
  seller_id: string;
  seller_name?: string | null;
  offered_price: number | string;
  counter_price?: number | string | null;
  message?: string | null;
  seller_note?: string | null;
  status: BargainStatus;
  created_at?: string;
  updated_at?: string;
  store?:
    | { id: string; store_name: string; slug?: string | null }
    | Array<{ id: string; store_name: string; slug?: string | null }>
    | null;
  product?:
    | { id: string; title: string; price?: number | string; currency?: string | null }
    | Array<{ id: string; title: string; price?: number | string; currency?: string | null }>
    | null;
  messages?: BargainMessageRow[] | null;
}

export interface BargainMessageRow {
  id: string;
  bargain_id?: string;
  sender_id: string;
  message_type: BargainMessage['messageType'];
  price?: number | string | null;
  body?: string | null;
  created_at?: string;
}

export interface SendBargainOfferPayload {
  storeId?: string;
  storeName?: string;
  productId?: string;
  productTitle?: string;
  sellerId: string;
  originalPrice: number | string;
  offeredPrice: number | string;
  currency?: string;
  note?: string;
}

export type SendBargainOfferResult =
  | { ok: true; bargain: BargainRow; message: BargainMessageRow | null }
  | {
      ok: false;
      step:
        | 'auth'
        | 'seller_id'
        | 'self_offer'
        | 'price'
        | 'public_sales_stores'
        | 'store_products'
        | 'bargains'
        | 'bargain_messages';
      message: string;
    };

export interface AccountBargainsResult {
  ok: boolean;
  userId?: string;
  sent: BargainRow[];
  received: BargainRow[];
  bargains: BargainRow[];
}

export type AcceptBargainOfferResult =
  | { ok: true; bargain: BargainRow }
  | { ok: false; message: string };

function isMissingTable(error: { code?: string; message?: string } | null | undefined): boolean {
  const code = error?.code || '';
  const msg = error?.message || '';
  return code === '42P01' || code === 'PGRST205' || /could not find the table/i.test(msg);
}

function isMissingColumn(error: { code?: string; message?: string } | null | undefined): boolean {
  const code = error?.code || '';
  const msg = error?.message || '';
  return code === '42703' || code === 'PGRST204' || /could not find the .* column/i.test(msg);
}

export async function sendBargainOffer(
  supabase: SupabaseClient,
  payload: SendBargainOfferPayload
): Promise<SendBargainOfferResult> {
  const {
    storeId,
    storeName = 'ClientBucket Store',
    productId,
    productTitle = 'Item',
    sellerId,
    originalPrice,
    offeredPrice,
    currency = 'USD',
    note = '',
  } = payload;

  const { data: authData, error: authError } = await supabase.auth.getUser();
  const buyer = authData?.user;
  if (authError || !buyer) {
    return { ok: false, step: 'auth', message: 'Please sign in before sending an offer.' };
  }
  if (!sellerId) {
    return { ok: false, step: 'seller_id', message: 'Product seller_id is missing.' };
  }
  if (buyer.id === sellerId) {
    return { ok: false, step: 'self_offer', message: 'You cannot bargain on your own item.' };
  }

  const safeStoreId = String(storeId || `store-${sellerId}`).slice(0, 128);
  const safeProductId = String(productId || `item-${Date.now()}`).slice(0, 128);
  const safeCurrency = String(currency || 'USD').slice(0, 10);
  const basePrice = Math.round((Number(originalPrice) || 0) * 100) / 100;
  const offerPrice = Math.round((Number(offeredPrice) || 0) * 100) / 100;
  const safeNote = String(note || '').trim().slice(0, 600);

  if (!Number.isFinite(offerPrice) || offerPrice <= 0 || offerPrice > 999999999.99) {
    return { ok: false, step: 'price', message: 'Enter a valid offer price.' };
  }
  if (basePrice > 0 && offerPrice >= basePrice) {
    return {
      ok: false,
      step: 'price',
      message: `Your offer must be lower than ${safeCurrency} ${basePrice.toFixed(2)}.`,
    };
  }

  // Buyers must not upsert another seller's store/product rows under RLS.
  // Insert directly into bargains; if FK 23503 occurs, ask the server-side RPC to sync from public.stores.
  const insertPayload = {
    store_id: safeStoreId,
    product_id: safeProductId,
    buyer_id: buyer.id,
    seller_id: sellerId,
    original_price: basePrice,
    offered_price: offerPrice,
    currency: safeCurrency,
    status: 'pending',
  };

  const runBargainInsert = async (row: Record<string, unknown>) => {
    let res = await supabase
      .from('bargains')
      .insert(row)
      .select('*')
      .single();

    if (res.error && isMissingColumn(res.error)) {
      const { currency: _omitCurrency, ...fallbackPayload } = row;
      void _omitCurrency;
      res = await supabase
        .from('bargains')
        .insert(fallbackPayload)
        .select('*')
        .single();
    }
    return res;
  };

  let { data: bargain, error: bargainError } = await runBargainInsert(insertPayload);

  if (bargainError?.code === '23503') {
    const { data: synced, error: syncErr } = await supabase.rpc('sync_approved_store_for_bargain', {
      p_store_id: safeStoreId,
    });
    if (!syncErr && synced) {
      const retry = await runBargainInsert(insertPayload);
      bargain = retry.data;
      bargainError = retry.error;
    }
  }

  if (bargainError || !bargain) {
    const message =
      bargainError?.code === '23503'
        ? 'Run Section 12 of supabase/schema.sql in your Supabase SQL Editor to sync existing stores into public_sales_stores and store_products.'
        : bargainError?.message || 'Unable to create bargain offer.';
    return { ok: false, step: 'bargains', message };
  }

  const { data: messageRow, error: messageError } = await supabase
    .from('bargain_messages')
    .insert({
      bargain_id: bargain.id,
      sender_id: buyer.id,
      message_type: 'offer',
      price: offerPrice,
      body: safeNote || `Offered ${safeCurrency} ${offerPrice.toFixed(2)}`,
    })
    .select('*')
    .single();

  if (messageError && !isMissingTable(messageError)) {
    return { ok: false, step: 'bargain_messages', message: messageError.message };
  }

  return {
    ok: true,
    bargain: bargain as BargainRow,
    message: (messageRow ?? null) as BargainMessageRow | null,
  };
}

export async function loadAccountBargains(
  supabase: SupabaseClient
): Promise<AccountBargainsResult> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  const user = authData?.user;
  if (authError || !user) return { ok: false, sent: [], received: [], bargains: [] };

  const { data, error } = await supabase
    .from('bargains')
    .select(`
      *,
      store:public_sales_stores(id, store_name, slug),
      product:store_products(id, title, price, currency),
      messages:bargain_messages(id, sender_id, message_type, price, body, created_at)
    `)
    .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
    .order('created_at', { ascending: false })
    .limit(100);

  let rows: BargainRow[] = [];

  if (!error) {
    rows = (data ?? []) as BargainRow[];
  } else if (error.code === 'PGRST200') {
    // Fallback when PostgREST foreign-key relationships aren't present in schema cache
    const { data: plainRows, error: plainErr } = await supabase
      .from('bargains')
      .select('*')
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
      .order('created_at', { ascending: false })
      .limit(100);
    if (plainErr) {
      return { ok: false, sent: [], received: [], bargains: [] };
    }
    rows = (plainRows ?? []) as BargainRow[];
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const { data: msgRows, error: msgErr } = await supabase
        .from('bargain_messages')
        .select('id, bargain_id, sender_id, message_type, price, body, created_at')
        .in('bargain_id', ids)
        .order('created_at', { ascending: true });
      if (!msgErr && Array.isArray(msgRows)) {
        const byBargain = new Map<string, BargainMessageRow[]>();
        for (const msg of msgRows as BargainMessageRow[]) {
          const bid = msg.bargain_id || '';
          const list = byBargain.get(bid) ?? [];
          list.push(msg);
          byBargain.set(bid, list);
        }
        rows = rows.map((r) => ({ ...r, messages: byBargain.get(r.id) ?? [] }));
      }
    }
  } else {
    return { ok: false, sent: [], received: [], bargains: [] };
  }

  return {
    ok: true,
    userId: user.id,
    sent: rows.filter((b) => b.buyer_id === user.id),
    received: rows.filter((b) => b.seller_id === user.id),
    bargains: rows,
  };
}

export async function acceptBargainOffer(
  supabase: SupabaseClient,
  bargainId: string
): Promise<AcceptBargainOfferResult> {
  const { data, error } = await supabase.rpc('accept_bargain', {
    p_bargain_id: String(bargainId),
  });
  if (error) return { ok: false, message: error.message };
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') {
    return { ok: false, message: 'Bargain acceptance returned no record.' };
  }
  return { ok: true, bargain: row as BargainRow };
}

export async function handleSendOfferClick({
  supabase,
  currentProduct,
  currentStore,
  offerInputValue,
  noteInputValue,
  onInboxUpdated,
  onNotify,
}: {
  supabase: SupabaseClient;
  currentProduct: {
    id: string;
    store_id: string;
    title: string;
    seller_id: string;
    price: number | string;
    currency?: string;
  };
  currentStore?: { store_name?: string } | null;
  offerInputValue: number | string;
  noteInputValue?: string;
  onInboxUpdated?: (inbox: AccountBargainsResult) => void;
  onNotify?: (message: string, isError?: boolean) => void;
}): Promise<SendBargainOfferResult> {
  const res = await sendBargainOffer(supabase, {
    storeId: currentProduct.store_id,
    storeName: currentStore?.store_name || 'ClientBucket Store',
    productId: currentProduct.id,
    productTitle: currentProduct.title,
    sellerId: currentProduct.seller_id,
    originalPrice: currentProduct.price,
    offeredPrice: offerInputValue,
    currency: currentProduct.currency || 'USD',
    note: noteInputValue,
  });

  if (!res.ok) {
    onNotify?.(`Failed at ${res.step}: ${res.message}`, true);
    return res;
  }

  const inbox = await loadAccountBargains(supabase);
  if (onInboxUpdated) onInboxUpdated(inbox);
  onNotify?.('Offer saved to Supabase and synced to your account.', false);
  return res;
}
