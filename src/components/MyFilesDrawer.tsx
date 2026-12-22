import React, { useRef, useState } from 'react';
import { FileText, Filter, Trash2, Upload, X } from 'lucide-react';
import type { UserFile } from '../types';
import type { Translations } from '../lib/i18n';

interface MyFilesDrawerProps {
  open: boolean;
  files: UserFile[];
  t: Translations;
  onClose: () => void;
  onUploadFile: (file: File) => Promise<void>;
  onDeleteFile: (fileRecord: UserFile) => Promise<void>;
  onApplyFilter: (filterJson: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string' || typeof ts === 'number') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? 'Saved' : d.toLocaleDateString();
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleDateString();
  }
  return 'Saved';
}

export function MyFilesDrawer({
  open,
  files,
  t,
  onClose,
  onUploadFile,
  onDeleteFile,
  onApplyFilter,
}: MyFilesDrawerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessage('');
    try {
      await onUploadFile(file);
      setMessage(`Uploaded "${file.name}".`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to upload file.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-[var(--cb-surface-solid)] border-l border-[var(--cb-border-strong)] shadow-2xl p-6 flex flex-col gap-5 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold">{t.myFiles}</h2>
            <p className="text-xs text-[var(--cb-ink-subtle)] mt-0.5">
              Private to your account — only you can access or delete these files and filters.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-2 rounded-xl hover:bg-[var(--cb-surface-alt)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-[var(--cb-accent)] hover:bg-[var(--cb-accent-hover)] cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            {busy ? 'Uploading...' : t.uploadFile}
          </button>
        </div>

        {message && (
          <p className="text-xs text-[var(--cb-accent)] font-medium">{message}</p>
        )}

        <div className="space-y-2.5 flex-1">
          {files.length === 0 ? (
            <div className="rounded-2xl p-8 text-center border border-dashed border-[var(--cb-border-strong)] text-sm text-[var(--cb-ink-muted)]">
              {t.emptyFiles}
            </div>
          ) : (
            files.map((f) => (
              <div
                key={f.id}
                className="rounded-2xl p-4 border border-[var(--cb-border)] bg-white/75 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {f.fileKind === 'filter' ? (
                      <Filter className="w-4 h-4 text-[var(--cb-accent)] shrink-0 mt-0.5" />
                    ) : (
                      <FileText className="w-4 h-4 text-[var(--cb-accent)] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{f.fileName}</p>
                      <p className="text-[11px] text-[var(--cb-ink-subtle)] tabular-nums">
                        {f.fileKind} · {formatBytes(f.sizeBytes)} · {formatDate(f.createdAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteFile(f)}
                    aria-label={`Delete ${f.fileName}`}
                    className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {f.fileKind === 'filter' && f.contentPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      onApplyFilter(f.contentPreview!);
                      onClose();
                    }}
                    className="frosted-btn px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    Apply saved filter
                  </button>
                )}

                {f.storageUrl && /^https?:\/\//i.test(f.storageUrl) && (
                  <div className="space-y-2">
                    {f.fileKind === 'image' && (
                      <img
                        src={f.storageUrl}
                        alt={f.fileName}
                        className="w-full max-h-40 object-cover rounded-xl border border-[var(--cb-border)]"
                      />
                    )}
                    <a
                      href={f.storageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs font-medium text-[var(--cb-accent)] hover:underline"
                    >
                      Open file
                    </a>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
