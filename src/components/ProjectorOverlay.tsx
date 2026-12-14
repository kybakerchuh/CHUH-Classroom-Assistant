import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  ListOrdered,
  OctagonAlert,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Square,
  Target,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { COLOR_DEFINITIONS, PASS_LIGHT_META, suggestEmojiForSoundLabel } from '../constants';
import {
  ChecklistItem,
  ClassSection,
  ClassroomConfig,
  GroupItem,
  PassLightStatus,
  ProjectorMode,
  SoundButton,
  StudentRecord,
} from '../types';
import { subscribeStopAllSounds } from '../utils/audio';
import { parseAndCleanChecklistInput } from '../utils/checklistFormat';
import { formatElapsedDuration, getQuarterPassStats } from '../utils/formatting';
import { parseGoogleDocLink } from '../utils/googleDocs';
import { AssignmentDocModal } from './AssignmentDocModal';
import { CopyChecklistModal } from './CopyChecklistModal';
import { LiveRestroomBanner } from './LiveRestroomBanner';
import { PassTrafficLightProjectorCard } from './PassTrafficLight';

export interface SpotlightWinnerInfo {
  id: string;
  name: string;
  groupName: string;
  groupId: string;
}

type GroupFontMode = 'auto' | 'standard' | 'compact';

interface FitTier {
  fontSize: number;
  rowHeight: number;
  gap: number;
  textClass: string;
  padClass: string;
  gapClass: string;
  innerGapClass: string;
  dotClass: string;
}

const AUTO_FIT_TIERS: FitTier[] = [
  { fontSize: 32, rowHeight: 62, gap: 8, textClass: 'text-[32px] leading-tight', padClass: 'px-3.5 py-2.5', gapClass: 'gap-2', innerGapClass: 'gap-3', dotClass: 'w-3 h-3' },
  { fontSize: 28, rowHeight: 54, gap: 7, textClass: 'text-[28px] leading-tight', padClass: 'px-3 py-2', gapClass: 'gap-1.5', innerGapClass: 'gap-2.5', dotClass: 'w-3 h-3' },
  { fontSize: 24, rowHeight: 46, gap: 6, textClass: 'text-[24px] leading-tight', padClass: 'px-3 py-1.5', gapClass: 'gap-1.5', innerGapClass: 'gap-2.5', dotClass: 'w-2.5 h-2.5' },
  { fontSize: 21, rowHeight: 41, gap: 6, textClass: 'text-[21px] leading-tight', padClass: 'px-2.5 py-1.5', gapClass: 'gap-1.5', innerGapClass: 'gap-2', dotClass: 'w-2.5 h-2.5' },
  { fontSize: 18, rowHeight: 34, gap: 5, textClass: 'text-[18px] leading-tight', padClass: 'px-2.5 py-1', gapClass: 'gap-1', innerGapClass: 'gap-2', dotClass: 'w-2 h-2' },
  { fontSize: 16, rowHeight: 31, gap: 4, textClass: 'text-[16px] leading-tight', padClass: 'px-2.5 py-1', gapClass: 'gap-1', innerGapClass: 'gap-2', dotClass: 'w-2 h-2' },
  { fontSize: 14, rowHeight: 28, gap: 4, textClass: 'text-[14px] leading-tight', padClass: 'px-2 py-1', gapClass: 'gap-1', innerGapClass: 'gap-1.5', dotClass: 'w-2 h-2' },
  { fontSize: 12, rowHeight: 22, gap: 3, textClass: 'text-[12px] leading-tight', padClass: 'px-2 py-0.5', gapClass: 'gap-0.5', innerGapClass: 'gap-1.5', dotClass: 'w-1.5 h-1.5' },
  { fontSize: 11, rowHeight: 20, gap: 2, textClass: 'text-[11px] leading-tight', padClass: 'px-1.5 py-0.5', gapClass: 'gap-0.5', innerGapClass: 'gap-1', dotClass: 'w-1.5 h-1.5' },
];

function fitsRowBudget(tier: FitTier, rows: number, availH: number): boolean {
  if (rows <= 0) return true;
  const total = rows * tier.rowHeight + Math.max(0, rows - 1) * tier.gap;
  return total <= availH;
}

function computeAutoFitLayout(
  width: number,
  height: number,
  maxStudents: number,
): { tier: FitTier; twoCols: boolean } {
  if (height <= 0 || maxStudents <= 0) {
    const fallback =
      maxStudents > 8
        ? AUTO_FIT_TIERS[5]
        : maxStudents > 5
          ? AUTO_FIT_TIERS[3]
          : AUTO_FIT_TIERS[0];
    return { tier: fallback, twoCols: false };
  }

  const availH = Math.max(40, height - 10);
  const singleMatch = AUTO_FIT_TIERS.find((t) => fitsRowBudget(t, maxStudents, availH));

  if (singleMatch && (singleMatch.fontSize >= 16 || width < 250)) {
    return { tier: singleMatch, twoCols: false };
  }

  if (width >= 250 && maxStudents >= 5) {
    const twoColRows = Math.ceil(maxStudents / 2);
    const twoColMatch = AUTO_FIT_TIERS.find(
      (t) => t.fontSize <= 24 && fitsRowBudget(t, twoColRows, availH),
    );
    if (twoColMatch && (!singleMatch || twoColMatch.fontSize > singleMatch.fontSize)) {
      return { tier: twoColMatch, twoCols: true };
    }
  }

  return {
    tier: singleMatch || AUTO_FIT_TIERS[AUTO_FIT_TIERS.length - 1],
    twoCols: false,
  };
}

interface ChecklistFitTier {
  textClass: string;
  padClass: string;
  itemGapClass: string;
  listLayoutClass: string;
  iconClass: string;
  dotClass: string;
  cols: 1 | 2 | 3;
}

const CHECKLIST_FIT_TIERS: ChecklistFitTier[] = [
  {
    textClass: 'text-xl sm:text-2xl xl:text-[30px] leading-snug',
    padClass: 'px-5 sm:px-6 py-3.5 sm:py-4',
    itemGapClass: 'gap-3.5 sm:gap-4',
    listLayoutClass: 'flex flex-col gap-3',
    iconClass: 'w-8 h-8 sm:w-9 sm:h-9',
    dotClass: 'w-3 h-3',
    cols: 1,
  },
  {
    textClass: 'text-lg sm:text-xl xl:text-[26px] leading-snug',
    padClass: 'px-4 sm:px-5 py-3 sm:py-3.5',
    itemGapClass: 'gap-3 sm:gap-3.5',
    listLayoutClass: 'flex flex-col gap-2.5',
    iconClass: 'w-7 h-7 sm:w-8 sm:h-8',
    dotClass: 'w-2.5 h-2.5',
    cols: 1,
  },
  {
    textClass: 'text-base sm:text-lg xl:text-[22px] leading-snug',
    padClass: 'px-4 sm:px-5 py-2.5 sm:py-3',
    itemGapClass: 'gap-3',
    listLayoutClass: 'flex flex-col gap-2',
    iconClass: 'w-6 h-6 sm:w-7 sm:h-7',
    dotClass: 'w-2.5 h-2.5',
    cols: 1,
  },
  {
    textClass: 'text-sm sm:text-base xl:text-[19px] leading-snug',
    padClass: 'px-3.5 sm:px-4 py-2 sm:py-2.5',
    itemGapClass: 'gap-2.5 sm:gap-3',
    listLayoutClass: 'flex flex-col gap-2',
    iconClass: 'w-5 h-5 sm:w-6 sm:h-6',
    dotClass: 'w-2 h-2',
    cols: 1,
  },
  {
    textClass: 'text-sm sm:text-[15px] xl:text-[17px] leading-snug',
    padClass: 'px-3.5 py-2',
    itemGapClass: 'gap-2.5',
    listLayoutClass: 'flex flex-col gap-1.5',
    iconClass: 'w-5 h-5',
    dotClass: 'w-2 h-2',
    cols: 1,
  },
  {
    textClass: 'text-xs sm:text-sm xl:text-[15px] leading-snug',
    padClass: 'px-3 py-1.5',
    itemGapClass: 'gap-2',
    listLayoutClass: 'flex flex-col gap-1.5',
    iconClass: 'w-4 h-4 sm:w-5 sm:h-5',
    dotClass: 'w-1.5 h-1.5',
    cols: 1,
  },
  {
    textClass: 'text-xs sm:text-[13px] xl:text-[14px] leading-tight',
    padClass: 'px-3 py-1.5',
    itemGapClass: 'gap-2',
    listLayoutClass: 'flex flex-col gap-1',
    iconClass: 'w-4 h-4',
    dotClass: 'w-1.5 h-1.5',
    cols: 1,
  },
  {
    textClass: 'text-[12px] sm:text-[13px] leading-tight',
    padClass: 'px-2.5 py-1',
    itemGapClass: 'gap-1.5',
    listLayoutClass: 'flex flex-col gap-1',
    iconClass: 'w-4 h-4',
    dotClass: 'w-1.5 h-1.5',
    cols: 1,
  },
  {
    textClass: 'text-[12px] leading-tight',
    padClass: 'px-2.5 py-1',
    itemGapClass: 'gap-1.5',
    listLayoutClass: 'flex flex-col gap-1',
    iconClass: 'w-3.5 h-3.5',
    dotClass: 'w-1.5 h-1.5',
    cols: 1,
  },
  {
    textClass: 'text-xs sm:text-sm xl:text-[15px] leading-tight',
    padClass: 'px-3 py-1.5',
    itemGapClass: 'gap-2',
    listLayoutClass: 'grid grid-cols-2 gap-2 items-stretch',
    iconClass: 'w-4 h-4 sm:w-5 sm:h-5',
    dotClass: 'w-1.5 h-1.5',
    cols: 2,
  },
  {
    textClass: 'text-[12px] sm:text-[13px] leading-tight',
    padClass: 'px-2.5 py-1.5',
    itemGapClass: 'gap-1.5',
    listLayoutClass: 'grid grid-cols-2 gap-1.5 items-stretch',
    iconClass: 'w-4 h-4',
    dotClass: 'w-1.5 h-1.5',
    cols: 2,
  },
  {
    textClass: 'text-[11px] sm:text-[12px] leading-tight',
    padClass: 'px-2.5 py-1',
    itemGapClass: 'gap-1.5',
    listLayoutClass: 'grid grid-cols-2 gap-1.5 items-stretch',
    iconClass: 'w-3.5 h-3.5',
    dotClass: 'w-1.5 h-1.5',
    cols: 2,
  },
  {
    textClass: 'text-[11px] leading-tight',
    padClass: 'px-2.5 py-0.5',
    itemGapClass: 'gap-1.5',
    listLayoutClass: 'flex flex-col gap-1',
    iconClass: 'w-3.5 h-3.5',
    dotClass: 'w-1.5 h-1.5',
    cols: 1,
  },
  {
    textClass: 'text-[10px] sm:text-[11px] leading-tight',
    padClass: 'px-2 py-0.5',
    itemGapClass: 'gap-1',
    listLayoutClass: 'grid grid-cols-2 gap-1 items-stretch',
    iconClass: 'w-3 h-3',
    dotClass: 'w-1 h-1',
    cols: 2,
  },
  {
    textClass: 'text-[10px] leading-tight',
    padClass: 'px-2 py-0.5',
    itemGapClass: 'gap-1',
    listLayoutClass: 'flex flex-col gap-0.5',
    iconClass: 'w-3 h-3',
    dotClass: 'w-1 h-1',
    cols: 1,
  },
  {
    textClass: 'text-[10px] sm:text-[11px] leading-tight',
    padClass: 'px-2 py-0.5',
    itemGapClass: 'gap-1',
    listLayoutClass: 'grid grid-cols-3 gap-1 items-stretch',
    iconClass: 'w-3 h-3',
    dotClass: 'w-1 h-1',
    cols: 3,
  },
  {
    textClass: 'text-[9px] sm:text-[10px] leading-tight',
    padClass: 'px-1.5 py-0.5',
    itemGapClass: 'gap-1',
    listLayoutClass: 'grid grid-cols-3 gap-1 items-stretch',
    iconClass: 'w-2.5 h-2.5',
    dotClass: 'w-1 h-1',
    cols: 3,
  },
  {
    textClass: 'text-[9px] leading-tight',
    padClass: 'px-1.5 py-0.5',
    itemGapClass: 'gap-1',
    listLayoutClass: 'grid grid-cols-2 gap-1 items-stretch',
    iconClass: 'w-2.5 h-2.5',
    dotClass: 'w-1 h-1',
    cols: 2,
  },
  {
    textClass: 'text-[9px] leading-tight',
    padClass: 'px-1.5 py-0.5',
    itemGapClass: 'gap-1',
    listLayoutClass: 'flex flex-col gap-0.5',
    iconClass: 'w-2.5 h-2.5',
    dotClass: 'w-1 h-1',
    cols: 1,
  },
  {
    textClass: 'text-[8px] leading-none',
    padClass: 'px-1.5 py-0.5',
    itemGapClass: 'gap-1',
    listLayoutClass: 'grid grid-cols-3 gap-0.5 items-stretch',
    iconClass: 'w-2.5 h-2.5',
    dotClass: 'w-1 h-1',
    cols: 3,
  },
  {
    textClass: 'text-[8px] leading-none',
    padClass: 'px-1.5 py-0.5',
    itemGapClass: 'gap-1',
    listLayoutClass: 'flex flex-col gap-0.5',
    iconClass: 'w-2.5 h-2.5',
    dotClass: 'w-1 h-1',
    cols: 1,
  },
];

interface ProjectorOverlayProps {
  isOpen: boolean;
  projectorMode: ProjectorMode;
  onChangeProjectorMode: (mode: ProjectorMode) => void;
  onClose: () => void;
  onOpenRemote: () => void;
  sections: ClassSection[];
  activeSection: ClassSection | null;
  onSwitchSection: (sectionId: string) => void;
  students: StudentRecord[];
  config: ClassroomConfig;
  nowMs: number;
  spotlightId: string | null;
  spotlightWinner: SpotlightWinnerInfo | null;
  isSpinning: boolean;
  onSpotlightSpin: () => void;
  onClearSpotlight: () => void;
  showTimerBanner: boolean;
  timerTotalSec: number;
  timerRemainingSec: number;
  isTimerRunning: boolean;
  onStartTimer: (seconds: number) => void;
  onToggleTimer: () => void;
  onAddTimerMinute: () => void;
  onResetTimer: () => void;
  onCloseTimer: () => void;
  onUpdatePassLight: (status: PassLightStatus) => void;
  onGenerateGroups: () => void;
  onUpdateGroups: (groups: GroupItem[]) => void;
  onUpdateSettings: (patch: Partial<ClassroomConfig>) => void;
  onUsePass: (student: StudentRecord) => void;
  onMarkReturned: (student: StudentRecord) => void;
  onToggleQueue: (student: StudentRecord) => void;
  soundButtons: SoundButton[];
  onPlaySound: (btn: SoundButton) => void;
  onStopAllSounds: () => void;
  playingSoundId: string | null;
  checklistItems: ChecklistItem[];
  onToggleChecklistItem: (item: ChecklistItem) => void;
  onAddChecklistItems: (texts: string[]) => void;
  onUncheckAllChecklist: () => void;
  onSaveICanStatement: (nextStatement: string) => Promise<void> | void;
  onSaveAssignmentDocUrl: (nextUrl: string) => Promise<void> | void;
  onLoadSectionChecklist: (sectionId: string) => Promise<ChecklistItem[]>;
  onCopyChecklistBetweenSections: (
    sourceSectionId: string,
    targetSectionIds: string[],
    items: ChecklistItem[],
    options: { replaceExisting: boolean; resetCompleted: boolean; copyICan?: boolean },
  ) => Promise<void>;
}

export const ProjectorOverlay: React.FC<ProjectorOverlayProps> = ({
  isOpen,
  projectorMode,
  onChangeProjectorMode,
  onClose,
  onOpenRemote,
  sections,
  activeSection,
  onSwitchSection,
  students,
  config,
  nowMs,
  spotlightId,
  spotlightWinner,
  isSpinning,
  onSpotlightSpin,
  onClearSpotlight,
  showTimerBanner,
  timerTotalSec,
  timerRemainingSec,
  isTimerRunning,
  onStartTimer,
  onToggleTimer,
  onAddTimerMinute,
  onResetTimer,
  onCloseTimer,
  onUpdatePassLight,
  onGenerateGroups,
  onUpdateGroups,
  onUpdateSettings,
  onUsePass,
  onMarkReturned,
  onToggleQueue,
  soundButtons,
  onPlaySound,
  onStopAllSounds,
  playingSoundId,
  checklistItems,
  onToggleChecklistItem,
  onAddChecklistItems,
  onUncheckAllChecklist,
  onSaveICanStatement,
  onSaveAssignmentDocUrl,
  onLoadSectionChecklist,
  onCopyChecklistBetweenSections,
}) => {
  const [showRestroomModal, setShowRestroomModal] = useState(false);
  const [restroomSearch, setRestroomSearch] = useState('');
  const [quickChecklistInput, setQuickChecklistInput] = useState('');
  const [editingProjectorICan, setEditingProjectorICan] = useState(false);
  const [projectorICanDraft, setProjectorICanDraft] = useState('');
  const [isSavingProjectorICan, setIsSavingProjectorICan] = useState(false);
  const [showAssignmentDocModal, setShowAssignmentDocModal] = useState(false);

  const [showCopyChecklistModal, setShowCopyChecklistModal] = useState(false);

  const [showGroupingModal, setShowGroupingModal] = useState(false);
  const [showTimerModal, setShowTimerModal] = useState(false);
  const [customMin, setCustomMin] = useState(5);
  const [customSec, setCustomSec] = useState(0);

  const [dragInfo, setDragInfo] = useState<{ groupIdx: number; studentIdx: number } | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [iframeResetEpoch, setIframeResetEpoch] = useState(0);

  useEffect(() => {
    return subscribeStopAllSounds(() => {
      setIframeResetEpoch((n) => n + 1);
    });
  }, []);

  useEffect(() => {
    setEditingProjectorICan(false);
    setProjectorICanDraft((activeSection?.iCanStatement || '').trim());
  }, [activeSection?.id]);

  const [groupFontMode, setGroupFontMode] = useState<GroupFontMode>(() => {
    try {
      const saved = localStorage.getItem('chuh_projector_group_font_mode');
      return saved === 'standard' || saved === 'compact' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [listBoxSize, setListBoxSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const sampleListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      document.body.dataset.projectorActive = 'true';
    } else {
      delete document.body.dataset.projectorActive;
    }
    return () => {
      delete document.body.dataset.projectorActive;
    };
  }, [isOpen]);

  useEffect(() => {
    try {
      localStorage.setItem('chuh_projector_group_font_mode', groupFontMode);
    } catch {
      // Ignore storage errors
    }
  }, [groupFontMode]);

  const groups = activeSection?.generatedGroups ?? [];

  const studentById = useMemo(() => {
    const map = new Map<string, StudentRecord>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  const maxStudentsInGroup = useMemo(() => {
    if (groups.length === 0) return 0;
    return groups.reduce((max, g) => {
      const len = g.studentIds.filter((sid) => studentById.has(sid)).length;
      return Math.max(max, len);
    }, 0);
  }, [groups, studentById]);

  const outStudents = useMemo(
    () => students.filter((s) => s.isCurrentlyOut),
    [students],
  );
  const outStudentsCount = outStudents.length;

  useLayoutEffect(() => {
    if (!isOpen || projectorMode !== 'groups' || groups.length === 0) return;
    const el = sampleListRef.current;
    if (!el) return;

    const measure = () => {
      const nextW = Math.floor(el.clientWidth);
      const nextH = Math.floor(el.clientHeight);
      setListBoxSize((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH },
      );
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    isOpen,
    projectorMode,
    activeSection?.id,
    groups.length,
    groupFontMode,
    showTimerBanner,
    isSpinning,
    spotlightWinner,
    outStudentsCount,
  ]);

  const autoFitLayout = useMemo(
    () => computeAutoFitLayout(listBoxSize.width, listBoxSize.height, maxStudentsInGroup),
    [listBoxSize.width, listBoxSize.height, maxStudentsInGroup],
  );

  const checklistScrollRef = useRef<HTMLDivElement | null>(null);
  const [checklistBoxSize, setChecklistBoxSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [checklistFitState, setChecklistFitState] = useState<{ key: string; tierIdx: number }>({
    key: '',
    tierIdx: 0,
  });

  const checklistSignature = useMemo(
    () => checklistItems.map((item) => `${item.id}:${item.text}`).join('|'),
    [checklistItems],
  );

  const savedICan = (activeSection?.iCanStatement || '').trim();
  const savedDocUrl = (activeSection?.assignmentDocUrl || '').trim();
  const parsedDoc = useMemo(
    () => (savedDocUrl ? parseGoogleDocLink(savedDocUrl) : null),
    [savedDocUrl],
  );

  useLayoutEffect(() => {
    if (!isOpen || projectorMode !== 'checklist' || checklistItems.length === 0) return;
    const el = checklistScrollRef.current;
    if (!el) return;

    const measure = () => {
      const nextW = Math.floor(el.clientWidth);
      const nextH = Math.floor(el.clientHeight);
      setChecklistBoxSize((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH },
      );
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    isOpen,
    projectorMode,
    activeSection?.id,
    savedICan,
    savedDocUrl,
    editingProjectorICan,
    checklistItems.length,
    showTimerBanner,
    isSpinning,
    spotlightWinner,
  ]);

  const canUseTwoColChecklist = checklistBoxSize.width >= 500 && checklistItems.length >= 6;
  const canUseThreeColChecklist = checklistBoxSize.width >= 660 && checklistItems.length >= 12;
  const activeChecklistTiers = useMemo(
    () =>
      CHECKLIST_FIT_TIERS.filter((tier) => {
        if (tier.cols === 2) return canUseTwoColChecklist;
        if (tier.cols === 3) return canUseThreeColChecklist;
        return true;
      }),
    [canUseTwoColChecklist, canUseThreeColChecklist],
  );

  const checklistFitKey = `${activeSection?.id || ''}|${checklistSignature}|${savedICan}|${savedDocUrl}|${editingProjectorICan ? 1 : 0}|${checklistBoxSize.width}x${checklistBoxSize.height}|${activeChecklistTiers.length}|${showTimerBanner ? 1 : 0}|${isSpinning ? 1 : 0}|${spotlightWinner?.id || ''}`;

  const effectiveChecklistTierIdx =
    checklistFitState.key === checklistFitKey
      ? Math.min(checklistFitState.tierIdx, activeChecklistTiers.length - 1)
      : 0;

  useLayoutEffect(() => {
    if (!isOpen || projectorMode !== 'checklist' || checklistItems.length === 0) return;
    const el = checklistScrollRef.current;
    if (!el || el.clientHeight <= 0) return;

    const overflows = el.scrollHeight > el.clientHeight + 1;
    const maxIdx = activeChecklistTiers.length - 1;

    if (checklistFitState.key !== checklistFitKey) {
      const nextIdx = overflows && maxIdx > 0 ? 1 : 0;
      setChecklistFitState({ key: checklistFitKey, tierIdx: nextIdx });
      return;
    }

    if (overflows && effectiveChecklistTierIdx < maxIdx) {
      setChecklistFitState({
        key: checklistFitKey,
        tierIdx: effectiveChecklistTierIdx + 1,
      });
    }
  }, [
    isOpen,
    projectorMode,
    checklistItems.length,
    checklistFitKey,
    checklistFitState.key,
    effectiveChecklistTierIdx,
    activeChecklistTiers.length,
  ]);

  const checklistTier =
    activeChecklistTiers[effectiveChecklistTierIdx] ??
    activeChecklistTiers[activeChecklistTiers.length - 1] ??
    CHECKLIST_FIT_TIERS[0];
  const iCanLines = useMemo(
    () =>
      savedICan
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    [savedICan],
  );
  const iCanBannerPadClass =
    iCanLines.length >= 4 || savedICan.length > 260
      ? 'px-4 py-2'
      : iCanLines.length >= 2 || savedICan.length > 140 || checklistItems.length >= 10
        ? 'px-4 sm:px-5 py-2'
        : 'px-4 sm:px-5 py-2 sm:py-2.5';
  const iCanSingleTextClass =
    savedICan.length > 260
      ? 'text-base sm:text-lg xl:text-xl'
      : savedICan.length > 140 || checklistItems.length >= 10
        ? 'text-lg sm:text-xl xl:text-2xl'
        : 'text-xl sm:text-2xl xl:text-[28px]';
  const iCanMultiTextClass =
    iCanLines.length >= 4 || savedICan.length > 260
      ? 'text-sm sm:text-base xl:text-lg'
      : iCanLines.length >= 3 || savedICan.length > 160 || checklistItems.length >= 10
        ? 'text-base sm:text-lg xl:text-xl'
        : 'text-lg sm:text-xl xl:text-2xl';

  const handleSaveProjectorICan = async (nextValue = projectorICanDraft) => {
    if (isSavingProjectorICan) return;
    const cleaned = nextValue.trim().slice(0, 600);
    setIsSavingProjectorICan(true);
    try {
      await onSaveICanStatement(cleaned);
      setEditingProjectorICan(false);
    } finally {
      setIsSavingProjectorICan(false);
    }
  };

  if (!isOpen) return null;

  const someoneIsOut = outStudents.length > 0;
  const queuedStudents = students
    .filter((s) => s.queuedAtMs !== null && !s.isCurrentlyOut && !s.noPass)
    .sort((a, b) => (a.queuedAtMs ?? 0) - (b.queuedAtMs ?? 0));
  const queuePositionById = new Map<string, number>();
  queuedStudents.forEach((s, idx) => queuePositionById.set(s.id, idx + 1));

  const handleStartTimerAndCloseModal = (seconds: number) => {
    onStartTimer(seconds);
    if (seconds > 0) setShowTimerModal(false);
  };

  const handleDropStudent = (targetGroupIdx: number) => {
    setDragOverIdx(null);
    if (!dragInfo || dragInfo.groupIdx === targetGroupIdx) {
      setDragInfo(null);
      return;
    }
    const nextGroups = groups.map((g) => ({
      ...g,
      studentIds: [...g.studentIds],
    }));
    const src = nextGroups[dragInfo.groupIdx];
    const dst = nextGroups[targetGroupIdx];
    if (src && dst) {
      const [movedId] = src.studentIds.splice(dragInfo.studentIdx, 1);
      if (movedId) {
        dst.studentIds.push(movedId);
        onUpdateGroups(nextGroups);
      }
    }
    setDragInfo(null);
  };

  const handleRemoveStudent = (groupIdx: number, studentIdx: number) => {
    const nextGroups = groups.map((g) => ({
      ...g,
      studentIds: [...g.studentIds],
    }));
    if (nextGroups[groupIdx]) {
      nextGroups[groupIdx].studentIds.splice(studentIdx, 1);
      onUpdateGroups(nextGroups);
    }
  };

  const count = groups.length;
  let gridColsClass = 'grid-cols-2 grid-rows-1';
  if (count === 1) gridColsClass = 'grid-cols-1 grid-rows-1';
  else if (count === 2) gridColsClass = 'grid-cols-2 grid-rows-1';
  else if (count === 3) gridColsClass = 'grid-cols-3 grid-rows-1';
  else if (count === 4) gridColsClass = 'grid-cols-2 grid-rows-2 sm:grid-cols-4 sm:grid-rows-1';
  else if (count <= 6) gridColsClass = 'grid-cols-2 grid-rows-3 sm:grid-cols-3 sm:grid-rows-2';
  else if (count <= 8) gridColsClass = 'grid-cols-2 grid-rows-4 sm:grid-cols-4 sm:grid-rows-2';
  else gridColsClass = 'grid-cols-3 auto-rows-fr lg:grid-cols-6';

  const timerM = Math.floor(timerRemainingSec / 60);
  const timerS = timerRemainingSec % 60;
  const timerFormatted = `${String(timerM).padStart(2, '0')}:${String(timerS).padStart(2, '0')}`;
  const timerPct =
    timerTotalSec > 0
      ? Math.max(0, Math.min(100, (timerRemainingSec / timerTotalSec) * 100))
      : 0;

  const filteredRestroomStudents = students.filter(
    (s) => !restroomSearch.trim() || s.name.toLowerCase().includes(restroomSearch.trim().toLowerCase()),
  );

  return (
    <div className="fixed inset-0 bg-black text-white z-50 overflow-hidden flex flex-col p-3 sm:p-5 select-none h-screen w-screen">
      {/* Header Row */}
      <div className="flex flex-col gap-2 border-b border-yellow-400/35 pb-2.5 mb-2 shrink-0 w-full">
        {/* Top Bar: Identity, Section, Mode Tabs, Exit */}
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 w-full">
          <div className="flex items-center gap-2.5 shrink-0">
            <img
              src="./assets/aistudio/images_8270e23a.jpg"
              alt="Heights Tigers logo"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover bg-white ring-2 ring-yellow-400 shadow-md shrink-0"
            />
            <span className="hidden md:flex flex-col leading-[1.15] text-xs sm:text-sm font-extrabold text-yellow-400 shrink-0 whitespace-nowrap">
              <span>Heights High</span>
              <span>Class Assistant</span>
            </span>
            <select
              value={activeSection?.id || ''}
              onChange={(e) => onSwitchSection(e.target.value)}
              className="bg-neutral-950 border border-yellow-400/50 text-yellow-300 font-black text-sm sm:text-base px-3 py-2 rounded-xl cursor-pointer focus:ring-2 focus:ring-yellow-400 focus:outline-none"
            >
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center bg-neutral-950 border border-neutral-800 rounded-xl p-1 flex-1 min-w-0 gap-1">
            <button
              type="button"
              onClick={() => onChangeProjectorMode('groups')}
              className={`flex-1 px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm xl:text-base font-black transition-all whitespace-nowrap text-center ${
                projectorMode === 'groups'
                  ? 'bg-yellow-400 text-black shadow-sm'
                  : 'text-neutral-200 hover:text-white hover:bg-neutral-900'
              }`}
            >
              🎨 Color Groups
            </button>
            <button
              type="button"
              onClick={() => onChangeProjectorMode('restroom')}
              className={`flex-1 px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm xl:text-base font-black transition-all whitespace-nowrap text-center ${
                projectorMode === 'restroom'
                  ? 'bg-yellow-400 text-black shadow-sm'
                  : 'text-neutral-200 hover:text-white hover:bg-neutral-900'
              }`}
            >
              🚦 Restroom Tracker
            </button>
            <button
              type="button"
              onClick={() => onChangeProjectorMode('checklist')}
              className={`flex-1 px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm xl:text-base font-black transition-all whitespace-nowrap text-center ${
                projectorMode === 'checklist'
                  ? 'bg-yellow-400 text-black shadow-sm'
                  : 'text-neutral-200 hover:text-white hover:bg-neutral-900'
              }`}
            >
              ✅ Checklist
            </button>
            <button
              type="button"
              onClick={() => onChangeProjectorMode('soundboard')}
              className={`flex-1 px-2 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm xl:text-base font-black transition-all whitespace-nowrap text-center ${
                projectorMode === 'soundboard'
                  ? 'bg-yellow-400 text-black shadow-sm'
                  : 'text-neutral-200 hover:text-white hover:bg-neutral-900'
              }`}
            >
              🔊 Soundboard
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Exit Presentation Mode"
            className="p-2 sm:px-3 sm:py-2 text-neutral-300 hover:text-white bg-neutral-900 hover:bg-neutral-800 rounded-xl border border-neutral-700 transition-colors shrink-0 flex items-center justify-center"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </div>

        {/* Second Bar: Full-Width Quick Action Controls */}
        <div className="flex flex-wrap items-stretch gap-2 w-full">
          <button
            type="button"
            onClick={onSpotlightSpin}
            disabled={isSpinning}
            className="flex-1 min-w-[140px] px-3 py-2 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-extrabold text-sm sm:text-base rounded-xl shadow-lg flex items-center justify-center gap-1.5 active:scale-95 transition-all whitespace-nowrap"
          >
            <span>🐅 Spotlight Student</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRestroomModal(true)}
            className="flex-1 min-w-[140px] px-3 py-2 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-sm sm:text-base rounded-xl border border-yellow-400/40 flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
          >
            <span>🚻 Restroom Pass</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGroupingModal(true)}
            className="flex-1 min-w-[140px] px-3 py-2 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-extrabold text-sm sm:text-base rounded-xl shadow-lg flex items-center justify-center gap-1.5 active:scale-95 transition-all whitespace-nowrap"
          >
            <span>🎨 Group Students</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTimerModal(true)}
            className="flex-1 min-w-[100px] px-3 py-2 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-extrabold text-sm sm:text-base rounded-xl shadow-lg flex items-center justify-center gap-1.5 active:scale-95 transition-all whitespace-nowrap"
          >
            <span>⏱️ Timer</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClearSpotlight();
              onGenerateGroups();
            }}
            className="flex-1 min-w-[115px] px-3 py-2 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-sm sm:text-base rounded-xl border border-yellow-400/40 flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4 text-yellow-400 shrink-0" />
            <span>Reshuffle</span>
          </button>

          {projectorMode === 'groups' && (
            <div
              role="group"
              aria-label="Group Name Font Size"
              className="flex items-center bg-neutral-950 border border-neutral-800 rounded-xl p-1 shrink-0"
            >
              {(
                [
                  { id: 'auto', label: 'Auto Fit', title: 'Automatically size names to fit every box without scrolling' },
                  { id: 'standard', label: 'Standard', title: 'Standard large whiteboard font size' },
                  { id: 'compact', label: 'Compact', title: 'Smaller compact font size' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.title}
                  onClick={() => setGroupFontMode(opt.id)}
                  className={`px-3 py-1 rounded-lg text-sm font-black transition-all whitespace-nowrap ${
                    groupFontMode === opt.id
                      ? 'bg-yellow-400 text-black shadow-sm'
                      : 'text-neutral-200 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenRemote}
            title="Open Pop-Out Remote for Primary Screen"
            className="flex-1 min-w-[145px] px-3 py-2 bg-neutral-900 hover:bg-neutral-800 text-emerald-300 font-extrabold text-sm sm:text-base rounded-xl border border-emerald-500/40 flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span>Pop-Out Remote</span>
          </button>
        </div>
      </div>

      {projectorMode === 'groups' && (
        <LiveRestroomBanner
          outStudents={outStudents}
          nowMs={nowMs}
          onMarkReturned={onMarkReturned}
          compact
        />
      )}

      {(isSpinning || spotlightWinner) && (
        <div className="mb-2 bg-neutral-950 border-2 border-yellow-400/80 rounded-2xl py-2 px-4 text-center shadow-lg shrink-0">
          {isSpinning ? (
            <span className="animate-pulse text-yellow-300 font-black text-xs sm:text-sm">
              🐅 Spinning Tiger Spotlight...
            </span>
          ) : (
            spotlightWinner && (
              <div className="flex flex-wrap items-center justify-center gap-2 text-yellow-300 font-black text-sm sm:text-base animate-popIn">
                <span>🏆 Tiger Spotlight Winner:</span>
                <span className="bg-yellow-400 text-black px-3 py-1 rounded-xl font-black text-base shadow-lg shadow-yellow-400/30">
                  {spotlightWinner.name}
                </span>
                <span className="text-xs sm:text-sm text-neutral-300">
                  in <strong className="text-yellow-400">{spotlightWinner.groupName}</strong>
                </span>
              </div>
            )
          )}
        </div>
      )}

      {showTimerBanner && (
        <div className="mb-2 bg-neutral-950 border-2 border-yellow-400 rounded-2xl p-2.5 sm:p-3 shadow-xl flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-400 text-black flex items-center justify-center font-black text-xl shadow-md">
              ⏱️
            </div>
            <div>
              <span className="text-[10px] font-black tracking-wider text-yellow-400/85 block">
                Classroom Timer
              </span>
              <span
                className={`font-mono font-black text-3xl sm:text-4xl leading-none tracking-wider ${
                  timerRemainingSec === 0 ? 'animate-pulse text-rose-400' : 'text-yellow-300'
                }`}
              >
                {timerFormatted}
              </span>
            </div>
          </div>

          <div className="flex-1 max-w-xs sm:max-w-md hidden md:block">
            <div className="w-full bg-black rounded-full h-3 border border-neutral-800 overflow-hidden">
              <div
                className="bg-gradient-to-r from-yellow-300 to-yellow-400 h-full transition-all duration-1000"
                style={{ width: `${timerPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTimer}
              className={`px-3 py-1.5 font-extrabold text-xs rounded-xl transition-all ${
                isTimerRunning
                  ? 'bg-yellow-400 hover:bg-yellow-300 text-black'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-black'
              }`}
            >
              {isTimerRunning ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={onAddTimerMinute}
              className="px-2.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-bold text-xs rounded-xl border border-yellow-400/35 transition-all"
            >
              +1 Min
            </button>
            <button
              type="button"
              onClick={onResetTimer}
              className="px-2.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-bold text-xs rounded-xl border border-neutral-700 transition-all"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={onCloseTimer}
              className="p-1.5 text-neutral-400 hover:text-white transition-colors"
              title="Close Timer Banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Projector Stage */}
      {projectorMode === 'restroom' ? (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch overflow-y-auto lg:overflow-hidden">
          {/* Left: Giant Physical Restroom Pass Light */}
          <div className="lg:col-span-5 h-full min-h-0">
            <PassTrafficLightProjectorCard
              status={config.passLightStatus}
              onChange={onUpdatePassLight}
            />
          </div>

          {/* Right: Currently Out + Next Up Restroom Line */}
          <div className="lg:col-span-7 min-h-0 flex flex-col gap-4 sm:gap-5">
            {/* Currently Out */}
            <section
              className={`rounded-3xl border-2 p-5 sm:p-6 shadow-2xl shrink-0 ${
                outStudents.length > 0
                  ? 'bg-neutral-950 border-yellow-400'
                  : 'bg-neutral-950 border-neutral-800'
              }`}
            >
              <div className="flex items-center justify-between gap-3 border-b border-neutral-800 pb-3 mb-4">
                <div className="flex items-center gap-3">
                  <span className="text-2xl sm:text-3xl" aria-hidden="true">
                    🚻
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black text-yellow-300">
                    Currently Out to Restroom
                  </h2>
                </div>
                <span className="px-3.5 py-1 rounded-xl bg-black border border-neutral-800 font-mono tabular-nums font-black text-base sm:text-lg text-neutral-200">
                  {outStudents.length} Out
                </span>
              </div>

              {outStudents.length === 0 ? (
                <div className="bg-black border border-emerald-500/35 rounded-2xl px-5 py-6 text-center">
                  <p className="text-2xl sm:text-3xl font-black text-emerald-300">
                    No one is currently out
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[240px] overflow-y-auto pr-1">
                  {outStudents.map((s) => {
                    const elapsedMs = s.outAtMs ? Math.max(0, nowMs - s.outAtMs) : 0;
                    const isOverFiveMin = elapsedMs >= 5 * 60 * 1000;
                    return (
                      <div
                        key={s.id}
                        className={`bg-black border-2 rounded-2xl px-5 py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 ${
                          isOverFiveMin ? 'border-rose-500' : 'border-yellow-400/70'
                        }`}
                      >
                        <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-white truncate">
                          {s.name}
                        </span>
                        <div className="flex items-center gap-3 shrink-0 ml-auto">
                          <span
                            className={`px-4 py-1.5 rounded-2xl font-mono tabular-nums font-black text-3xl sm:text-4xl ${
                              isOverFiveMin
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-yellow-400/15 text-yellow-300'
                            }`}
                          >
                            {formatElapsedDuration(elapsedMs)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onMarkReturned(s)}
                            className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-base sm:text-lg rounded-2xl shadow-lg transition-all whitespace-nowrap"
                          >
                            Returned
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Next Up Restroom Line */}
            <section className="flex-1 min-h-0 bg-neutral-950 border-2 border-yellow-400/40 rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between gap-3 border-b border-neutral-800 pb-3 mb-4 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-yellow-400 text-black flex items-center justify-center shrink-0">
                    <ListOrdered className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-yellow-300">
                    Next Up Restroom Line
                  </h2>
                </div>
                <span className="px-3.5 py-1 rounded-xl bg-black border border-neutral-800 font-mono tabular-nums font-black text-base sm:text-lg text-neutral-200">
                  {queuedStudents.length} Waiting
                </span>
              </div>

              {queuedStudents.length === 0 ? (
                <div className="flex-1 bg-black border border-neutral-800 rounded-2xl px-6 py-8 flex items-center justify-center text-center">
                  <p className="text-xl sm:text-2xl font-bold text-neutral-400">
                    No students currently waiting in line
                  </p>
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
                  {queuedStudents.map((s, idx) => {
                    const isNext = idx === 0;
                    const waitMs = s.queuedAtMs ? Math.max(0, nowMs - s.queuedAtMs) : 0;
                    const qStats = getQuarterPassStats(s, config.activeQuarter);
                    return (
                      <div
                        key={s.id}
                        className={`bg-black border-2 rounded-2xl px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                          isNext
                            ? 'border-yellow-400 shadow-lg shadow-yellow-400/15'
                            : 'border-neutral-800'
                        }`}
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <span
                            className={`px-3.5 py-1.5 rounded-xl font-mono tabular-nums font-black text-lg sm:text-xl shrink-0 ${
                              isNext
                                ? 'bg-yellow-400 text-black'
                                : 'bg-neutral-900 text-neutral-300 border border-neutral-700'
                            }`}
                          >
                            {isNext ? '#1 NEXT' : `#${idx + 1}`}
                          </span>
                          <span
                            className={`font-black truncate ${
                              isNext
                                ? 'text-2xl sm:text-4xl text-white'
                                : 'text-xl sm:text-3xl text-neutral-100'
                            }`}
                          >
                            {s.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 ml-auto">
                          <span className="font-mono tabular-nums text-sm sm:text-base font-bold text-neutral-400">
                            {formatElapsedDuration(waitMs)}
                          </span>
                          <button
                            type="button"
                            disabled={qStats.remaining === 0}
                            onClick={() => onUsePass(s)}
                            className={`px-4 py-2 font-black text-sm sm:text-base rounded-xl transition-all whitespace-nowrap ${
                              qStats.remaining === 0
                                ? 'bg-neutral-900 text-neutral-500 cursor-not-allowed'
                                : 'bg-yellow-400 hover:bg-yellow-300 text-black shadow-md'
                            }`}
                          >
                            {qStats.remaining === 0 ? '0 Left' : 'Send Out'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleQueue(s)}
                            title="Remove from line"
                            className="p-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 rounded-xl border border-neutral-800 transition-colors"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : projectorMode === 'checklist' ? (
        <div className="flex-1 min-h-0 flex flex-col gap-3">
          {(editingProjectorICan || iCanLines.length > 0) && (
            <div className={`bg-neutral-950 border border-yellow-400/35 rounded-2xl shrink-0 ${iCanBannerPadClass}`}>
              {editingProjectorICan ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-black uppercase tracking-wide text-yellow-300 flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-yellow-400 shrink-0" />
                      <span>&ldquo;I Can&rdquo; Statement(s)</span>
                    </span>
                    <span className="text-[11px] font-bold text-neutral-400">
                      Press Ctrl/Cmd + Enter to save
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={600}
                    autoFocus
                    value={projectorICanDraft}
                    onChange={(e) => setProjectorICanDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveProjectorICan();
                      } else if (e.key === 'Escape') {
                        setEditingProjectorICan(false);
                      }
                    }}
                    placeholder={
                      'Write today\'s "I Can" statement(s)...\nExample: I can write equations of lines and exponential equations.'
                    }
                    className="w-full bg-black border border-neutral-700 focus:border-yellow-400 rounded-xl px-3.5 py-2.5 text-sm sm:text-base font-bold text-white placeholder-neutral-500 focus:outline-none resize-y"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {savedICan && (
                      <button
                        type="button"
                        disabled={isSavingProjectorICan}
                        onClick={() => {
                          setProjectorICanDraft('');
                          void handleSaveProjectorICan('');
                        }}
                        className="mr-auto px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-rose-300 font-bold text-xs sm:text-sm rounded-xl border border-rose-500/35 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingProjectorICan(false)}
                      className="px-3.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-bold text-xs sm:text-sm rounded-xl border border-neutral-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSavingProjectorICan}
                      onClick={() => void handleSaveProjectorICan()}
                      className="px-4 py-1.5 bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-black text-xs sm:text-sm rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingProjectorICan ? 'Saving...' : 'Save'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 text-left max-h-[24vh] overflow-y-auto pr-1">
                    {iCanLines.length === 1 ? (
                      <div className="flex flex-wrap items-center justify-start gap-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-yellow-400/15 border border-yellow-400/40 text-xs sm:text-sm font-black uppercase tracking-wider text-yellow-300 shrink-0">
                          <Target className="w-4 h-4 text-yellow-400 shrink-0" />
                          <span>I Can</span>
                        </span>
                        <span className={`font-black text-white leading-snug break-words [overflow-wrap:anywhere] ${iCanSingleTextClass}`}>
                          {iCanLines[0]}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-start gap-1">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-yellow-400/15 border border-yellow-400/40 text-xs sm:text-sm font-black uppercase tracking-wider text-yellow-300">
                          <Target className="w-4 h-4 text-yellow-400 shrink-0" />
                          <span>I Can</span>
                        </span>
                        <ul className="space-y-0.5 text-left">
                          {iCanLines.map((line, idx) => (
                            <li
                              key={`${idx}_${line}`}
                              className={`flex items-start gap-2 font-black text-white leading-snug ${iCanMultiTextClass}`}
                            >
                              <span className="text-yellow-400 shrink-0" aria-hidden="true">
                                •
                              </span>
                              <span className="break-words [overflow-wrap:anywhere]">{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProjectorICanDraft(savedICan);
                      setEditingProjectorICan(true);
                    }}
                    title='Edit "I Can" statement'
                    className="px-2.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-yellow-300 font-bold text-xs rounded-xl border border-neutral-800 flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_395px] 2xl:grid-cols-[minmax(0,1fr)_410px] gap-4 items-stretch overflow-y-auto lg:overflow-hidden">
            {/* Left: Class Checklist */}
            <div className="min-w-0 min-h-0 flex flex-col gap-3 sm:gap-3.5">
              <div className="bg-neutral-950 border border-neutral-800 rounded-2xl px-4 sm:px-5 py-3.5 shrink-0">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
                  <div className="hidden sm:block" aria-hidden="true" />
                  <div className="flex items-center justify-center gap-3 min-w-0 text-center">
                    <span className="text-2xl sm:text-3xl shrink-0" aria-hidden="true">
                      ✅
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-xl sm:text-2xl xl:text-3xl font-black text-yellow-300 truncate leading-tight">
                        Class Checklist — {activeSection?.name || 'Class'}
                      </h2>
                      {iCanLines.length === 0 && !editingProjectorICan && (
                        <p className="text-xs sm:text-sm text-neutral-300 font-medium mt-0.5">
                          Tap any task to check it off as we finish it together
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
                    {iCanLines.length === 0 && !editingProjectorICan && (
                      <button
                        type="button"
                        onClick={() => {
                          setProjectorICanDraft('');
                          setEditingProjectorICan(true);
                        }}
                        title='Add "I Can" statement for this period'
                        className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-xs sm:text-sm rounded-xl border border-yellow-400/35 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Target className="w-3.5 h-3.5 text-yellow-400" />
                        <span>+ I Can</span>
                      </button>
                    )}
                    <span className="px-3.5 py-1.5 rounded-xl bg-black border border-neutral-800 font-mono tabular-nums font-black text-sm sm:text-base text-yellow-300 whitespace-nowrap">
                      {checklistItems.filter((item) => item.completed).length}/{checklistItems.length}{' '}
                      Done
                    </span>
                    {checklistItems.some((item) => item.completed) && (
                      <button
                        type="button"
                        onClick={onUncheckAllChecklist}
                        className="px-3.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 font-extrabold text-xs sm:text-sm rounded-xl border border-neutral-700 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-4 h-4 text-yellow-400" />
                        <span>Uncheck All</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseAndCleanChecklistInput(quickChecklistInput);
                if (parsed.length === 0) return;
                onAddChecklistItems(parsed);
                setQuickChecklistInput('');
              }}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0"
            >
              <input
                type="text"
                value={quickChecklistInput}
                onChange={(e) => setQuickChecklistInput(e.target.value)}
                placeholder="Quick add or paste bullet items for this class..."
                className="flex-1 min-w-0 bg-neutral-950 border border-neutral-800 focus:border-yellow-400 rounded-2xl px-4 py-2.5 sm:py-3 text-base sm:text-lg font-bold text-white placeholder-neutral-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={parseAndCleanChecklistInput(quickChecklistInput).length === 0}
                className="px-5 py-2.5 sm:py-3 bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 text-black font-black text-sm sm:text-base rounded-2xl flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.75]" />
                <span>Add</span>
              </button>
              {sections.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowCopyChecklistModal(true)}
                  title="Copy checklist between class periods"
                  className="px-4 py-2.5 sm:py-3 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-black text-sm sm:text-base rounded-2xl border border-yellow-400/40 flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>Copy Checklist</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAssignmentDocModal(true)}
                title={
                  parsedDoc
                    ? 'Edit or remove attached Google Doc preview'
                    : 'Attach a Google Doc assignment preview beside the checklist'
                }
                className={`px-3.5 py-2.5 sm:py-3 font-black text-sm sm:text-base rounded-2xl border flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                  parsedDoc
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/45'
                    : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-yellow-300 border-neutral-700 hover:border-yellow-400/40'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>{parsedDoc ? 'Doc' : '+ Doc'}</span>
              </button>
            </form>

            {parsedDoc ? (
              <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 md:grid-rows-[minmax(0,1fr)] gap-3 items-stretch">
                <div className="min-w-0 min-h-0 flex flex-col">
                  {checklistItems.length === 0 ? (
                    <div className="flex-1 min-h-0 bg-neutral-950 border border-neutral-800 rounded-3xl flex items-center justify-center p-6 text-center">
                      <div className="space-y-2">
                        <p className="text-xl sm:text-2xl font-black text-neutral-300">
                          No checklist items yet for {activeSection?.name || 'this period'}
                        </p>
                        <p className="text-sm sm:text-base text-neutral-500">
                          Add an item above or in the Checklist tab to display today&apos;s plan here.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div
                      ref={checklistScrollRef}
                      className={`flex-1 min-h-0 max-h-[52vh] lg:max-h-none overflow-x-hidden pr-1 ${
                        effectiveChecklistTierIdx >= activeChecklistTiers.length - 1
                          ? 'overflow-y-auto'
                          : 'overflow-y-hidden'
                      } ${checklistTier.listLayoutClass}`}
                    >
                      {checklistItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onToggleChecklistItem(item)}
                          className={`w-full text-left rounded-2xl border-2 transition-colors flex items-center cursor-pointer ${
                            checklistTier.cols > 1 ? 'h-full' : 'shrink-0'
                          } ${checklistTier.itemGapClass} ${checklistTier.padClass} ${
                            item.completed
                              ? 'bg-emerald-950/20 border-emerald-500/45'
                              : 'bg-neutral-950 hover:bg-neutral-900 border-yellow-400/50 hover:border-yellow-400'
                          }`}
                        >
                          <span
                            className={`shrink-0 ${
                              item.completed ? 'text-emerald-400' : 'text-yellow-400'
                            }`}
                          >
                            {item.completed ? (
                              <CheckSquare className={checklistTier.iconClass} />
                            ) : (
                              <Square className={checklistTier.iconClass} />
                            )}
                          </span>
                          <span
                            aria-hidden="true"
                            className={`rounded-full shrink-0 ${checklistTier.dotClass} ${
                              item.completed ? 'bg-emerald-400' : 'bg-yellow-400'
                            }`}
                          />
                          <span
                            className={`min-w-0 flex-1 font-black break-words [overflow-wrap:anywhere] ${checklistTier.textClass} ${
                              item.completed ? 'line-through text-neutral-500' : 'text-white'
                            }`}
                          >
                            {item.text}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <section className="min-w-0 min-h-[300px] md:min-h-0 bg-neutral-950 border-2 border-yellow-400/45 rounded-3xl overflow-hidden flex flex-col shadow-xl">
                  <div className="px-3.5 py-2 border-b border-neutral-800 bg-black/75 flex items-center justify-between gap-2 shrink-0">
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
                        title="Open document in new tab"
                        className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-yellow-300 font-bold text-xs rounded-lg border border-neutral-700 inline-flex items-center gap-1 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setShowAssignmentDocModal(true)}
                        title="Change attached Google Doc"
                        className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-yellow-300 font-bold text-xs rounded-lg border border-neutral-700 cursor-pointer transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void onSaveAssignmentDocUrl('')}
                        title="Remove document preview"
                        className="p-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 rounded-lg border border-neutral-700 cursor-pointer transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 min-h-0 bg-white relative">
                    <iframe
                      key={parsedDoc.previewUrl}
                      src={parsedDoc.previewUrl}
                      title={`${parsedDoc.docTypeLabel} assignment preview`}
                      className="w-full h-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </section>
              </div>
            ) : checklistItems.length === 0 ? (
              <div className="flex-1 bg-neutral-950 border border-neutral-800 rounded-3xl flex items-center justify-center p-8 text-center">
                <div className="space-y-2">
                  <p className="text-2xl sm:text-3xl font-black text-neutral-300">
                    No checklist items yet for {activeSection?.name || 'this period'}
                  </p>
                  <p className="text-base sm:text-lg text-neutral-500">
                    Add an item above or in the Checklist tab to display today&apos;s plan here.
                  </p>
                </div>
              </div>
            ) : (
              <div
                ref={checklistScrollRef}
                className={`flex-1 min-h-0 max-h-[52vh] lg:max-h-none overflow-x-hidden pr-1 ${
                  effectiveChecklistTierIdx >= activeChecklistTiers.length - 1
                    ? 'overflow-y-auto'
                    : 'overflow-y-hidden'
                } ${checklistTier.listLayoutClass}`}
              >
                {checklistItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleChecklistItem(item)}
                    className={`w-full text-left rounded-2xl border-2 transition-colors flex items-center cursor-pointer ${
                      checklistTier.cols > 1 ? 'h-full' : 'shrink-0'
                    } ${checklistTier.itemGapClass} ${checklistTier.padClass} ${
                      item.completed
                        ? 'bg-emerald-950/20 border-emerald-500/45'
                        : 'bg-neutral-950 hover:bg-neutral-900 border-yellow-400/50 hover:border-yellow-400'
                    }`}
                  >
                    <span
                      className={`shrink-0 ${
                        item.completed ? 'text-emerald-400' : 'text-yellow-400'
                      }`}
                    >
                      {item.completed ? (
                        <CheckSquare className={checklistTier.iconClass} />
                      ) : (
                        <Square className={checklistTier.iconClass} />
                      )}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`rounded-full shrink-0 ${checklistTier.dotClass} ${
                        item.completed ? 'bg-emerald-400' : 'bg-yellow-400'
                      }`}
                    />
                    <span
                      className={`min-w-0 flex-1 font-black break-words [overflow-wrap:anywhere] ${checklistTier.textClass} ${
                        item.completed ? 'line-through text-neutral-500' : 'text-white'
                      }`}
                    >
                      {item.text}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Currently Out + Restroom Line Underneath */}
          <div className="min-w-0 min-h-0 flex flex-col gap-3 sm:gap-4">
            {/* Currently Out */}
            <section
              className={`rounded-3xl border-2 p-4 sm:p-5 shadow-2xl shrink-0 ${
                outStudents.length > 0
                  ? 'bg-neutral-950 border-yellow-400'
                  : 'bg-neutral-950 border-neutral-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-neutral-800 pb-2.5 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl sm:text-2xl shrink-0" aria-hidden="true">
                    🚻
                  </span>
                  <h2 className="text-lg sm:text-xl xl:text-2xl font-black text-yellow-300 truncate">
                    Currently Out
                  </h2>
                </div>
                <span
                  title={PASS_LIGHT_META[config.passLightStatus].description}
                  className={`px-3.5 py-1 rounded-xl font-black text-sm sm:text-base inline-flex items-center gap-1.5 shrink-0 shadow-sm ${
                    config.passLightStatus === 'green'
                      ? 'bg-emerald-400 text-black'
                      : config.passLightStatus === 'yellow'
                        ? 'bg-yellow-400 text-black'
                        : 'bg-rose-500 text-white'
                  }`}
                >
                  {config.passLightStatus === 'green' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : config.passLightStatus === 'yellow' ? (
                    <Clock className="w-4 h-4 shrink-0" />
                  ) : (
                    <OctagonAlert className="w-4 h-4 shrink-0" />
                  )}
                  <span>{PASS_LIGHT_META[config.passLightStatus].label}</span>
                </span>
              </div>

              {outStudents.length === 0 ? (
                <div className="bg-black border border-emerald-500/35 rounded-2xl px-4 py-4 text-center">
                  <p className="text-lg sm:text-xl font-black text-emerald-300">
                    No one is currently out
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                  {outStudents.map((s) => {
                    const elapsedMs = s.outAtMs ? Math.max(0, nowMs - s.outAtMs) : 0;
                    const isOverFiveMin = elapsedMs >= 5 * 60 * 1000;
                    return (
                      <div
                        key={s.id}
                        className={`bg-black border-2 rounded-2xl px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 ${
                          isOverFiveMin ? 'border-rose-500' : 'border-yellow-400/70'
                        }`}
                      >
                        <span className="text-xl sm:text-2xl xl:text-3xl font-black text-white truncate min-w-0">
                          {s.name}
                        </span>
                        <div className="flex items-center gap-2 shrink-0 ml-auto">
                          <span
                            className={`px-3 py-1 rounded-xl font-mono tabular-nums font-black text-xl sm:text-2xl ${
                              isOverFiveMin
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-yellow-400/15 text-yellow-300'
                            }`}
                          >
                            {formatElapsedDuration(elapsedMs)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onMarkReturned(s)}
                            className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs sm:text-sm rounded-xl shadow-md transition-all whitespace-nowrap cursor-pointer"
                          >
                            Returned
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Restroom Line Underneath */}
            <section className="flex-1 min-h-0 bg-neutral-950 border-2 border-yellow-400/40 rounded-3xl p-4 sm:p-5 shadow-2xl flex flex-col">
              <div className="flex items-center justify-between gap-2 border-b border-neutral-800 pb-2.5 mb-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-yellow-400 text-black flex items-center justify-center shrink-0">
                    <ListOrdered className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <h2 className="text-lg sm:text-xl xl:text-2xl font-black text-yellow-300 truncate">
                    Restroom Line
                  </h2>
                </div>
                <span className="px-3 py-1 rounded-xl bg-black border border-neutral-800 font-mono tabular-nums font-black text-sm sm:text-base text-neutral-200 shrink-0">
                  {queuedStudents.length} Waiting
                </span>
              </div>

              {queuedStudents.length === 0 ? (
                <div className="flex-1 bg-black border border-neutral-800 rounded-2xl px-4 py-6 flex items-center justify-center text-center">
                  <p className="text-base sm:text-lg font-bold text-neutral-400">
                    No students waiting in line
                  </p>
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
                  {queuedStudents.map((s, idx) => {
                    const isNext = idx === 0;
                    const waitMs = s.queuedAtMs ? Math.max(0, nowMs - s.queuedAtMs) : 0;
                    const qStats = getQuarterPassStats(s, config.activeQuarter);
                    return (
                      <div
                        key={s.id}
                        className={`bg-black border-2 rounded-2xl px-3.5 py-2.5 sm:py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 ${
                          isNext
                            ? 'border-yellow-400 shadow-lg shadow-yellow-400/15'
                            : 'border-neutral-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`px-2.5 py-1 rounded-xl font-mono tabular-nums font-black text-xs sm:text-sm shrink-0 ${
                              isNext
                                ? 'bg-yellow-400 text-black'
                                : 'bg-neutral-900 text-neutral-300 border border-neutral-700'
                            }`}
                          >
                            {isNext ? '#1 NEXT' : `#${idx + 1}`}
                          </span>
                          <span
                            className={`font-black truncate ${
                              isNext
                                ? 'text-xl sm:text-2xl text-white'
                                : 'text-lg sm:text-xl text-neutral-100'
                            }`}
                          >
                            {s.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                          <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-neutral-400 mr-0.5">
                            {formatElapsedDuration(waitMs)}
                          </span>
                          <button
                            type="button"
                            disabled={qStats.remaining === 0}
                            onClick={() => onUsePass(s)}
                            className={`px-3 py-1.5 font-black text-xs sm:text-sm rounded-xl transition-all whitespace-nowrap ${
                              qStats.remaining === 0
                                ? 'bg-neutral-900 text-neutral-500 cursor-not-allowed'
                                : 'bg-yellow-400 hover:bg-yellow-300 text-black shadow-md cursor-pointer'
                            }`}
                          >
                            {qStats.remaining === 0 ? '0 Left' : 'Send Out'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleQueue(s)}
                            title="Remove from line"
                            className="p-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 rounded-xl border border-neutral-800 transition-colors cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
        </div>
      ) : projectorMode === 'soundboard' ? (
        <div className="flex-1 min-h-0 flex flex-col gap-3 sm:gap-4">
          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl px-5 py-4 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3 shrink-0">
            <div className="hidden md:block" aria-hidden="true" />
            <div className="flex items-center justify-center gap-3.5 min-w-0 text-center">
              <span className="text-3xl sm:text-4xl shrink-0" aria-hidden="true">
                🔊
              </span>
              <div className="min-w-0">
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-yellow-300 leading-tight">
                  Classroom Soundboard
                </h2>
                <p className="text-sm sm:text-base text-neutral-300 font-medium mt-0.5">
                  Tap any button to play right on the whiteboard
                </p>
              </div>
            </div>
            <div className="flex items-center justify-center md:justify-end">
              <button
                type="button"
                onClick={() => {
                  setIframeResetEpoch((n) => n + 1);
                  onStopAllSounds();
                }}
                className="px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-rose-300 font-extrabold text-sm sm:text-base rounded-xl border border-rose-500/40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>Stop All</span>
              </button>
            </div>
          </div>

          {soundButtons.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-neutral-400 font-extrabold text-xl">
              No sound buttons enabled. Restore or add sounds in the Soundboard tab!
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 pb-2">
                {soundButtons.map((btn) => {
                  const color = COLOR_DEFINITIONS[btn.colorKey] || COLOR_DEFINITIONS.yellow;
                  const isPlaying = playingSoundId === btn.id;
                  const displayEmoji =
                    !btn.emoji || btn.emoji === '🔊'
                      ? suggestEmojiForSoundLabel(btn.label)
                      : btn.emoji;

                  if (btn.kind === 'myinstants') {
                    return (
                      <div
                        key={btn.id}
                        className={`relative overflow-hidden bg-neutral-950 hover:bg-neutral-900 border-2 ${color.cardBorder} rounded-2xl p-4 flex flex-col items-center justify-center text-center gap-2.5 shadow-xl transition-all cursor-pointer min-h-[195px] group/pad`}
                      >
                        <span className="text-4xl">{displayEmoji}</span>
                        <span className={`text-base sm:text-lg font-black ${color.headerText} leading-tight`}>
                          {btn.label}
                        </span>
                        <span
                          className={`px-3 py-1 rounded-xl font-black text-xs inline-flex items-center gap-1.5 ${color.badgeBg} text-black`}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Play</span>
                        </span>
                        <iframe
                          key={`${btn.id}_${iframeResetEpoch}`}
                          title={btn.label}
                          src={btn.source}
                          width={94}
                          height={89}
                          scrolling="no"
                          sandbox="allow-scripts allow-same-origin"
                          className="absolute top-1/2 left-1/2 w-[94px] h-[89px] -translate-x-1/2 -translate-y-1/2 scale-[7] opacity-[0.005] cursor-pointer border-0 z-10"
                        />
                      </div>
                    );
                  }

                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => {
                        setIframeResetEpoch((n) => n + 1);
                        onPlaySound(btn);
                      }}
                      className={`bg-neutral-950 hover:bg-neutral-900 active:scale-[0.98] border-2 ${color.cardBorder} rounded-2xl p-4 flex flex-col items-center justify-center text-center gap-2.5 shadow-xl transition-all cursor-pointer min-h-[195px] ${
                        isPlaying ? 'ring-4 ring-yellow-400' : ''
                      }`}
                    >
                      <span className="text-4xl">{displayEmoji}</span>
                      <span className={`text-base sm:text-lg font-black ${color.headerText} leading-tight`}>
                        {btn.label}
                      </span>
                      <span
                        className={`px-3 py-1 rounded-xl font-black text-xs inline-flex items-center gap-1.5 ${
                          isPlaying ? 'bg-yellow-400 text-black' : `${color.badgeBg} text-black`
                        }`}
                      >
                        {isPlaying ? (
                          <>
                            <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                            <span>Playing...</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Play</span>
                          </>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : groups.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-neutral-500 font-extrabold text-xl">
          No groups generated yet. Click Reshuffle above!
        </div>
      ) : (
        <div className={`flex-1 min-h-0 w-full grid ${gridColsClass} gap-2.5 sm:gap-3.5 overflow-hidden`}>
          {groups.map((group, groupIdx) => {
            const color = COLOR_DEFINITIONS[group.colorKey] || COLOR_DEFINITIONS.red;
            const resolvedStudents = group.studentIds
              .map((sid, sIdx) => ({ student: studentById.get(sid), sIdx }))
              .filter(
                (entry): entry is { student: StudentRecord; sIdx: number } =>
                  Boolean(entry.student),
              );
            const isGroupWinner = spotlightWinner?.groupId === group.id;
            const isAuto = groupFontMode === 'auto';
            const isCompact = groupFontMode === 'compact';
            const useTwoCols = isAuto && autoFitLayout.twoCols;
            const fitTier = autoFitLayout.tier;
            const cardCompactHeader =
              isCompact || (isAuto && fitTier.fontSize <= 18);

            return (
              <div
                key={group.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverIdx(groupIdx);
                }}
                onDragLeave={() => setDragOverIdx(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropStudent(groupIdx);
                }}
                className={`bg-neutral-950 border-2 ${color.cardBorder} rounded-2xl ${
                  cardCompactHeader ? 'p-2 sm:p-2.5' : 'p-2.5 sm:p-3'
                } flex flex-col shadow-2xl overflow-hidden h-full min-h-0 transition-all ${
                  dragOverIdx === groupIdx ? 'ring-4 ring-yellow-400' : ''
                } ${isGroupWinner ? 'spotlight-group-winner' : ''}`}
              >
                <div
                  className={`flex items-center justify-between border-b border-white/10 ${
                    cardCompactHeader ? 'pb-1.5 mb-1.5' : 'pb-2 mb-2'
                  } shrink-0 gap-2`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg sm:text-xl shrink-0">{color.dot}</span>
                    <h3
                      className={`${
                        cardCompactHeader
                          ? 'text-base sm:text-lg lg:text-xl'
                          : 'text-lg sm:text-xl lg:text-2xl'
                      } font-black ${color.headerText} truncate uppercase tracking-wide`}
                    >
                      {group.name}
                    </h3>
                  </div>
                  <span
                    className={`text-sm sm:text-base font-black ${color.badgeBg} text-black px-3 py-0.5 rounded-full shrink-0 font-mono tabular-nums`}
                  >
                    {resolvedStudents.length}
                  </span>
                </div>

                <div
                  ref={groupIdx === 0 ? sampleListRef : undefined}
                  className={`flex-1 min-h-0 overflow-y-auto p-1 ${
                    useTwoCols
                      ? `grid grid-cols-2 content-start ${fitTier.gapClass}`
                      : isAuto
                        ? `flex flex-col ${fitTier.gapClass}`
                        : isCompact
                          ? 'flex flex-col gap-1'
                          : 'flex flex-col gap-2'
                  }`}
                >
                  {resolvedStudents.length === 0 ? (
                    <div
                      className={`text-sm text-neutral-500 italic text-center py-6 ${
                        useTwoCols ? 'col-span-2' : ''
                      }`}
                    >
                      Drag students here
                    </div>
                  ) : (
                    resolvedStudents.map(({ student, sIdx }) => {
                      const isWinner = spotlightWinner?.id === student.id;
                      const isSpinHighlight = !spotlightWinner && spotlightId === student.id;

                      const nameSizeClass = isAuto
                        ? fitTier.textClass
                        : isCompact
                          ? 'text-base sm:text-lg leading-tight'
                          : resolvedStudents.length > 8
                            ? 'text-base sm:text-lg leading-snug'
                            : resolvedStudents.length > 5
                              ? 'text-xl sm:text-2xl leading-tight'
                              : 'text-2xl sm:text-3xl lg:text-[32px] leading-tight';

                      const rowPaddingClass = isAuto
                        ? fitTier.padClass
                        : isCompact
                          ? 'px-2.5 py-1'
                          : resolvedStudents.length > 5
                            ? 'px-3 py-2'
                            : 'px-3.5 py-2.5';

                      const innerGapClass = isAuto
                        ? fitTier.innerGapClass
                        : isCompact
                          ? 'gap-2'
                          : 'gap-3';

                      const dotClass = isAuto
                        ? fitTier.dotClass
                        : isCompact
                          ? 'w-2 h-2'
                          : 'w-3 h-3';

                      return (
                        <div
                          key={`${student.id}_${sIdx}`}
                          draggable
                          onDragStart={() => setDragInfo({ groupIdx, studentIdx: sIdx })}
                          className={`${rowPaddingClass} bg-black rounded-xl border border-white/10 flex items-center justify-between gap-1.5 cursor-grab active:cursor-grabbing hover:border-yellow-400 transition-all group/item min-w-0 ${
                            isWinner ? 'spotlight-winner animate-tigerGlow' : ''
                          } ${isSpinHighlight ? 'ring-2 ring-yellow-300 bg-yellow-400 text-black' : ''}`}
                        >
                          <div className={`flex items-center ${innerGapClass} min-w-0`}>
                            <div
                              className={`${dotClass} rounded-full ${color.badgeBg} shrink-0`}
                            />
                            <span
                              className={`${nameSizeClass} font-black truncate ${
                                isSpinHighlight ? 'text-black' : 'text-white'
                              }`}
                            >
                              {student.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveStudent(groupIdx, sIdx)}
                            title="Remove"
                            className="opacity-0 group-hover/item:opacity-100 text-neutral-400 hover:text-rose-400 rounded transition-opacity shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Projector Quick Restroom Modal */}
      {showRestroomModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-6 sm:p-8 max-w-3xl w-full space-y-5 shadow-2xl animate-popIn relative">
            <button
              type="button"
              onClick={() => setShowRestroomModal(false)}
              className="absolute top-5 right-5 text-neutral-400 hover:text-white"
            >
              <X className="w-8 h-8" />
            </button>
            <div className="flex items-center gap-4 border-b border-neutral-800 pb-4 pr-12">
              <div className="w-14 h-14 rounded-2xl bg-yellow-400 text-black flex items-center justify-center font-black text-3xl shrink-0">
                🚻
              </div>
              <div>
                <h3 className="text-3xl sm:text-4xl font-black text-white">
                  Whiteboard Restroom Pass
                </h3>
                <p className="text-base sm:text-lg text-yellow-300 font-bold mt-0.5">
                  Active Quarter: {config.activeQuarter} (4 Passes / Qtr)
                </p>
              </div>
            </div>

            {someoneIsOut && (
              <div className="bg-yellow-400/10 border border-yellow-400/45 rounded-2xl px-5 py-3.5 text-base sm:text-lg font-bold text-yellow-200 flex items-center justify-between gap-2">
                <span>
                  <strong className="text-yellow-300">
                    {outStudents.map((st) => st.name).join(', ')}
                  </strong>{' '}
                  {outStudents.length === 1 ? 'is' : 'are'} currently out — select{' '}
                  <strong className="text-white">+ Add to Line</strong> for who goes next.
                </span>
              </div>
            )}

            <input
              type="text"
              value={restroomSearch}
              onChange={(e) => setRestroomSearch(e.target.value)}
              placeholder="Filter student name..."
              className="w-full bg-black border-2 border-neutral-700 rounded-2xl px-5 py-3.5 text-xl sm:text-2xl font-bold text-white placeholder-neutral-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
            />

            <div className="space-y-3.5 max-h-[58vh] overflow-y-auto pr-1">
              {filteredRestroomStudents.length === 0 ? (
                <div className="text-center py-8 text-lg sm:text-xl text-neutral-400 font-bold">
                  No matching students found.
                </div>
              ) : (
                filteredRestroomStudents.map((s) => {
                  const qStats = getQuarterPassStats(s, config.activeQuarter);
                  const queuePos = queuePositionById.get(s.id);
                  const blockedFromPass = s.noPass || qStats.remaining === 0;
                  return (
                    <div
                      key={s.id}
                      className={`p-4 sm:p-5 bg-black border-2 rounded-2xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 ${
                        s.isCurrentlyOut
                          ? 'border-yellow-400/85'
                          : queuePos
                            ? 'border-yellow-400/50'
                            : 'border-neutral-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-black text-2xl sm:text-3xl text-white flex items-center gap-2.5 flex-wrap">
                          <span className="truncate">{s.name}</span>
                          {s.isCurrentlyOut && (
                            <span className="px-3 py-1 text-sm font-black bg-yellow-400 text-black rounded-lg">
                              OUT
                            </span>
                          )}
                          {s.noPass && (
                            <span className="px-3 py-1 text-sm font-black bg-rose-500 text-white rounded-lg">
                              NO PASS
                            </span>
                          )}
                          {!s.isCurrentlyOut && !s.noPass && queuePos && (
                            <span className="px-3 py-1 text-sm font-black font-mono bg-yellow-400 text-black rounded-lg">
                              LINE #{queuePos}
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-lg sm:text-xl font-bold font-mono mt-1 ${
                            s.noPass || qStats.remaining === 0 ? 'text-rose-400' : 'text-yellow-300'
                          }`}
                        >
                          {s.noPass
                            ? `No Pass List (${qStats.remaining}/${qStats.total} left)`
                            : `${qStats.remaining}/${qStats.total} passes left (${config.activeQuarter})`}
                        </div>
                      </div>
                      {s.isCurrentlyOut ? (
                        <button
                          type="button"
                          onClick={() => onMarkReturned(s)}
                          className="px-6 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-lg sm:text-xl rounded-2xl shrink-0"
                        >
                          Return
                        </button>
                      ) : someoneIsOut ? (
                        <button
                          type="button"
                          disabled={!queuePos && blockedFromPass}
                          onClick={() => onToggleQueue(s)}
                          className={`px-6 py-3.5 font-black text-lg sm:text-xl rounded-2xl shrink-0 transition-colors ${
                            !queuePos && blockedFromPass
                              ? 'bg-neutral-900 text-neutral-500 cursor-not-allowed'
                              : queuePos
                                ? 'bg-yellow-400/20 hover:bg-yellow-400/30 text-yellow-300 border border-yellow-400/60'
                                : 'bg-yellow-400 hover:bg-yellow-300 text-black'
                          }`}
                        >
                          {queuePos
                            ? `In Line #${queuePos} (Remove)`
                            : s.noPass
                              ? 'No Pass'
                              : qStats.remaining === 0
                                ? '0 Left'
                                : '+ Add to Line'}
                        </button>
                      ) : (
                        <div className="flex items-center gap-2.5 shrink-0 ml-auto">
                          {(!blockedFromPass || Boolean(queuePos)) && (
                            <button
                              type="button"
                              onClick={() => onToggleQueue(s)}
                              title={queuePos ? 'Remove from line' : 'Add to line without sending out yet'}
                              className={`px-4 py-3.5 font-black text-base sm:text-lg rounded-2xl border-2 transition-colors whitespace-nowrap ${
                                queuePos
                                  ? 'bg-yellow-400/20 hover:bg-yellow-400/30 text-yellow-300 border-yellow-400'
                                  : 'bg-neutral-900 hover:bg-neutral-800 text-yellow-300 border-yellow-400/45'
                              }`}
                            >
                              {queuePos ? `In Line #${queuePos}` : '+ Line'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={blockedFromPass}
                            onClick={() => onUsePass(s)}
                            className={`px-5 sm:px-6 py-3.5 font-black text-lg sm:text-xl rounded-2xl shrink-0 whitespace-nowrap ${
                              blockedFromPass
                                ? 'bg-neutral-900 text-neutral-500 cursor-not-allowed'
                                : 'bg-yellow-400 hover:bg-yellow-300 text-black'
                            }`}
                          >
                            {s.noPass
                              ? 'No Pass'
                              : qStats.remaining === 0
                                ? '0 Left'
                                : 'Use Pass'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Projector Quick Grouping Modal */}
      {showGroupingModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-5 sm:p-7 max-w-md w-full space-y-5 shadow-2xl animate-popIn relative">
            <button
              type="button"
              onClick={() => setShowGroupingModal(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="flex items-center gap-3 border-b border-neutral-800 pb-3">
              <div className="w-10 h-10 rounded-xl bg-yellow-400 text-black flex items-center justify-center font-black text-xl">
                🎨
              </div>
              <div>
                <h3 className="text-xl font-black text-white">Group Students</h3>
                <p className="text-xs text-neutral-400">
                  Select preset rules then click Shuffle &amp; Group Now
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-yellow-300 tracking-wide">
                  1. Students / Group
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {[2, 3, 4, 5, 6].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onUpdateSettings({ targetGroupSize: sz })}
                      className={`py-2 font-black text-xs rounded-xl border transition-all ${
                        config.targetGroupSize === sz
                          ? 'bg-yellow-400 text-black border-yellow-400 shadow-md'
                          : 'bg-neutral-900 hover:bg-neutral-800 text-yellow-300 border-yellow-400/35 opacity-85'
                      }`}
                    >
                      {sz === 2 ? 'Pairs (2)' : sz === 3 ? 'Trios (3)' : sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-yellow-300 tracking-wide">
                  2. Total # of Groups
                </label>
                <div className="grid grid-cols-6 gap-1.5">
                  {[2, 3, 4, 5, 6, 8].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => onUpdateSettings({ targetGroupCount: cnt })}
                      className={`py-2 font-black text-xs rounded-xl border transition-all ${
                        config.targetGroupCount === cnt
                          ? 'bg-yellow-400 text-black border-yellow-400 shadow-md'
                          : 'bg-neutral-900 hover:bg-neutral-800 text-yellow-300 border-yellow-400/35 opacity-85'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3 bg-black p-3.5 rounded-2xl border border-neutral-800">
              <div className="text-xs font-black text-yellow-400 text-center py-1.5 bg-yellow-400/10 border border-yellow-400/30 rounded-xl font-mono">
                {config.targetGroupCount} Total Groups · {config.targetGroupSize} Students / Group
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-neutral-800">
                <div>
                  <label htmlFor="projForceExact" className="text-[11px] font-bold text-neutral-300">
                    Force Exact # of Groups
                  </label>
                  <p className="text-[10px] text-neutral-400">
                    Keep stations visible even with low attendance
                  </p>
                </div>
                <input
                  id="projForceExact"
                  type="checkbox"
                  checked={config.forceExactGroupCount}
                  onChange={(e) => onUpdateSettings({ forceExactGroupCount: e.target.checked })}
                  className="w-4 h-4 accent-yellow-400 cursor-pointer rounded"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowGroupingModal(false);
                onGenerateGroups();
              }}
              className="w-full py-3 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-black text-sm rounded-xl shadow-lg active:scale-[0.99] transition-all"
            >
              Shuffle &amp; Group Now
            </button>
          </div>
        </div>
      )}

      {/* Projector Timer Modal */}
      {showTimerModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-5 sm:p-7 max-w-md w-full space-y-5 shadow-2xl animate-popIn relative">
            <button
              type="button"
              onClick={() => setShowTimerModal(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="flex items-center gap-3 border-b border-neutral-800 pb-3">
              <div className="w-10 h-10 rounded-xl bg-yellow-400 text-black flex items-center justify-center font-black text-xl">
                ⏱️
              </div>
              <div>
                <h3 className="text-xl font-black text-white">Projector Timer</h3>
                <p className="text-xs text-neutral-400">Set countdown timer for classroom activities</p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-yellow-300">Quick Presets</label>
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 5, 10].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleStartTimerAndCloseModal(m * 60)}
                    className="py-2.5 bg-neutral-900 hover:bg-yellow-400 hover:text-black font-black text-xs text-yellow-300 rounded-xl border border-yellow-400/35 transition-all"
                  >
                    {m} Min
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 bg-black p-4 rounded-2xl border border-neutral-800">
              <label className="block text-xs font-bold text-neutral-300">Custom Countdown</label>
              <div className="flex items-center justify-center gap-3">
                <div className="flex flex-col items-center">
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={customMin}
                    onChange={(e) => setCustomMin(Math.max(0, Number(e.target.value)))}
                    className="w-20 bg-neutral-950 border-2 border-yellow-400/50 rounded-xl text-center text-2xl font-black font-mono text-yellow-300 p-2 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
                  />
                  <span className="text-[10px] font-bold text-neutral-400 mt-1">Minutes</span>
                </div>
                <span className="text-2xl font-black text-yellow-400 pb-4">:</span>
                <div className="flex flex-col items-center">
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={customSec}
                    onChange={(e) => setCustomSec(Math.min(59, Math.max(0, Number(e.target.value))))}
                    className="w-20 bg-neutral-950 border-2 border-yellow-400/50 rounded-xl text-center text-2xl font-black font-mono text-yellow-300 p-2 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
                  />
                  <span className="text-[10px] font-bold text-neutral-400 mt-1">Seconds</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleStartTimerAndCloseModal(customMin * 60 + customSec)}
              className="w-full py-3 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-black text-base rounded-xl shadow-lg active:scale-[0.99] transition-all"
            >
              Start Custom Timer
            </button>
          </div>
        </div>
      )}

      {/* Unified Copy Checklist Modal */}
      <CopyChecklistModal
        isOpen={showCopyChecklistModal}
        onClose={() => setShowCopyChecklistModal(false)}
        sections={sections}
        activeSection={activeSection}
        activeItems={checklistItems}
        initialIntent="pull"
        onLoadSectionChecklist={onLoadSectionChecklist}
        onCopyItems={onCopyChecklistBetweenSections}
      />

      <AssignmentDocModal
        isOpen={showAssignmentDocModal}
        onClose={() => setShowAssignmentDocModal(false)}
        sectionName={activeSection?.name || 'this period'}
        currentUrl={savedDocUrl}
        onSaveUrl={onSaveAssignmentDocUrl}
      />
    </div>
  );
};
