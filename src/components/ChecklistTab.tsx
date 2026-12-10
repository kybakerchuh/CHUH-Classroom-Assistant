import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  Copy,
  Edit3,
  MonitorPlay,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { ChecklistItem, ClassSection } from '../types';
import {
  cleanSingleChecklistLine,
  detectCourseGroup,
  parseAndCleanChecklistInput,
} from '../utils/checklistFormat';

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
  onCopyToSections: (
    targetSectionIds: string[],
    options: { replaceExisting: boolean; resetCompleted: boolean },
  ) => Promise<void> | void;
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
  onCopyToSections,
  onOpenProjector,
}) => {
  const [rawInput, setRawInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const [showCopyModal, setShowCopyModal] = useState(false);
  const [selectedTargetIds, setSelectedTargetIds] = useState<string[]>([]);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [resetCompleted, setResetCompleted] = useState(true);
  const [isCopying, setIsCopying] = useState(false);

  const cleanedPreview = useMemo(() => parseAndCleanChecklistInput(rawInput), [rawInput]);

  const completedCount = useMemo(
    () => items.filter((item) => item.completed).length,
    [items],
  );
  const progressPct =
    items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const otherSections = useMemo(
    () => sections.filter((s) => s.id !== section?.id),
    [sections, section?.id],
  );

  const algebra1Targets = useMemo(
    () => otherSections.filter((s) => detectCourseGroup(s.name) === 'algebra1'),
    [otherSections],
  );

  const algebraPlusTargets = useMemo(
    () => otherSections.filter((s) => detectCourseGroup(s.name) === 'algebraplus'),
    [otherSections],
  );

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

  const handleOpenCopyModal = () => {
    const activeGroup = section ? detectCourseGroup(section.name) : 'other';
    if (activeGroup === 'algebra1' && algebra1Targets.length > 0) {
      setSelectedTargetIds(algebra1Targets.map((s) => s.id));
    } else if (activeGroup === 'algebraplus' && algebraPlusTargets.length > 0) {
      setSelectedTargetIds(algebraPlusTargets.map((s) => s.id));
    } else {
      setSelectedTargetIds(otherSections.map((s) => s.id));
    }
    setReplaceExisting(true);
    setResetCompleted(true);
    setShowCopyModal(true);
  };

  const handleConfirmCopy = async () => {
    if (selectedTargetIds.length === 0 || items.length === 0 || isCopying) return;
    setIsCopying(true);
    try {
      await onCopyToSections(selectedTargetIds, { replaceExisting, resetCompleted });
      setShowCopyModal(false);
    } finally {
      setIsCopying(false);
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

            {otherSections.length > 0 && items.length > 0 && (
              <button
                type="button"
                onClick={handleOpenCopyModal}
                className="px-3.5 py-2 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-xs sm:text-sm rounded-xl border border-yellow-400/35 flex items-center gap-1.5 transition-colors"
              >
                <Copy className="w-4 h-4" />
                <span>Copy to Classes</span>
              </button>
            )}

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

      {/* Active Checklist Items */}
      <section className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 shadow-xl">
        {items.length === 0 ? (
          <div className="bg-black border border-dashed border-neutral-800 rounded-2xl py-12 px-6 text-center space-y-2">
            <p className="text-lg font-black text-neutral-200">
              No checklist items yet for {section?.name || 'this class'}
            </p>
            <p className="text-sm text-neutral-400 max-w-md mx-auto">
              Type or paste today&apos;s agenda above, or switch to another class period and click{' '}
              <strong className="text-yellow-300">Copy to Classes</strong>.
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
      </section>

      {/* Copy Checklist to Other Classes Modal */}
      {showCopyModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-5 sm:p-6 max-w-lg w-full space-y-4 shadow-2xl animate-popIn relative">
            <button
              type="button"
              onClick={() => setShowCopyModal(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="space-y-1 pr-8">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <Copy className="w-5 h-5 text-yellow-400" />
                <span>Copy Checklist to Classes</span>
              </h3>
              <p className="text-xs sm:text-sm text-neutral-400">
                Copy these {items.length} bullet items from{' '}
                <strong className="text-yellow-300">{section?.name}</strong> to your other classes.
              </p>
            </div>

            {/* Quick Class Group Selectors */}
            <div className="flex flex-wrap gap-2">
              {algebra1Targets.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTargetIds(algebra1Targets.map((s) => s.id))}
                  className="px-3 py-1.5 bg-neutral-900 hover:bg-yellow-400 hover:text-black text-yellow-300 font-black text-xs rounded-xl border border-yellow-400/40 transition-colors"
                >
                  Other Algebra 1 ({algebra1Targets.length})
                </button>
              )}
              {algebraPlusTargets.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTargetIds(algebraPlusTargets.map((s) => s.id))}
                  className="px-3 py-1.5 bg-neutral-900 hover:bg-yellow-400 hover:text-black text-yellow-300 font-black text-xs rounded-xl border border-yellow-400/40 transition-colors"
                >
                  Other Algebra + ({algebraPlusTargets.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedTargetIds(otherSections.map((s) => s.id))}
                className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 font-bold text-xs rounded-xl border border-neutral-700 transition-colors"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedTargetIds([])}
                className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 font-bold text-xs rounded-xl border border-neutral-800 transition-colors"
              >
                None
              </button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {otherSections.map((targetSec) => {
                const checked = selectedTargetIds.includes(targetSec.id);
                const course = detectCourseGroup(targetSec.name);
                return (
                  <label
                    key={targetSec.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-yellow-400/10 border-yellow-400 text-white'
                        : 'bg-black border-neutral-800 text-neutral-300 hover:border-neutral-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedTargetIds((prev) =>
                              prev.includes(targetSec.id) ? prev : [...prev, targetSec.id],
                            );
                          } else {
                            setSelectedTargetIds((prev) =>
                              prev.filter((id) => id !== targetSec.id),
                            );
                          }
                        }}
                        className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
                      />
                      <span className="font-bold text-sm truncate">{targetSec.name}</span>
                    </div>
                    {course !== 'other' && (
                      <span className="px-2 py-0.5 rounded-lg bg-neutral-900 border border-neutral-700 text-[11px] font-black text-yellow-300 shrink-0">
                        {course === 'algebraplus' ? 'Algebra +' : 'Algebra 1'}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            <div className="bg-black border border-neutral-800 rounded-2xl p-3.5 space-y-2.5 text-xs sm:text-sm">
              <label className="flex items-center gap-2.5 cursor-pointer text-neutral-200 font-bold">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                  className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
                />
                <span>Replace existing checklist in selected classes</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer text-neutral-200 font-bold">
                <input
                  type="checkbox"
                  checked={resetCompleted}
                  onChange={(e) => setResetCompleted(e.target.checked)}
                  className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
                />
                <span>Start all copied items unchecked</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCopyModal(false)}
                className="px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-bold text-sm rounded-xl border border-neutral-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={selectedTargetIds.length === 0 || isCopying}
                onClick={() => void handleConfirmCopy()}
                className="px-5 py-2.5 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 disabled:opacity-45 text-black font-black text-sm rounded-xl shadow-lg"
              >
                {isCopying
                  ? 'Copying...'
                  : `Copy to ${selectedTargetIds.length} ${selectedTargetIds.length === 1 ? 'Class' : 'Classes'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
