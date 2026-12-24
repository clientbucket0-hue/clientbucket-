import { supabase } from '../supabaceClient.js';

export const VENDORA_MEDIA_BUCKET = 'vendora-media';
export const MAX_MEDIA_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MEDIA_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export type VendoraMediaFolder = 'stores' | 'products' | 'reviews';
export type VendoraMediaTable = 'seller_stores' | 'store_products' | 'user_files';

export interface UploadedMedia {
  path: string;
  publicUrl: string;
}

function sanitizeFileName(name: string): string {
  const trimmed = name.trim() || 'image';
  const cleaned = trimmed
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '_')
    .replace(/^_+/, '')
    .slice(0, 80);
  return cleaned || 'image';
}

export function validateVendoraMediaFile(file: File): string | null {
  if (!ALLOWED_MEDIA_MIME_TYPES.includes(file.type as (typeof ALLOWED_MEDIA_MIME_TYPES)[number])) {
    return 'Only JPEG, PNG, WebP, and GIF images are allowed.';
  }
  if (file.size <= 0) {
    return 'Selected file is empty.';
  }
  if (file.size > MAX_MEDIA_SIZE_BYTES) {
    return 'Image must be 5 MB or smaller.';
  }
  return null;
}

export async function uploadVendoraMedia(
  file: File,
  folder: VendoraMediaFolder
): Promise<UploadedMedia> {
  const validationError = validateVendoraMediaFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    throw new Error('Please sign in to upload images.');
  }

  const safeName = sanitizeFileName(file.name);
  const path = `${authData.user.id}/${folder}/${Date.now()}-${safeName}`;

  const { data: uploadData, error: uploadError } = await supabase.storage
    .from(VENDORA_MEDIA_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Unable to upload image to storage.');
  }

  const storedPath = uploadData?.path || path;
  const { data: urlData } = supabase.storage
    .from(VENDORA_MEDIA_BUCKET)
    .getPublicUrl(storedPath);

  if (!urlData?.publicUrl || !/^https?:\/\//i.test(urlData.publicUrl)) {
    throw new Error('Upload succeeded, but a public image URL could not be generated.');
  }

  return {
    path: storedPath,
    publicUrl: urlData.publicUrl,
  };
}

export async function saveMediaReference(
  table: VendoraMediaTable,
  recordId: string,
  media: UploadedMedia
): Promise<void> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    throw new Error('Please sign in to save media references.');
  }

  if (!media.path.startsWith(`${authData.user.id}/`) || media.path.includes('..')) {
    throw new Error('Invalid media path.');
  }
  if (!/^https?:\/\//i.test(media.publicUrl)) {
    throw new Error('Invalid media URL.');
  }

  const patch =
    table === 'user_files'
      ? { storage_path: media.path }
      : { image_url: media.publicUrl };

  const { error } = await supabase
    .from(table)
    .update(patch)
    .eq('id', recordId)
    .eq('user_id', authData.user.id);

  if (error) {
    throw new Error(error.message || `Unable to save media reference to ${table}.`);
  }
}

function assertOwnedStoragePath(userId: string, storagePath: string): void {
  if (!storagePath || storagePath.includes('..') || !storagePath.startsWith(`${userId}/`)) {
    throw new Error('Invalid storage path: files must be stored under your user folder.');
  }
}

export function getVendoraMediaPublicUrl(storagePath: string): string | undefined {
  if (!storagePath || storagePath.includes('..')) return undefined;
  const { data } = supabase.storage
    .from(VENDORA_MEDIA_BUCKET)
    .getPublicUrl(storagePath);
  const url = data?.publicUrl;
  return url && /^https?:\/\//i.test(url) ? url : undefined;
}

export async function createVendoraMediaSignedUrl(
  storagePath: string,
  expiresInSeconds = 3600
): Promise<string | undefined> {
  if (!storagePath || storagePath.includes('..')) return undefined;
  const { data, error } = await supabase.storage
    .from(VENDORA_MEDIA_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);
  if (!error && data?.signedUrl && /^https?:\/\//i.test(data.signedUrl)) {
    return data.signedUrl;
  }
  return getVendoraMediaPublicUrl(storagePath);
}

export async function uploadVendoraFile(
  file: File,
  storagePath: string,
  options?: {
    contentType?: string;
    cacheControl?: string;
    upsert?: boolean;
  }
): Promise<UploadedMedia> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    throw new Error('Please sign in to upload files.');
  }

  assertOwnedStoragePath(authData.user.id, storagePath);

  const { data: uploadData, error: uploadError } = await supabase.storage
    .from(VENDORA_MEDIA_BUCKET)
    .upload(storagePath, file, {
      cacheControl: options?.cacheControl ?? '3600',
      contentType: options?.contentType || file.type || 'application/octet-stream',
      upsert: options?.upsert ?? false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Unable to upload file to storage.');
  }

  const storedPath = uploadData?.path || storagePath;
  const publicUrl = getVendoraMediaPublicUrl(storedPath);
  if (!publicUrl) {
    throw new Error('Upload succeeded, but a file URL could not be generated.');
  }

  return {
    path: storedPath,
    publicUrl,
  };
}

export async function listVendoraMediaFiles(folder?: string) {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    throw new Error('Please sign in to view your files.');
  }

  const cleanSub = folder
    ? folder.replace(/^\/+|\/+$/g, '').replace(/\.\./g, '')
    : '';
  const prefix = cleanSub ? `${authData.user.id}/${cleanSub}` : authData.user.id;
  if (!prefix.startsWith(authData.user.id) || prefix.includes('..')) {
    throw new Error('Invalid storage folder path.');
  }

  const { data, error } = await supabase.storage
    .from(VENDORA_MEDIA_BUCKET)
    .list(prefix, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });

  if (error) {
    throw new Error(error.message || 'Unable to list files from storage.');
  }
  return data ?? [];
}

export async function removeVendoraMediaFile(storagePath: string): Promise<void> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    throw new Error('Please sign in to delete files.');
  }

  assertOwnedStoragePath(authData.user.id, storagePath);

  const { error: removeError } = await supabase.storage
    .from(VENDORA_MEDIA_BUCKET)
    .remove([storagePath]);

  if (removeError && !/not found/i.test(removeError.message)) {
    throw new Error(removeError.message || 'Unable to delete file from storage.');
  }
}

