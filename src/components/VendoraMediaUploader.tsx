import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import {
  ALLOWED_MEDIA_MIME_TYPES,
  saveMediaReference,
  uploadVendoraMedia,
  validateVendoraMediaFile,
  type UploadedMedia,
  type VendoraMediaFolder,
  type VendoraMediaTable,
} from '../lib/storage';

interface VendoraMediaUploaderProps {
  folder: VendoraMediaFolder;
  label?: string;
  helperText?: string;
  initialPreviewUrl?: string;
  table?: VendoraMediaTable;
  recordId?: string;
  dark?: boolean;
  disabled?: boolean;
  multiple?: boolean;
  resetAfterUpload?: boolean;
  onUploaded?: (media: UploadedMedia) => void;
  onUploadedMany?: (mediaList: UploadedMedia[]) => void;
  onClear?: () => void;
}

function isSafePreviewUrl(url: string): boolean {
  return /^https?:\/\//i.test(url) || url.startsWith('/') || url.startsWith('blob:');
}

export function VendoraMediaUploader({
  folder,
  label = 'Upload image',
  helperText = 'JPEG, PNG, WebP, or GIF up to 5 MB each',
  initialPreviewUrl = '',
  table,
  recordId,
  dark = false,
  disabled = false,
  multiple = false,
  resetAfterUpload = false,
  onUploaded,
  onUploadedMany,
  onClear,
}: VendoraMediaUploaderProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string>(initialPreviewUrl);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);

  useEffect(() => {
    if (!objectUrlRef.current && !resetAfterUpload) {
      setPreviewUrl(initialPreviewUrl);
    }
  }, [initialPreviewUrl, resetAfterUpload]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const revokeLocalPreview = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    if (fileList.length === 0) return;

    setError(null);
    setUploadProgress('');

    // Multi-file upload mode (e.g. unlimited product images)
    if (multiple || fileList.length > 1) {
      const validFiles: File[] = [];
      const errors: string[] = [];
      for (const file of fileList) {
        const validationError = validateVendoraMediaFile(file);
        if (validationError) {
          errors.push(`${file.name}: ${validationError}`);
        } else {
          validFiles.push(file);
        }
      }

      if (validFiles.length === 0) {
        setError(errors.join(' '));
        e.target.value = '';
        return;
      }

      setUploading(true);
      const uploadedItems: UploadedMedia[] = [];
      try {
        for (let i = 0; i < validFiles.length; i++) {
          const file = validFiles[i];
          setUploadProgress(`Uploading ${i + 1} of ${validFiles.length}...`);
          try {
            const media = await uploadVendoraMedia(file, folder);
            uploadedItems.push(media);
            onUploaded?.(media);
          } catch (err) {
            errors.push(`${file.name}: ${err instanceof Error ? err.message : 'Upload failed.'}`);
          }
        }
        if (uploadedItems.length > 0) {
          onUploadedMany?.(uploadedItems);
          setUploadedPath(`${uploadedItems.length} uploaded`);
          if (!resetAfterUpload) {
            setPreviewUrl(uploadedItems[uploadedItems.length - 1].publicUrl);
          }
        }
        if (errors.length > 0) {
          setError(errors.join(' '));
        }
      } finally {
        setUploading(false);
        setUploadProgress('');
        e.target.value = '';
      }
      return;
    }

    const file = fileList[0];
    const validationError = validateVendoraMediaFile(file);
    if (validationError) {
      setError(validationError);
      e.target.value = '';
      return;
    }

    revokeLocalPreview();
    if (!resetAfterUpload) {
      const localUrl = URL.createObjectURL(file);
      objectUrlRef.current = localUrl;
      setPreviewUrl(localUrl);
    }
    setUploading(true);

    try {
      const media = await uploadVendoraMedia(file, folder);

      if (table && recordId) {
        await saveMediaReference(table, recordId, media);
      }

      revokeLocalPreview();
      if (resetAfterUpload) {
        setPreviewUrl('');
      } else {
        setPreviewUrl(media.publicUrl);
      }
      setUploadedPath(media.path);
      onUploaded?.(media);
    } catch (err) {
      revokeLocalPreview();
      setPreviewUrl(resetAfterUpload ? '' : initialPreviewUrl);
      setUploadedPath(null);
      setError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleClear = () => {
    revokeLocalPreview();
    setPreviewUrl('');
    setUploadedPath(null);
    setError(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    onClear?.();
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className={`text-xs font-medium ${
            dark ? 'text-sky-100/90' : 'text-[var(--cb-ink-muted)]'
          }`}
        >
          {label}
        </label>
        <span
          className={`text-[11px] ${
            dark ? 'text-sky-200/65' : 'text-[var(--cb-ink-subtle)]'
          }`}
        >
          {helperText}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple={multiple}
          accept={ALLOWED_MEDIA_MIME_TYPES.join(',')}
          disabled={disabled || uploading}
          onChange={handleFileChange}
          className="sr-only"
        />
        <label
          htmlFor={inputId}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
            disabled || uploading
              ? 'opacity-50 pointer-events-none'
              : 'cursor-pointer'
          } ${
            dark
              ? 'text-white bg-sky-500/25 hover:bg-sky-500/40 border border-sky-300/35'
              : 'frosted-btn text-[var(--cb-ink)]'
          }`}
        >
          {uploading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {uploadProgress || 'Uploading...'}
            </>
          ) : (
            <>
              <ImagePlus className="w-3.5 h-3.5" />
              {multiple
                ? 'Add images'
                : previewUrl
                ? 'Replace image'
                : 'Choose image'}
            </>
          )}
        </label>

        {previewUrl && !resetAfterUpload && !uploading && (
          <button
            type="button"
            onClick={handleClear}
            disabled={disabled}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-50 ${
              dark
                ? 'text-rose-200 hover:bg-rose-500/20'
                : 'text-rose-700 hover:bg-rose-50'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove
          </button>
        )}

        {uploadedPath && !uploading && (
          <span
            className={`text-[11px] font-medium ${
              dark ? 'text-emerald-300' : 'text-emerald-700'
            }`}
          >
            {multiple ? uploadedPath : 'Uploaded'}
          </span>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className={`text-xs font-medium ${
            dark ? 'text-rose-300' : 'text-rose-700'
          }`}
        >
          {error}
        </p>
      )}

      {!resetAfterUpload && previewUrl && isSafePreviewUrl(previewUrl) && (
        <div
          className={`relative w-full max-w-xs h-32 rounded-2xl overflow-hidden border ${
            dark
              ? 'border-white/20 bg-slate-950/60'
              : 'border-[var(--cb-border)] bg-[var(--cb-surface-alt)]'
          }`}
        >
          <img
            src={previewUrl}
            alt="Uploaded preview"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      )}
    </div>
  );
}

export default VendoraMediaUploader;
