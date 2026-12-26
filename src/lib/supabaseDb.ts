import { supabase } from '../supabaceClient.js';
import {
  VENDORA_MEDIA_BUCKET,
  createVendoraMediaSignedUrl,
  getVendoraMediaPublicUrl,
  removeVendoraMediaFile,
  uploadVendoraFile,
} from './storage';
import type {
  AiDecision,
  AiSkill,
  BargainMessage,
  BargainOffer,
  FileKind,
  Language,
  Report,
  Review,
  Store,
  StoreInteriorTheme,
  StoreItem,
  SurfaceMode,
  UserFile,
} from '../types';
import {
  acceptBargainOffer,
  handleSendOfferClick,
  loadAccountBargains,
  sendBargainOffer,
  type BargainMessageRow,
  type BargainRow,
  type SendBargainOfferPayload,
} from './bargainService';

export {
  acceptBargainOffer,
  handleSendOfferClick,
  loadAccountBargains,
  sendBargainOffer,
};

export const STORAGE_BUCKET = VENDORA_MEDIA_BUCKET;
const SIGNED_URL_SECONDS = 3600;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getSafeExtension(fileName: string, mimeType: string): string {
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx >= 0 && dotIdx < fileName.length - 1) {
    const rawExt = fileName.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (rawExt.length >= 1 && rawExt.length <= 10) return rawExt;
  }
  const mimeMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
    'application/pdf': 'pdf',
    'text/plain': 'txt',
    'application/json': 'json',
  };
  return mimeMap[mimeType] || 'bin';
}

export function buildStoragePath(
  userId: string,
  featureName: string,
  itemId: string,
  fileName: string,
  mimeType = ''
): string {
  const safeFeature = featureName.toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'files';
  const safeItem = itemId.replace(/[^a-zA-Z0-9_-]/g, '') || generateUuid();
  const ext = getSafeExtension(fileName, mimeType);
  return `${userId}/${safeFeature}/${safeItem}/${generateUuid()}.${ext}`;
}

export async function createSignedFileUrl(storagePath: string): Promise<string | undefined> {
  return createVendoraMediaSignedUrl(storagePath, SIGNED_URL_SECONDS);
}

function toSupabaseError(error: { code?: string; message?: string } | null | undefined, table: string): Error {
  const code = error?.code || '';
  const msg = error?.message || `Unable to complete request on ${table}.`;
  if (code === '42P01' || code === 'PGRST205' || /could not find the table/i.test(msg)) {
    return new Error(`Supabase table "${table}" is not created yet. Run supabase/schema.sql in your Supabase SQL Editor.`);
  }
  if (code === '42501' || /row-level security/i.test(msg)) {
    return new Error(`Permission denied by Supabase RLS on "${table}". Re-run the latest supabase/schema.sql policies and make sure you are signed in.`);
  }
  return new Error(msg);
}

// ---------- Row mappers (snake_case DB <-> camelCase UI) ----------

type DbStoreRow = {
  id: string;
  user_id: string;
  owner_name: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  country: string;
  region?: string | null;
  image_url?: string | null;
  accent_color?: string | null;
  interior_theme: StoreInteriorTheme;
  contact_email?: string | null;
  contact_phone?: string | null;
  website_url?: string | null;
  social_handle?: string | null;
  has_offline_store: boolean;
  location_address?: string | null;
  location_city?: string | null;
  location_lat?: number | null;
  location_lng?: number | null;
  items?: StoreItem[] | null;
  category_clips?: string[] | null;
  status: Store['status'];
  ai_risk_reason?: string | null;
  ai_matched_skill?: string | null;
  age_confirmed_over_12: boolean;
  created_at?: string;
  updated_at?: string;
};

type DbReviewRow = {
  id: string;
  store_id: string;
  user_id: string;
  author_name: string;
  rating: number;
  comment: string;
  image_url?: string | null;
  status: Review['status'];
  ai_risk_reason?: string | null;
  ai_matched_skill?: string | null;
  created_at?: string;
  updated_at?: string;
};

type DbFileRow = {
  id: string;
  user_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  file_kind: FileKind;
  storage_path?: string | null;
  content_preview?: string | null;
  created_at?: string;
};

type DbReportRow = {
  id: string;
  user_id: string;
  target_type: 'store' | 'review';
  target_id: string;
  target_name: string;
  reason: string;
  details?: string | null;
  status: Report['status'];
  created_at?: string;
};

type DbSkillRow = {
  id: string;
  name: string;
  category: string;
  is_hero: boolean;
  description: string;
  playbook_rule: string;
  default_action: AiSkill['defaultAction'];
  keywords?: string[] | null;
  examples_count: number;
  source: 'core' | 'learned';
  created_at?: string;
  updated_at?: string;
};

type DbDecisionRow = {
  id: string;
  user_id: string;
  target_type: 'store' | 'review' | 'question';
  target_id: string;
  target_name: string;
  category: string;
  content_snippet?: string | null;
  routed_skill_name?: string | null;
  ai_recommendation?: string | null;
  admin_question?: string | null;
  admin_decision: AiDecision['adminDecision'];
  admin_note?: string | null;
  learned_skill_name?: string | null;
  created_at?: string;
  updated_at?: string;
};

function normalizeStoreItem(raw: StoreItem): StoreItem {
  const candidates = [
    ...(Array.isArray(raw.imageUrls) ? raw.imageUrls : []),
    ...(raw.imageUrl ? [raw.imageUrl] : []),
  ]
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter((u) => u && (/^https?:\/\//i.test(u) || u.startsWith('/')));
  const uniqueImages = Array.from(new Set(candidates));
  return {
    ...raw,
    imageUrl: uniqueImages[0] ?? undefined,
    imageUrls: uniqueImages,
  };
}

function mapStore(row: DbStoreRow): Store {
  return {
    id: row.id,
    ownerId: row.user_id,
    ownerName: row.owner_name,
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    category: row.category,
    country: row.country,
    region: row.region ?? undefined,
    imageUrl: row.image_url ?? undefined,
    accentColor: row.accent_color ?? undefined,
    interiorTheme: row.interior_theme,
    contactEmail: row.contact_email ?? undefined,
    contactPhone: row.contact_phone ?? undefined,
    websiteUrl: row.website_url ?? undefined,
    socialHandle: row.social_handle ?? undefined,
    hasOfflineStore: row.has_offline_store,
    locationAddress: row.location_address ?? undefined,
    locationCity: row.location_city ?? undefined,
    locationLat: row.location_lat ?? undefined,
    locationLng: row.location_lng ?? undefined,
    items: Array.isArray(row.items) ? row.items.map(normalizeStoreItem) : [],
    categoryClips: Array.isArray(row.category_clips) ? row.category_clips : [],
    status: row.status,
    aiRiskReason: row.ai_risk_reason ?? undefined,
    aiMatchedSkill: row.ai_matched_skill ?? undefined,
    ageConfirmedOver12: row.age_confirmed_over_12,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapReview(row: DbReviewRow): Review {
  return {
    id: row.id,
    storeId: row.store_id,
    authorId: row.user_id,
    authorName: row.author_name,
    rating: row.rating,
    comment: row.comment,
    imageUrl: row.image_url ?? undefined,
    status: row.status,
    aiRiskReason: row.ai_risk_reason ?? undefined,
    aiMatchedSkill: row.ai_matched_skill ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapReport(row: DbReportRow): Report {
  return {
    id: row.id,
    targetType: row.target_type,
    targetId: row.target_id,
    targetName: row.target_name,
    reason: row.reason,
    details: row.details ?? undefined,
    reporterId: row.user_id,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapSkill(row: DbSkillRow): AiSkill {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    isHero: row.is_hero,
    description: row.description,
    playbookRule: row.playbook_rule,
    defaultAction: row.default_action,
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    examplesCount: row.examples_count,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapDecision(row: DbDecisionRow): AiDecision {
  return {
    id: row.id,
    targetType: row.target_type,
    targetId: row.target_id,
    targetName: row.target_name,
    category: row.category,
    contentSnippet: row.content_snippet ?? undefined,
    routedSkillName: row.routed_skill_name ?? undefined,
    aiRecommendation: row.ai_recommendation ?? undefined,
    adminQuestion: row.admin_question ?? undefined,
    adminDecision: row.admin_decision,
    adminNote: row.admin_note ?? undefined,
    learnedSkillName: row.learned_skill_name ?? undefined,
    ownerId: row.user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---------- Profile / Preferences ----------

export async function fetchProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertProfile(
  userId: string,
  patch: {
    displayName?: string;
    email?: string;
    preferredLanguage?: Language;
    preferredSurface?: SurfaceMode;
    ageConfirmedOver12?: boolean;
    country?: string;
  }
) {
  const row: Record<string, unknown> = { id: userId };
  if (patch.displayName !== undefined) row.display_name = patch.displayName;
  if (patch.email !== undefined) row.email = patch.email;
  if (patch.preferredLanguage !== undefined) row.preferred_language = patch.preferredLanguage;
  if (patch.preferredSurface !== undefined) row.preferred_surface = patch.preferredSurface;
  if (patch.ageConfirmedOver12 !== undefined) row.age_confirmed_over_12 = patch.ageConfirmedOver12;
  if (patch.country !== undefined) row.country = patch.country;

  const { error } = await supabase.from('profiles').upsert(row, { onConflict: 'id' });
  if (error) throw error;
}

// ---------- Loading Data ----------

export async function fetchApprovedStores(): Promise<Store[]> {
  const { data, error } = await supabase
    .from('stores')
    .select('*')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw error;
  return (data as DbStoreRow[]).map(mapStore);
}

export async function fetchMyStores(userId: string): Promise<Store[]> {
  const { data, error } = await supabase
    .from('stores')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return (data as DbStoreRow[]).map(mapStore);
}

export async function fetchStoreReviews(storeId: string): Promise<Review[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('store_id', storeId)
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw error;
  return (data as DbReviewRow[]).map(mapReview);
}

export async function fetchUserReports(userId: string): Promise<Report[]> {
  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw error;
  return (data as DbReportRow[]).map(mapReport);
}

export async function fetchAiSkills(): Promise<AiSkill[]> {
  const { data, error } = await supabase
    .from('ai_skills')
    .select('*')
    .order('is_hero', { ascending: false })
    .limit(40);
  if (error) throw error;
  return (data as DbSkillRow[]).map(mapSkill);
}

export async function fetchUserDecisions(userId: string): Promise<AiDecision[]> {
  const { data, error } = await supabase
    .from('ai_decisions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data as DbDecisionRow[]).map(mapDecision);
}

export async function fetchUserFiles(userId: string): Promise<UserFile[]> {
  const { data, error } = await supabase
    .from('user_files')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;

  const rows = data as DbFileRow[];
  return Promise.all(
    rows.map(async (row): Promise<UserFile> => {
      const storageUrl =
        row.storage_path &&
        row.storage_path.startsWith(`${userId}/`) &&
        !row.storage_path.includes('..')
          ? await createSignedFileUrl(row.storage_path)
          : undefined;
      return {
        id: row.id,
        ownerId: row.user_id,
        fileName: row.file_name,
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        fileKind: row.file_kind,
        storagePath: row.storage_path ?? undefined,
        storageUrl,
        contentPreview: row.content_preview ?? undefined,
        createdAt: row.created_at,
      };
    })
  );
}

// ---------- Creating / Updating Items ----------

export async function saveStoreRecord(
  userId: string,
  ownerName: string,
  payload: Omit<Store, 'id' | 'ownerId' | 'ownerName' | 'createdAt' | 'updatedAt' | 'status'>,
  meta: { status: Store['status']; aiRiskReason: string; aiMatchedSkill: string },
  existingStoreId?: string
): Promise<Store> {
  const row = {
    user_id: userId,
    owner_name: ownerName.slice(0, 100),
    name: payload.name,
    tagline: payload.tagline,
    description: payload.description,
    category: payload.category,
    country: payload.country,
    region: payload.region ?? null,
    image_url: payload.imageUrl ?? null,
    accent_color: payload.accentColor ?? '#5a432c',
    interior_theme: payload.interiorTheme,
    contact_email: payload.contactEmail ?? null,
    contact_phone: payload.contactPhone ?? null,
    website_url: payload.websiteUrl ?? null,
    social_handle: payload.socialHandle ?? null,
    has_offline_store: payload.hasOfflineStore,
    location_address: payload.locationAddress ?? null,
    location_city: payload.locationCity ?? null,
    location_lat: typeof payload.locationLat === 'number' ? payload.locationLat : null,
    location_lng: typeof payload.locationLng === 'number' ? payload.locationLng : null,
    items: (payload.items ?? []).map(normalizeStoreItem),
    category_clips: payload.categoryClips ?? [],
    status: meta.status,
    ai_risk_reason: meta.aiRiskReason.slice(0, 500),
    ai_matched_skill: meta.aiMatchedSkill.slice(0, 120),
    age_confirmed_over_12: Boolean(payload.ageConfirmedOver12),
  };

  if (existingStoreId) {
    const { data, error } = await supabase
      .from('stores')
      .update(row)
      .eq('id', existingStoreId)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw toSupabaseError(error, 'stores');
    const mapped = mapStore(data as DbStoreRow);
    if (mapped.status === 'approved') {
      await syncStoreToSalesCatalog(userId, mapped).catch(() => {});
    }
    return mapped;
  }

  const { data, error } = await supabase
    .from('stores')
    .insert(row)
    .select()
    .single();
  if (error) throw toSupabaseError(error, 'stores');
  const mapped = mapStore(data as DbStoreRow);
  if (mapped.status === 'approved') {
    await syncStoreToSalesCatalog(userId, mapped).catch(() => {});
  }
  return mapped;
}

export async function deleteStoreRecord(userId: string, storeId: string): Promise<void> {
  const { error } = await supabase
    .from('stores')
    .delete()
    .eq('id', storeId)
    .eq('user_id', userId);
  if (error) throw toSupabaseError(error, 'stores');
}

export async function createReviewRecord(
  userId: string,
  authorName: string,
  payload: {
    storeId: string;
    rating: number;
    comment: string;
    imageUrl?: string;
    status: Review['status'];
    aiRiskReason: string;
    aiMatchedSkill: string;
  }
): Promise<Review> {
  const { data, error } = await supabase
    .from('reviews')
    .insert({
      store_id: payload.storeId,
      user_id: userId,
      author_name: authorName.slice(0, 100),
      rating: payload.rating,
      comment: payload.comment.slice(0, 800),
      image_url: payload.imageUrl ?? null,
      status: payload.status,
      ai_risk_reason: payload.aiRiskReason.slice(0, 400),
      ai_matched_skill: payload.aiMatchedSkill.slice(0, 120),
    })
    .select()
    .single();
  if (error) throw toSupabaseError(error, 'reviews');
  return mapReview(data as DbReviewRow);
}

// ---------- Admin Moderation Queries & Actions (RLS-enforced) ----------

export async function fetchAdminHeldStores(): Promise<Store[]> {
  const { data, error } = await supabase
    .from('stores')
    .select('*')
    .eq('status', 'hold')
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw toSupabaseError(error, 'stores');
  return (data as DbStoreRow[]).map(mapStore);
}

export async function fetchAdminHeldReviews(): Promise<Review[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('status', 'hold')
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw toSupabaseError(error, 'reviews');
  return (data as DbReviewRow[]).map(mapReview);
}

export async function fetchAdminReports(): Promise<Report[]> {
  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) throw toSupabaseError(error, 'reports');
  return (data as DbReportRow[]).map(mapReport);
}

export async function fetchAdminDecisions(): Promise<AiDecision[]> {
  const { data, error } = await supabase
    .from('ai_decisions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw toSupabaseError(error, 'ai_decisions');
  return (data as DbDecisionRow[]).map(mapDecision);
}

export async function moderateStoreRecord(
  storeId: string,
  status: Store['status']
): Promise<void> {
  const { error } = await supabase
    .from('stores')
    .update({ status })
    .eq('id', storeId);
  if (error) throw toSupabaseError(error, 'stores');
}

export async function moderateReviewRecord(
  reviewId: string,
  status: Review['status']
): Promise<void> {
  const { error } = await supabase
    .from('reviews')
    .update({ status })
    .eq('id', reviewId);
  if (error) throw toSupabaseError(error, 'reviews');
}

export async function resolveReportRecord(
  reportId: string,
  status: 'resolved' | 'dismissed'
): Promise<void> {
  const { error } = await supabase
    .from('reports')
    .update({ status })
    .eq('id', reportId);
  if (error) throw toSupabaseError(error, 'reports');
}

export async function updateAiDecisionRecord(
  decisionId: string,
  patch: {
    adminDecision: AiDecision['adminDecision'];
    adminNote?: string;
    learnedSkillName?: string;
  }
): Promise<void> {
  const { error } = await supabase
    .from('ai_decisions')
    .update({
      admin_decision: patch.adminDecision,
      admin_note: patch.adminNote?.slice(0, 600) ?? null,
      learned_skill_name: patch.learnedSkillName?.slice(0, 120) ?? null,
    })
    .eq('id', decisionId);
  if (error) throw toSupabaseError(error, 'ai_decisions');
}

export async function insertAiSkillRecord(
  userId: string,
  skill: {
    name: string;
    category: string;
    description: string;
    playbookRule: string;
    defaultAction: AiSkill['defaultAction'];
    keywords: string[];
    examplesCount: number;
  }
): Promise<void> {
  const { error } = await supabase.from('ai_skills').insert({
    user_id: userId,
    name: skill.name.slice(0, 120),
    category: skill.category.slice(0, 80),
    is_hero: false,
    description: skill.description.slice(0, 600),
    playbook_rule: skill.playbookRule.slice(0, 800),
    default_action: skill.defaultAction,
    keywords: skill.keywords.slice(0, 15),
    examples_count: skill.examplesCount,
    source: 'learned',
  });
  if (error) throw toSupabaseError(error, 'ai_skills');
}

export async function createReportRecord(
  userId: string,
  payload: {
    targetType: 'store' | 'review';
    targetId: string;
    targetName: string;
    reason: string;
    details: string;
  }
): Promise<void> {
  const { error } = await supabase.from('reports').insert({
    user_id: userId,
    target_type: payload.targetType,
    target_id: payload.targetId.slice(0, 128),
    target_name: payload.targetName.slice(0, 140),
    reason: payload.reason.slice(0, 100),
    details: payload.details.slice(0, 600),
    status: 'open',
  });
  if (error) throw toSupabaseError(error, 'reports');
}

export async function createAiDecisionRecord(
  userId: string,
  payload: {
    targetType: 'store' | 'review' | 'question';
    targetId: string;
    targetName: string;
    category: string;
    contentSnippet?: string;
    routedSkillName?: string;
    aiRecommendation?: string;
    adminQuestion?: string;
    adminDecision?: AiDecision['adminDecision'];
    adminNote?: string;
  }
): Promise<void> {
  const { error } = await supabase.from('ai_decisions').insert({
    user_id: userId,
    target_type: payload.targetType,
    target_id: payload.targetId,
    target_name: payload.targetName.slice(0, 140),
    category: payload.category,
    content_snippet: payload.contentSnippet?.slice(0, 800) ?? null,
    routed_skill_name: payload.routedSkillName?.slice(0, 120) ?? null,
    ai_recommendation: payload.aiRecommendation ?? null,
    admin_question: payload.adminQuestion?.slice(0, 500) ?? null,
    admin_decision: payload.adminDecision ?? 'pending',
    admin_note: payload.adminNote?.slice(0, 600) ?? null,
  });
  if (error) throw error;
}

// ---------- Saving Filters & Uploading / Deleting Files ----------

export async function saveFilterRecord(
  userId: string,
  fileName: string,
  filterJson: string
): Promise<void> {
  const { error } = await supabase.from('user_files').insert({
    user_id: userId,
    file_name: fileName.slice(0, 150),
    mime_type: 'application/json',
    size_bytes: filterJson.length,
    file_kind: 'filter',
    content_preview: filterJson,
  });
  if (error) throw error;
}

export async function uploadUserFileRecord(
  userId: string,
  file: File,
  featureName = 'user-files'
): Promise<UserFile> {
  if (file.size <= 0) {
    throw new Error('Selected file is empty.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Maximum file size is 10 MB.');
  }

  const itemId = generateUuid();
  const mimeType = (file.type || 'application/octet-stream').slice(0, 100);
  const storagePath = buildStoragePath(userId, featureName, itemId, file.name, mimeType);

  const uploaded = await uploadVendoraFile(file, storagePath, {
    contentType: mimeType,
    cacheControl: '3600',
    upsert: false,
  });

  const savedPath = uploaded.path;
  const fileKind: FileKind = mimeType.startsWith('image/') ? 'image' : 'document';

  const { data: row, error: insertError } = await supabase
    .from('user_files')
    .insert({
      id: itemId,
      user_id: userId,
      file_name: file.name.slice(0, 160),
      mime_type: mimeType,
      size_bytes: file.size,
      file_kind: fileKind,
      storage_path: savedPath,
    })
    .select()
    .single();

  if (insertError) {
    // Clean up orphaned storage object if metadata insert fails
    await removeVendoraMediaFile(savedPath).catch(() => {});
    throw toSupabaseError(insertError, 'user_files');
  }

  const storageUrl = uploaded.publicUrl || getVendoraMediaPublicUrl(savedPath);
  const dbRow = row as DbFileRow;
  return {
    id: dbRow.id,
    ownerId: dbRow.user_id,
    fileName: dbRow.file_name,
    mimeType: dbRow.mime_type,
    sizeBytes: dbRow.size_bytes,
    fileKind: dbRow.file_kind,
    storagePath: dbRow.storage_path ?? savedPath,
    storageUrl,
    contentPreview: dbRow.content_preview ?? undefined,
    createdAt: dbRow.created_at,
  };
}

export async function deleteUserFileRecord(userId: string, record: UserFile): Promise<void> {
  if (record.storagePath) {
    if (!record.storagePath.startsWith(`${userId}/`) || record.storagePath.includes('..')) {
      throw new Error('Cannot delete a file outside your user folder.');
    }
    await removeVendoraMediaFile(record.storagePath);
  }
  const { error } = await supabase
    .from('user_files')
    .delete()
    .eq('id', record.id)
    .eq('user_id', userId);
  if (error) throw toSupabaseError(error, 'user_files');
}

// ---------- Public Sales Stores, Store Products, Bargains & Messages ----------

export interface PublicSalesStoreRow {
  id: string;
  store_name: string;
  slug?: string | null;
  owner_id: string;
}

export interface SendBargainParams {
  storeId: string;
  storeName?: string;
  productId: string;
  productTitle?: string;
  sellerId: string;
  originalPrice: number;
  offeredPrice: number;
  currency?: string;
  note?: string;
}

function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  const code = error?.code || '';
  const msg = error?.message || '';
  return code === '42P01' || code === 'PGRST205' || /could not find the table/i.test(msg);
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  const code = error?.code || '';
  const msg = error?.message || '';
  return code === '42703' || code === 'PGRST204' || /could not find the .* column/i.test(msg);
}

export async function syncStoreToSalesCatalog(
  sellerId: string,
  store: Store
): Promise<void> {
  if (store.ownerId !== sellerId) return;
  const safeStoreId = String(store.id).slice(0, 128);
  const { error: storeErr } = await supabase
    .from('public_sales_stores')
    .upsert(
      {
        id: safeStoreId,
        owner_id: sellerId,
        store_name: (store.name || 'ClientBucket Store').slice(0, 140),
        is_active: store.status === 'approved',
      },
      { onConflict: 'id' }
    );
  if (storeErr) {
    if (isMissingTableError(storeErr)) return;
    console.warn('public_sales_stores sync skipped:', storeErr.message);
    return;
  }

  const items = Array.isArray(store.items) ? store.items : [];
  if (items.length === 0) return;

  const productRows = items.map((item) => ({
    id: String(item.id).slice(0, 128),
    store_id: safeStoreId,
    seller_id: sellerId,
    title: (item.name || 'Item').slice(0, 160),
    price: Math.max(0, Math.round((Number(item.price) || 0) * 100) / 100),
    currency: (item.currency || 'USD').slice(0, 10),
    is_active: store.status === 'approved',
  }));

  const { error: prodErr } = await supabase
    .from('store_products')
    .upsert(productRows, { onConflict: 'id' });
  if (prodErr && !isMissingTableError(prodErr)) {
    console.warn('store_products sync skipped:', prodErr.message);
  }
}

export async function fetchPublicSalesStores(): Promise<PublicSalesStoreRow[]> {
  const { data, error } = await supabase
    .from('public_sales_stores')
    .select('id, store_name, slug, owner_id')
    .eq('is_active', true);
  if (error) {
    if (isMissingTableError(error)) return [];
    throw toSupabaseError(error, 'public_sales_stores');
  }
  return (data ?? []) as PublicSalesStoreRow[];
}

export async function sendBargainToSupabase(
  client: typeof supabase,
  params: SendBargainOfferPayload
): Promise<DbBargainRow> {
  const res = await sendBargainOffer(client, params);
  if (!res.ok) {
    throw new Error(res.message);
  }
  return res.bargain;
}

type DbBargainRow = BargainRow;
type DbBargainMessageRow = BargainMessageRow;

function sanitizeImageUrl(url?: string | null): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return trimmed;
  }
  return undefined;
}

function mapBargainMessage(row: DbBargainMessageRow, fallbackBargainId = ''): BargainMessage {
  return {
    id: row.id,
    bargainId: row.bargain_id || fallbackBargainId,
    senderId: row.sender_id,
    messageType: row.message_type,
    price: row.price !== null && row.price !== undefined ? Number(row.price) : undefined,
    body: row.body ?? '',
    createdAt: row.created_at,
  };
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | undefined {
  if (Array.isArray(val)) return val[0];
  return val ?? undefined;
}

function mapBargainRow(
  row: DbBargainRow,
  context?: {
    storeName?: string;
    productName?: string;
    productImageUrl?: string;
    currency?: string;
    buyerName?: string;
    sellerName?: string;
    message?: string;
    messages?: BargainMessage[];
  }
): BargainOffer {
  const embeddedStore = unwrapSingle(row.store);
  const embeddedProduct = unwrapSingle(row.product);
  const embeddedMessages = Array.isArray(row.messages)
    ? [...row.messages]
        .sort((a, b) =>
          String(a.created_at || '').localeCompare(String(b.created_at || ''))
        )
        .map((m) => mapBargainMessage(m, row.id))
    : undefined;
  const resolvedMessages = context?.messages ?? embeddedMessages;

  const currency = row.currency || embeddedProduct?.currency || context?.currency || 'USD';
  const buyerName = row.buyer_name || context?.buyerName || 'Buyer';
  const sellerName = row.seller_name || context?.sellerName || 'Seller';
  const storeName = row.store_name || embeddedStore?.store_name || context?.storeName || 'Store';
  const productName =
    row.product_name ||
    embeddedProduct?.title ||
    context?.productName ||
    `Product ${row.product_id.slice(0, 8)}`;
  const offeredPrice = Number(row.offered_price);
  const firstOfferNote = resolvedMessages?.find((m) => m.messageType === 'offer' && m.body)?.body;
  return {
    id: row.id,
    storeId: row.store_id,
    storeName,
    productId: row.product_id,
    productName,
    productImageUrl: sanitizeImageUrl(row.product_image_url) ?? sanitizeImageUrl(context?.productImageUrl),
    currency,
    originalPrice: Number(row.original_price),
    buyerId: row.buyer_id,
    buyerName,
    sellerId: row.seller_id,
    sellerName,
    offeredPrice,
    counterPrice:
      row.counter_price !== null && row.counter_price !== undefined
        ? Number(row.counter_price)
        : undefined,
    message:
      row.message ||
      context?.message ||
      formatOfferMessage(buyerName, productName, currency, offeredPrice, firstOfferNote),
    sellerNote: row.seller_note ?? undefined,
    messages: resolvedMessages,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function formatOfferMessage(
  buyerName: string,
  productName: string,
  currency: string,
  offeredPrice: number,
  note?: string
): string {
  const base = `${buyerName} wants "${productName}" for ${currency} ${offeredPrice.toFixed(2)}.`;
  const trimmedNote = note?.trim();
  if (!trimmedNote) return base.slice(0, 600);
  return `${base} Note: ${trimmedNote}`.slice(0, 600);
}

export async function loadMyBargains(client: typeof supabase = supabase): Promise<DbBargainRow[]> {
  const res = await loadAccountBargains(client);
  return res.bargains;
}

export async function fetchMyBargainOffers(_userId: string): Promise<BargainOffer[]> {
  const rows = await loadMyBargains(supabase);
  return rows.map((row) => mapBargainRow(row));
}

export async function createBargainOfferRecord(
  userId: string,
  buyerName: string,
  payload: {
    store: Store;
    item: StoreItem;
    offeredPrice: number;
    note?: string;
  }
): Promise<BargainOffer> {
  const safeBuyerName = (buyerName || 'Buyer').trim().slice(0, 100);
  const safeImageUrl = sanitizeImageUrl(payload.item.imageUrls?.[0] || payload.item.imageUrl);
  const safeCurrency = payload.item.currency || 'USD';
  const safeNote = (payload.note || '').trim().slice(0, 600);

  const bargain = await sendBargainToSupabase(supabase, {
    storeId: payload.store.id,
    storeName: payload.store.name,
    productId: payload.item.id,
    productTitle: payload.item.name,
    sellerId: payload.store.ownerId,
    originalPrice: Number(payload.item.price),
    offeredPrice: Number(payload.offeredPrice),
    currency: safeCurrency,
    note: safeNote,
  });

  const message = formatOfferMessage(
    safeBuyerName,
    payload.item.name,
    safeCurrency,
    Number(bargain.offered_price),
    safeNote
  );

  return mapBargainRow(bargain, {
    storeName: payload.store.name,
    productName: payload.item.name,
    productImageUrl: safeImageUrl,
    currency: safeCurrency,
    buyerName: safeBuyerName,
    sellerName: payload.store.ownerName || 'Seller',
    message,
    messages: [
      {
        id: `local-${bargain.id}-offer`,
        bargainId: bargain.id,
        senderId: userId,
        messageType: 'offer',
        price: Number(bargain.offered_price),
        body: safeNote,
        createdAt: bargain.created_at,
      },
    ],
  });
}

async function logBargainMessage(
  bargainId: string,
  senderId: string,
  messageType: BargainMessage['messageType'],
  price?: number,
  body = ''
): Promise<void> {
  const payload: Record<string, unknown> = {
    bargain_id: bargainId,
    sender_id: senderId,
    message_type: messageType,
    price: typeof price === 'number' && Number.isFinite(price) && price > 0 ? price : null,
    body: body.slice(0, 600),
  };
  const { error } = await supabase.from('bargain_messages').insert(payload);
  if (error && !isMissingTableError(error)) {
    console.warn('bargain_messages insert skipped:', error.message);
  }
}

export async function acceptBargainRpc(
  bargainId: string
): Promise<BargainOffer> {
  const res = await acceptBargainOffer(supabase, bargainId);
  if (!res.ok) {
    throw new Error(res.message);
  }
  return mapBargainRow(res.bargain);
}

export async function sellerRespondToBargainOffer(
  sellerId: string,
  offerId: string,
  action: 'approved' | 'rejected' | 'countered',
  counterPrice?: number,
  sellerNote?: string
): Promise<BargainOffer> {
  const trimmedNote = sellerNote ? sellerNote.trim().slice(0, 400) : '';
  if (action === 'approved') {
    const accepted = await acceptBargainRpc(offerId);
    await logBargainMessage(offerId, sellerId, 'accept', accepted.offeredPrice, trimmedNote);
    return accepted;
  }

  const patch: Record<string, unknown> = { status: action };
  let roundedCounter: number | undefined;
  if (action === 'countered') {
    roundedCounter = Math.round(Number(counterPrice) * 100) / 100;
    if (!Number.isFinite(roundedCounter) || roundedCounter <= 0 || roundedCounter > 999999999.99) {
      throw new Error('Please enter a valid positive counter offer price.');
    }
    patch.counter_price = roundedCounter;
  } else {
    patch.counter_price = null;
  }
  if (trimmedNote) {
    patch.seller_note = trimmedNote;
  }

  let { data, error } = await supabase
    .from('bargains')
    .update(patch)
    .eq('id', offerId)
    .eq('seller_id', sellerId)
    .select()
    .single();

  if (error && 'seller_note' in patch && isMissingColumnError(error)) {
    const { seller_note: _omit, ...fallbackPatch } = patch;
    void _omit;
    const retry = await supabase
      .from('bargains')
      .update(fallbackPatch)
      .eq('id', offerId)
      .eq('seller_id', sellerId)
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw toSupabaseError(error, 'bargains');
  await logBargainMessage(
    offerId,
    sellerId,
    action === 'countered' ? 'counter' : 'reject',
    roundedCounter,
    trimmedNote
  );
  return mapBargainRow(data as DbBargainRow);
}

export async function buyerRespondToBargainOffer(
  buyerId: string,
  offerId: string,
  action: 'accepted' | 'declined'
): Promise<BargainOffer> {
  if (action === 'accepted') {
    const accepted = await acceptBargainRpc(offerId);
    await logBargainMessage(offerId, buyerId, 'accept', accepted.counterPrice ?? accepted.offeredPrice);
    return accepted;
  }

  const { data, error } = await supabase
    .from('bargains')
    .update({ status: action })
    .eq('id', offerId)
    .eq('buyer_id', buyerId)
    .select()
    .single();
  if (error) throw toSupabaseError(error, 'bargains');
  await logBargainMessage(offerId, buyerId, 'decline');
  return mapBargainRow(data as DbBargainRow);
}

export async function deleteBargainOfferRecord(
  userId: string,
  offerId: string
): Promise<void> {
  const { error } = await supabase
    .from('bargains')
    .delete()
    .eq('id', offerId)
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`);
  if (error) throw toSupabaseError(error, 'bargains');
}

