import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  MonitorPlay,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { ChecklistItem, ClassSection } from '../types';
import { cleanSingleChecklistLine, parseAndCleanChecklistInput } from '../utils/checklistFormat';
import { parseGoogleDocLink } from '../utils/googleDocs';
import { AssignmentDocModal } from './AssignmentDocModal';
import { CopyChecklistModal } from './CopyChecklistModal';

interface ChecklistTabProps {
  section: ClassSection | null;
  sections: ClassSection[];
  items: ChecklistItem[];
  onAddItems: (texts: string[]) => Promise<void> | void;
  onToggleItem: (item: ChecklistItem) => Promise<void> | void;
  onEditItem: (item: ChecklistItem, nextText: string) => Promise<void> | void;
  onMoveItem: (index: number, direction: 'up' | 'down') => Promise<void> | void;
  onDeleteItem: (item: ChecklistItem) => Promise<void> | void;
  onUncheckAll: () => Promise<void> | void;
  onClearCompleted: () => Promise<void> | void;
  onClearAll: () => Promise<void> | void;
  onSaveICanStatement: (nextStatement: string) => Promise<void> | void;
  onSaveAssignmentDocUrl: (nextUrl: string) => Promise<void> | void;
  onLoadSectionChecklist: (sectionId: string) => Promise<ChecklistItem[]>;
  onCopyChecklistBetweenSections: (
    sourceSectionId: string,
    targetSectionIds: string[],
    items: ChecklistItem[],
    options: { replaceExisting: boolean; resetCompleted: boolean; copyICan?: boolean },
  ) => Promise<void>;
  onOpenProjector: () => void;
}

export const ChecklistTab: React.FC<ChecklistTabProps> = ({
  section,
  sections,
  items,
  onAddItems,
  onToggleItem,
  onEditItem,
  onMoveItem,
  onDeleteItem,
  onUncheckAll,
  onClearCompleted,
  onClearAll,
  onSaveICanStatement,
  onSaveAssignmentDocUrl,
  onLoadSectionChecklist,
  onCopyChecklistBetweenSections,
  onOpenProjector,
}) => {
  const [rawInput, setRawInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const savedICan = (section?.iCanStatement || '').trim();
  const [iCanDraft, setICanDraft] = useState(savedICan);
  const [isSavingICan, setIsSavingICan] = useState(false);
  const isEditingICanRef = useRef(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const [copyModalIntent, setCopyModalIntent] = useState<'pull' | 'push' | null>(null);
  const [showDocModal, setShowDocModal] = useState(false);

  const savedDocUrl = (section?.assignmentDocUrl || '').trim();
  const parsedDoc = useMemo(
    () => (savedDocUrl ? parseGoogleDocLink(savedDocUrl) : null),
    [savedDocUrl],
  );

  useEffect(() => {
    if (!isEditingICanRef.current) {
      setICanDraft((section?.iCanStatement || '').trim());
    }
  }, [section?.id, section?.iCanStatement]);

  const trimmedICanDraft = iCanDraft.trim();
  const isICanDirty = trimmedICanDraft !== savedICan;

  const handleSaveICan = async (valueToSave = trimmedICanDraft) => {
    if (!section || isSavingICan) return;
    const cleaned = valueToSave.trim().slice(0, 600);
    if (cleaned === savedICan) return;
    setIsSavingICan(true);
    try {
      await onSaveICanStatement(cleaned);
    } finally {
      setIsSavingICan(false);
    }
  };

  const cleanedPreview = useMemo(() => parseAndCleanChecklistInput(rawInput), [rawInput]);

  const completedCount = useMemo(
    () => items.filter((item) => item.completed).length,
    [items],
  );
  const progressPct =
    items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const handleSubmitInput = async () => {
    if (cleanedPreview.length === 0 || isSaving) return;
    setIsSaving(true);
    try {
      await onAddItems(cleanedPreview);
      setRawInput('');
    } finally {
      setIsSaving(false);
    }
  };

  const startEditing = (item: ChecklistItem) => {
    setEditingId(item.id);
    setEditingText(item.text);
  };

  const commitEdit = async (item: ChecklistItem) => {
    const cleaned = cleanSingleChecklistLine(editingText);
    setEditingId(null);
    if (!cleaned || cleaned === item.text) return;
    await onEditItem(item, cleaned);
  };

  return (
    <div className="space-y-4">
      {/* "I Can" Statements Section (Above the Daily Checklist) */}
      <section className="bg-neutral-950 border border-yellow-400/45 rounded-2xl p-4 sm:p-5 shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="iCanStatementInput"
            className="text-base sm:text-lg font-black text-yellow-300 flex items-center gap-2"
          >
            <Target className="w-5 h-5 text-yellow-400 shrink-0" />
            <span>&ldquo;I Can&rdquo; Statements</span>
          </label>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-neutral-400 hidden sm:inline">
              Shown above the daily checklist in both views
            </span>
            {savedICan && !isICanDirty && (
              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold">
                Saved
              </span>
            )}
            {isICanDirty && (
              <span className="px-2 py-0.5 rounded-lg bg-yellow-400/15 border border-yellow-400/40 text-yellow-300 font-bold">
                Unsaved edits
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <textarea
            id="iCanStatementInput"
            rows={2}
            maxLength={600}
            value={iCanDraft}
            onFocus={() => {
              isEditingICanRef.current = true;
            }}
            onChange={(e) => setICanDraft(e.target.value)}
            onBlur={() => {
              isEditingICanRef.current = false;
              if (isICanDirty) {
                void handleSaveICan();
              }
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleSaveICan();
              }
            }}
            placeholder={
              'Write today\'s "I Can" statement(s) for this class...\nExample: I can solve two-step linear equations and check my solution.'
            }
            className="flex-1 bg-black border border-neutral-700 focus:border-yellow-400 rounded-xl px-4 py-3 text-base sm:text-lg font-bold text-white placeholder-neutral-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none resize-y min-h-[68px]"
          />
          <div className="flex sm:flex-col items-stretch gap-2 shrink-0">
            <button
              type="button"
              disabled={!isICanDirty || isSavingICan}
              onClick={() => void handleSaveICan()}
              className="px-4 py-2.5 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 disabled:opacity-45 disabled:cursor-not-allowed text-black font-black text-xs sm:text-sm rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingICan ? 'Saving...' : 'Save I Can'}</span>
            </button>
            {(savedICan || trimmedICanDraft) && (
              <button
                type="button"
                disabled={isSavingICan}
                onClick={() => {
                  setICanDraft('');
                  void handleSaveICan('');
                }}
                className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-rose-300 font-bold text-xs rounded-xl border border-neutral-700 flex items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Header & Class Actions */}
      <section className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                <span aria-hidden="true">✅</span>
                <span>Daily Class Checklist</span>
              </h2>
              {section && (
                <span className="px-3 py-1 rounded-xl bg-yellow-400/15 border border-yellow-400/40 text-yellow-300 font-black text-xs sm:text-sm">
                  {section.name}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-neutral-400">
              Saved individually for this class period. Paste messy notes or type tasks—everything
              automatically cleans into neat bullet points.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenProjector}
              className="px-3.5 py-2 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-black text-xs sm:text-sm rounded-xl shadow-md flex items-center gap-1.5 transition-all"
            >
              <MonitorPlay className="w-4 h-4" />
              <span>Project Checklist</span>
            </button>

            {sections.length > 1 && (
              <button
                type="button"
                onClick={() => setCopyModalIntent('pull')}
                className="px-3.5 py-2 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-xs sm:text-sm rounded-xl border border-yellow-400/35 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Copy from Period</span>
              </button>
            )}

            {sections.length > 1 && items.length > 0 && (
              <button
                type="button"
                onClick={() => setCopyModalIntent('push')}
                className="px-3.5 py-2 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-xs sm:text-sm rounded-xl border border-yellow-400/35 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Copy to Classes</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowDocModal(true)}
              className={`px-3.5 py-2 font-extrabold text-xs sm:text-sm rounded-xl border flex items-center gap-1.5 transition-colors cursor-pointer ${
                parsedDoc
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                  : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-yellow-300 border-neutral-700'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>{parsedDoc ? 'Doc Attached' : 'Attach Doc'}</span>
            </button>

            {completedCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void onUncheckAll()}
                  className="px-3 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 font-bold text-xs sm:text-sm rounded-xl border border-neutral-700 flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-yellow-400" />
                  <span>Uncheck All</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onClearCompleted()}
                  className="px-3 py-2 bg-neutral-900 hover:bg-neutral-800 text-emerald-300 font-bold text-xs sm:text-sm rounded-xl border border-emerald-500/35 flex items-center gap-1.5 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Clear Done ({completedCount})</span>
                </button>
              </>
            )}

            {items.length > 0 && (
              <button
                type="button"
                onClick={() => void onClearAll()}
                className="px-3 py-2 bg-neutral-900 hover:bg-neutral-800 text-rose-300 font-bold text-xs sm:text-sm rounded-xl border border-rose-500/35 flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        {items.length > 0 && (
          <div className="bg-black border border-neutral-800 rounded-xl p-3 flex items-center gap-4">
            <span className="font-mono tabular-nums font-black text-sm text-yellow-300 shrink-0">
              {completedCount}/{items.length} Done
            </span>
            <div className="flex-1 bg-neutral-900 rounded-full h-2.5 overflow-hidden border border-neutral-800">
              <div
                className="bg-gradient-to-r from-yellow-400 to-emerald-400 h-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono tabular-nums font-bold text-xs text-neutral-400 shrink-0">
              {progressPct}%
            </span>
          </div>
        )}
      </section>

      {/* Paste or Type New Checklist Items */}
      <section className="bg-neutral-950 border border-yellow-400/35 rounded-2xl p-4 sm:p-5 shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="checklistPasteInput"
            className="text-sm sm:text-base font-black text-yellow-300 flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-yellow-400" />
            <span>Type or Paste Checklist Items</span>
          </label>
          <span className="text-xs text-neutral-400">
            Press <kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-700 rounded text-neutral-200 font-mono">Enter</kbd> to add ·{' '}
            <kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-700 rounded text-neutral-200 font-mono">Shift + Enter</kbd> for multiple lines
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <textarea
            id="checklistPasteInput"
            rows={3}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSubmitInput();
              }
            }}
            placeholder={
              'Type an item or paste a whole list here...\nExample: - [ ] warm up p.12   * guided notes   3) turn in exit ticket'
            }
            className="flex-1 bg-black border border-neutral-700 focus:border-yellow-400 rounded-xl px-4 py-3 text-sm sm:text-base text-white placeholder-neutral-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none resize-y min-h-[82px]"
          />
          <button
            type="button"
            disabled={cleanedPreview.length === 0 || isSaving}
            onClick={() => void handleSubmitInput()}
            className="px-5 py-3 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 disabled:opacity-45 disabled:cursor-not-allowed text-black font-black text-sm rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" />
            <span>
              {cleanedPreview.length > 1
                ? `Add ${cleanedPreview.length} Neat Bullets`
                : 'Add Neat Bullet'}
            </span>
          </button>
        </div>

        {/* Live Formatting Preview */}
        {cleanedPreview.length > 0 && (
          <div className="bg-black border border-yellow-400/30 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-black text-yellow-300">
                Auto-Cleaned Bullet Preview ({cleanedPreview.length}{' '}
                {cleanedPreview.length === 1 ? 'item' : 'items'})
              </span>
              <button
                type="button"
                onClick={() => setRawInput('')}
                className="text-neutral-400 hover:text-white font-bold"
              >
                Clear input
              </button>
            </div>
            <ul className="space-y-1.5">
              {cleanedPreview.map((previewText, idx) => (
                <li
                  key={`${idx}_${previewText}`}
                  className="flex items-start gap-2.5 text-sm font-bold text-neutral-100"
                >
                  <span className="text-yellow-400 font-black mt-0.5" aria-hidden="true">
                    •
                  </span>
                  <span>{previewText}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Active Checklist Items (side-by-side with Doc Preview when attached) */}
      <section className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 shadow-xl">
        <div
          className={
            parsedDoc
              ? 'grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch'
              : ''
          }
        >
          <div className="min-w-0">
            {items.length === 0 ? (
          <div className="bg-black border border-dashed border-neutral-800 rounded-2xl py-12 px-6 text-center space-y-2">
            <p className="text-lg font-black text-neutral-200">
              No checklist items yet for {section?.name || 'this class'}
            </p>
            <p className="text-sm text-neutral-400 max-w-md mx-auto">
              Type or paste today&apos;s agenda above, or click{' '}
              <strong className="text-yellow-300">Copy from Period</strong> above to copy from
              another class.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {items.map((item, idx) => {
              const isEditing = editingId === item.id;
              return (
                <li
                  key={item.id}
                  className={`bg-black border-2 rounded-2xl px-3.5 sm:px-4 py-3 flex items-center justify-between gap-3 transition-all ${
                    item.completed
                      ? 'border-emerald-500/40 bg-emerald-950/15'
                      : 'border-neutral-800 hover:border-yellow-400/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => void onToggleItem(item)}
                      aria-label={
                        item.completed
                          ? `Mark "${item.text}" incomplete`
                          : `Mark "${item.text}" complete`
                      }
                      className={`p-1 rounded-xl transition-colors shrink-0 ${
                        item.completed
                          ? 'text-emerald-400 hover:text-emerald-300'
                          : 'text-yellow-400 hover:text-yellow-300'
                      }`}
                    >
                      {item.completed ? (
                        <CheckSquare className="w-7 h-7" />
                      ) : (
                        <Square className="w-7 h-7" />
                      )}
                    </button>

                    <span
                      aria-hidden="true"
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        item.completed ? 'bg-emerald-400' : 'bg-yellow-400'
                      }`}
                    />

                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-2 min-w-0">
                        <input
                          type="text"
                          value={editingText}
                          maxLength={200}
                          autoFocus
                          onChange={(e) => setEditingText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void commitEdit(item);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          className="flex-1 min-w-0 bg-neutral-950 border border-yellow-400 rounded-xl px-3 py-1.5 text-sm sm:text-base font-bold text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void commitEdit(item)}
                          className="px-3 py-1.5 bg-yellow-400 text-black font-black text-xs rounded-xl shrink-0"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1.5 bg-neutral-900 text-neutral-300 rounded-xl shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onToggleItem(item)}
                        className={`text-left text-base sm:text-lg font-extrabold leading-snug break-words min-w-0 flex-1 ${
                          item.completed ? 'line-through text-neutral-500' : 'text-white'
                        }`}
                      >
                        {item.text}
                      </button>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void onMoveItem(idx, 'up')}
                        title="Move up"
                        className="p-2 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-30 text-neutral-300 rounded-xl border border-neutral-800 transition-colors"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => void onMoveItem(idx, 'down')}
                        title="Move down"
                        className="p-2 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-30 text-neutral-300 rounded-xl border border-neutral-800 transition-colors"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                        title="Edit item"
                        className="p-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-yellow-300 rounded-xl border border-neutral-800 transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteItem(item)}
                        title="Delete item"
                        className="p-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 rounded-xl border border-neutral-800 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
          </div>

          {parsedDoc && (
            <div className="min-h-[440px] lg:min-h-[520px] bg-black border-2 border-yellow-400/40 rounded-2xl overflow-hidden flex flex-col">
              <div className="px-3.5 py-2.5 border-b border-neutral-800 bg-neutral-950 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-yellow-400 shrink-0" />
                  <span className="text-xs sm:text-sm font-black text-yellow-300 truncate">
                    {parsedDoc.docTypeLabel} Preview
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={parsedDoc.openUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-yellow-300 font-bold text-xs rounded-lg border border-neutral-700 inline-flex items-center gap-1 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setShowDocModal(true)}
                    className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-yellow-300 font-bold text-xs rounded-lg border border-neutral-700 cursor-pointer transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void onSaveAssignmentDocUrl('')}
                    title="Remove assignment preview"
                    className="p-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 rounded-lg border border-neutral-700 cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-0 bg-white">
                <iframe
                  key={parsedDoc.previewUrl}
                  src={parsedDoc.previewUrl}
                  title={`${parsedDoc.docTypeLabel} assignment preview`}
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Unified Copy Checklist Modal */}
      <CopyChecklistModal
        isOpen={copyModalIntent !== null}
        onClose={() => setCopyModalIntent(null)}
        sections={sections}
        activeSection={section}
        activeItems={items}
        initialIntent={copyModalIntent ?? 'pull'}
        onLoadSectionChecklist={onLoadSectionChecklist}
        onCopyItems={onCopyChecklistBetweenSections}
      />

      <AssignmentDocModal
        isOpen={showDocModal}
        onClose={() => setShowDocModal(false)}
        sectionName={section?.name || 'this class'}
        currentUrl={savedDocUrl}
        onSaveUrl={onSaveAssignmentDocUrl}
      />
    </div>
  );
};
