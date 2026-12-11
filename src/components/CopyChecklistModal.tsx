import React, { useEffect, useMemo, useState } from 'react';
import { Copy, X } from 'lucide-react';
import { ChecklistItem, ClassSection } from '../types';
import { detectCourseGroup } from '../utils/checklistFormat';

interface CopyChecklistModalProps {
  isOpen: boolean;
  onClose: () => void;
  sections: ClassSection[];
  activeSection: ClassSection | null;
  activeItems: ChecklistItem[];
  initialIntent?: 'pull' | 'push';
  onLoadSectionChecklist: (sectionId: string) => Promise<ChecklistItem[]>;
  onCopyItems: (
    sourceSectionId: string,
    targetSectionIds: string[],
    items: ChecklistItem[],
    options: { replaceExisting: boolean; resetCompleted: boolean; copyICan?: boolean },
  ) => Promise<void>;
}

export const CopyChecklistModal: React.FC<CopyChecklistModalProps> = ({
  isOpen,
  onClose,
  sections,
  activeSection,
  activeItems,
  initialIntent = 'pull',
  onLoadSectionChecklist,
  onCopyItems,
}) => {
  const [sourceSectionId, setSourceSectionId] = useState('');
  const [targetSectionIds, setTargetSectionIds] = useState<string[]>([]);
  const [itemsBySection, setItemsBySection] = useState<Record<string, ChecklistItem[]>>({});
  const [errorsBySection, setErrorsBySection] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [resetCompleted, setResetCompleted] = useState(true);
  const [copyICan, setCopyICan] = useState(true);
  const [isCopying, setIsCopying] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const getDefaultTargetsForSource = (
    chosenSourceId: string,
    allSections: ClassSection[],
    currentActive: ClassSection | null,
  ): string[] => {
    const candidates = allSections.filter((s) => s.id !== chosenSourceId);
    if (candidates.length === 0) return [];
    if (currentActive && chosenSourceId !== currentActive.id) {
      return [currentActive.id];
    }
    const sourceSec = allSections.find((s) => s.id === chosenSourceId);
    const sourceGroup = sourceSec ? detectCourseGroup(sourceSec.name) : 'other';
    if (sourceGroup !== 'other') {
      const sameGroup = candidates.filter((s) => detectCourseGroup(s.name) === sourceGroup);
      if (sameGroup.length > 0) return sameGroup.map((s) => s.id);
    }
    return candidates.map((s) => s.id);
  };

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setActionError(null);
    setReplaceExisting(true);
    setResetCompleted(true);
    setCopyICan(true);
    setErrorsBySection({});

    const seeded: Record<string, ChecklistItem[]> = {};
    if (activeSection) {
      seeded[activeSection.id] = activeItems;
    }
    setItemsBySection(seeded);

    const otherSections = sections.filter((s) => s.id !== activeSection?.id);
    if (initialIntent === 'push' && activeSection && activeItems.length > 0) {
      setSourceSectionId(activeSection.id);
      setTargetSectionIds(getDefaultTargetsForSource(activeSection.id, sections, activeSection));
    } else {
      setSourceSectionId('');
      setTargetSectionIds(activeSection ? [activeSection.id] : []);
    }

    if (otherSections.length === 0) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    void Promise.allSettled(
      otherSections.map(async (sec) => ({
        sectionId: sec.id,
        items: await onLoadSectionChecklist(sec.id),
      })),
    ).then((results) => {
      if (cancelled) return;
      const merged: Record<string, ChecklistItem[]> = { ...seeded };
      const errs: Record<string, string> = {};

      results.forEach((res, idx) => {
        const secId = otherSections[idx].id;
        if (res.status === 'fulfilled') {
          merged[secId] = res.value.items;
        } else {
          errs[secId] =
            res.reason instanceof Error ? res.reason.message : 'Unable to load checklist';
        }
      });

      setItemsBySection(merged);
      setErrorsBySection(errs);
      setIsLoading(false);

      const activeGroup = activeSection ? detectCourseGroup(activeSection.name) : 'other';
      let chosenSource = '';

      if (initialIntent === 'push' && activeSection && (merged[activeSection.id]?.length ?? 0) > 0) {
        chosenSource = activeSection.id;
      } else {
        const sameGroupOther =
          activeGroup !== 'other'
            ? otherSections.find(
                (s) =>
                  detectCourseGroup(s.name) === activeGroup &&
                  (merged[s.id]?.length ?? 0) > 0,
              )
            : undefined;
        const anyOtherWithItems = otherSections.find((s) => (merged[s.id]?.length ?? 0) > 0);
        const fallbackActive =
          activeSection && (merged[activeSection.id]?.length ?? 0) > 0 ? activeSection : undefined;
        chosenSource = (sameGroupOther || anyOtherWithItems || fallbackActive)?.id || '';
      }

      setSourceSectionId(chosenSource);
      if (chosenSource) {
        setTargetSectionIds(getDefaultTargetsForSource(chosenSource, sections, activeSection));
      } else {
        setTargetSectionIds([]);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, sections, activeSection, activeItems, initialIntent, onLoadSectionChecklist]);

  const targetCandidates = useMemo(
    () => sections.filter((s) => s.id !== sourceSectionId),
    [sections, sourceSectionId],
  );

  const algebra1Targets = useMemo(
    () => targetCandidates.filter((s) => detectCourseGroup(s.name) === 'algebra1'),
    [targetCandidates],
  );

  const algebraPlusTargets = useMemo(
    () => targetCandidates.filter((s) => detectCourseGroup(s.name) === 'algebraplus'),
    [targetCandidates],
  );

  if (!isOpen) return null;

  const sourceSection = sourceSectionId
    ? sections.find((s) => s.id === sourceSectionId) || null
    : null;
  const sourceICanText = (sourceSection?.iCanStatement || '').trim();
  const sourceItems = sourceSectionId ? itemsBySection[sourceSectionId] || [] : [];
  const anyPeriodHasItems = sections.some((s) => (itemsBySection[s.id]?.length ?? 0) > 0);

  const handleSelectSource = (nextSourceId: string) => {
    const count = itemsBySection[nextSourceId]?.length ?? 0;
    if (count === 0) return;
    setSourceSectionId(nextSourceId);
    setActionError(null);
    setTargetSectionIds((prev) => {
      const remaining = prev.filter((id) => id !== nextSourceId);
      if (remaining.length > 0) return remaining;
      return getDefaultTargetsForSource(nextSourceId, sections, activeSection);
    });
  };

  const handleConfirm = async () => {
    if (!sourceSectionId || sourceItems.length === 0 || targetSectionIds.length === 0 || isCopying) {
      return;
    }
    setIsCopying(true);
    setActionError(null);
    try {
      await onCopyItems(sourceSectionId, targetSectionIds, sourceItems, {
        replaceExisting,
        resetCompleted,
        copyICan: Boolean(sourceICanText) && copyICan,
      });
      onClose();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to copy checklist right now.',
      );
    } finally {
      setIsCopying(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-5 sm:p-6 max-w-2xl w-full max-h-[92vh] overflow-y-auto space-y-4 shadow-2xl animate-popIn relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-white cursor-pointer"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="space-y-1 pr-8">
          <h3 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Copy className="w-5 h-5 text-yellow-400 shrink-0" />
            <span>Copy Class Checklist</span>
          </h3>
          <p className="text-xs sm:text-sm text-neutral-400">
            Pick any period with checklist items to copy from, then choose which period(s) should
            receive it.
          </p>
        </div>

        {/* Step 1: Copy From */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wide text-yellow-300">
              1. Copy From (Period with Checklist)
            </span>
            {isLoading && (
              <span className="text-xs font-bold text-neutral-400">Checking all periods...</span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {sections.map((sec) => {
              const loadedItems = itemsBySection[sec.id];
              const count = loadedItems?.length ?? 0;
              const loadErr = errorsBySection[sec.id];
              const isSelected = sourceSectionId === sec.id;
              const isCurrent = activeSection?.id === sec.id;
              const course = detectCourseGroup(sec.name);
              const isEmpty = loadedItems !== undefined && count === 0;
              const isDisabled = Boolean(loadErr) || isEmpty || loadedItems === undefined;

              return (
                <button
                  key={sec.id}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => handleSelectSource(sec.id)}
                  className={`w-full text-left flex items-center justify-between gap-2 p-3 rounded-xl border-2 transition-colors ${
                    isSelected
                      ? 'bg-yellow-400/15 border-yellow-400 text-white cursor-pointer'
                      : isDisabled
                        ? 'bg-black/60 border-neutral-900 text-neutral-500 opacity-55 cursor-not-allowed'
                        : 'bg-black border-neutral-800 text-neutral-200 hover:border-yellow-400/60 cursor-pointer'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-black text-sm truncate">
                      {sec.name}
                      {isCurrent ? ' (Current)' : ''}
                    </div>
                    {course !== 'other' && (
                      <span className="text-[11px] font-bold text-neutral-400">
                        {course === 'algebraplus' ? 'Algebra +' : 'Algebra 1'}
                      </span>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg font-mono tabular-nums text-xs font-black shrink-0 ${
                      loadErr
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : loadedItems === undefined
                          ? 'bg-neutral-900 text-neutral-400'
                          : count > 0
                            ? 'bg-yellow-400 text-black'
                            : 'bg-neutral-900 text-neutral-500 border border-neutral-800'
                    }`}
                  >
                    {loadErr
                      ? 'Error'
                      : loadedItems === undefined
                        ? '...'
                        : count === 0
                          ? 'Empty'
                          : `${count} ${count === 1 ? 'item' : 'items'}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Preview of Selected Source Checklist */}
        {sourceSectionId && sourceItems.length > 0 ? (
          <div className="bg-black border border-neutral-800 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-black text-yellow-300">
                Preview from {sourceSection?.name}
              </span>
              <span className="font-mono tabular-nums font-bold text-neutral-400">
                {sourceItems.length} {sourceItems.length === 1 ? 'item' : 'items'}
              </span>
            </div>
            {sourceICanText && (
              <div className="bg-neutral-950 border border-yellow-400/35 rounded-xl px-3 py-2 text-xs text-neutral-100 font-bold">
                <span className="text-yellow-300 font-black mr-1.5">I Can:</span>
                <span className="break-words">{sourceICanText}</span>
              </div>
            )}
            <ul className="space-y-1 max-h-32 overflow-y-auto pr-1">
              {sourceItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2 text-xs sm:text-sm font-bold text-neutral-100"
                >
                  <span className="text-yellow-400 shrink-0" aria-hidden="true">
                    •
                  </span>
                  <span className="break-words">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : !isLoading && !anyPeriodHasItems ? (
          <div className="bg-black border border-neutral-800 rounded-2xl p-4 text-center text-xs sm:text-sm font-bold text-neutral-400">
            No periods have checklist items yet. Add at least one item in any period first, then
            copy it across your other classes.
          </div>
        ) : null}

        {/* Step 2: Copy To */}
        {sourceSectionId && sourceItems.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wide text-yellow-300">
                2. Copy To (Destination Periods)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {algebra1Targets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTargetSectionIds(algebra1Targets.map((s) => s.id))}
                    className="px-2.5 py-1 bg-neutral-900 hover:bg-yellow-400 hover:text-black text-yellow-300 font-black text-xs rounded-lg border border-yellow-400/40 transition-colors cursor-pointer"
                  >
                    Algebra 1 ({algebra1Targets.length})
                  </button>
                )}
                {algebraPlusTargets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTargetSectionIds(algebraPlusTargets.map((s) => s.id))}
                    className="px-2.5 py-1 bg-neutral-900 hover:bg-yellow-400 hover:text-black text-yellow-300 font-black text-xs rounded-lg border border-yellow-400/40 transition-colors cursor-pointer"
                  >
                    Algebra + ({algebraPlusTargets.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTargetSectionIds(targetCandidates.map((s) => s.id))}
                  className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 font-bold text-xs rounded-lg border border-neutral-700 transition-colors cursor-pointer"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setTargetSectionIds([])}
                  className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 font-bold text-xs rounded-lg border border-neutral-800 transition-colors cursor-pointer"
                >
                  None
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {targetCandidates.map((targetSec) => {
                const checked = targetSectionIds.includes(targetSec.id);
                const course = detectCourseGroup(targetSec.name);
                const isCurrent = activeSection?.id === targetSec.id;
                return (
                  <label
                    key={targetSec.id}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border-2 cursor-pointer transition-colors ${
                      checked
                        ? 'bg-yellow-400/15 border-yellow-400 text-white'
                        : 'bg-black border-neutral-800 text-neutral-300 hover:border-neutral-600'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setTargetSectionIds((prev) =>
                              prev.includes(targetSec.id) ? prev : [...prev, targetSec.id],
                            );
                          } else {
                            setTargetSectionIds((prev) =>
                              prev.filter((id) => id !== targetSec.id),
                            );
                          }
                        }}
                        className="w-4 h-4 accent-yellow-400 rounded cursor-pointer shrink-0"
                      />
                      <span className="font-bold text-sm truncate">
                        {targetSec.name}
                        {isCurrent ? ' (Current)' : ''}
                      </span>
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
          </div>
        )}

        <div className="bg-black border border-neutral-800 rounded-2xl p-3.5 space-y-2.5 text-xs sm:text-sm">
          <label className="flex items-center gap-2.5 cursor-pointer text-neutral-200 font-bold">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
            />
            <span>Replace existing checklist in selected destination periods</span>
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
          {sourceICanText && (
            <label className="flex items-center gap-2.5 cursor-pointer text-neutral-200 font-bold">
              <input
                type="checkbox"
                checked={copyICan}
                onChange={(e) => setCopyICan(e.target.checked)}
                className="w-4 h-4 accent-yellow-400 rounded cursor-pointer"
              />
              <span>Also copy &ldquo;I Can&rdquo; statement(s) to destination periods</span>
            </label>
          )}
        </div>

        {actionError && (
          <p className="text-xs sm:text-sm text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded-xl px-3.5 py-2.5 font-bold">
            {actionError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-bold text-sm rounded-xl border border-neutral-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={
              isLoading ||
              isCopying ||
              !sourceSectionId ||
              sourceItems.length === 0 ||
              targetSectionIds.length === 0
            }
            onClick={() => void handleConfirm()}
            className="px-5 py-2.5 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 disabled:opacity-45 text-black font-black text-sm rounded-xl shadow-lg cursor-pointer"
          >
            {isCopying
              ? 'Copying...'
              : sourceItems.length === 0
                ? 'No Checklist to Copy'
                : `Copy ${sourceItems.length} ${
                    sourceItems.length === 1 ? 'Item' : 'Items'
                  } to ${targetSectionIds.length} ${
                    targetSectionIds.length === 1 ? 'Period' : 'Periods'
                  }`}
          </button>
        </div>
      </div>
    </div>
  );
};
