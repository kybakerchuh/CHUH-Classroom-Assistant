import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, Trash2, X } from 'lucide-react';
import { parseGoogleDocLink } from '../utils/googleDocs';

interface AssignmentDocModalProps {
  isOpen: boolean;
  onClose: () => void;
  sectionName: string;
  currentUrl: string;
  onSaveUrl: (nextUrl: string) => Promise<void> | void;
}

export const AssignmentDocModal: React.FC<AssignmentDocModalProps> = ({
  isOpen,
  onClose,
  sectionName,
  currentUrl,
  onSaveUrl,
}) => {
  const [draftUrl, setDraftUrl] = useState(currentUrl);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDraftUrl(currentUrl);
    setErrorMsg(null);
    setIsSaving(false);
  }, [isOpen, currentUrl]);

  const trimmedDraft = draftUrl.trim();
  const parsedDraft = useMemo(
    () => (trimmedDraft ? parseGoogleDocLink(trimmedDraft) : null),
    [trimmedDraft],
  );

  if (!isOpen) return null;

  const hasSavedDoc = Boolean(currentUrl.trim());

  const handleSave = async () => {
    if (isSaving) return;
    if (!trimmedDraft) {
      if (!hasSavedDoc) return;
      setIsSaving(true);
      setErrorMsg(null);
      try {
        await onSaveUrl('');
        onClose();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to update assignment link.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (!parsedDraft) {
      setErrorMsg(
        'Please paste a valid Google Docs, Slides, Sheets, or Drive link (https://docs.google.com/... or https://drive.google.com/...).',
      );
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSaveUrl(parsedDraft.canonicalUrl);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save assignment link.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSaveUrl('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove assignment preview.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-5 sm:p-6 max-w-lg w-full space-y-4 shadow-2xl animate-popIn relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-white cursor-pointer"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="space-y-1 pr-8">
          <h3 className="text-xl font-black text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-yellow-400 shrink-0" />
            <span>Assignment Preview Doc</span>
          </h3>
          <p className="text-xs sm:text-sm text-neutral-400">
            Attach a Google Doc for <strong className="text-yellow-300">{sectionName}</strong> to
            display it side-by-side with your checklist.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="assignmentDocUrlInput"
            className="block text-xs font-black uppercase tracking-wide text-yellow-300"
          >
            Google Docs or Google Drive Link
          </label>
          <input
            id="assignmentDocUrlInput"
            type="url"
            maxLength={500}
            autoFocus
            value={draftUrl}
            onChange={(e) => {
              setDraftUrl(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSave();
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="https://docs.google.com/document/d/.../edit"
            className="w-full bg-black border border-neutral-700 focus:border-yellow-400 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-yellow-400"
          />

          {parsedDraft ? (
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/35 rounded-xl px-3 py-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Ready to embed as {parsedDraft.docTypeLabel} preview</span>
            </div>
          ) : trimmedDraft ? (
            <p className="text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-500/35 rounded-xl px-3 py-2">
              Paste a link from Google Docs, Slides, Sheets, Drawings, or Google Drive.
            </p>
          ) : null}

          <p className="text-xs text-neutral-400 leading-relaxed">
            Tip: In Google Docs, set Share to{' '}
            <strong className="text-neutral-200">&ldquo;Anyone with the link can view&rdquo;</strong>{' '}
            (or use File → Share → Publish to web) so it loads cleanly on the board.
          </p>
        </div>

        {errorMsg && (
          <p className="text-xs sm:text-sm text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded-xl px-3.5 py-2.5 font-bold">
            {errorMsg}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {hasSavedDoc && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleRemove()}
              className="mr-auto px-3.5 py-2 bg-neutral-900 hover:bg-neutral-800 text-rose-300 font-bold text-xs sm:text-sm rounded-xl border border-rose-500/35 flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Doc</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-bold text-xs sm:text-sm rounded-xl border border-neutral-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving || (trimmedDraft ? !parsedDraft : !hasSavedDoc)}
            onClick={() => void handleSave()}
            className="px-4 py-2 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 disabled:opacity-45 disabled:cursor-not-allowed text-black font-black text-xs sm:text-sm rounded-xl shadow-md cursor-pointer"
          >
            {isSaving
              ? 'Saving...'
              : trimmedDraft
                ? 'Save Doc Preview'
                : 'Remove Doc'}
          </button>
        </div>
      </div>
    </div>
  );
};
