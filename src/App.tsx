import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
} from 'firebase/firestore';
import confetti from 'canvas-confetti';
import { ChevronDown, ExternalLink, LogOut, MonitorPlay, Upload, Sparkles } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { ChecklistTab } from './components/ChecklistTab';
import { ColorGroupsTab } from './components/ColorGroupsTab';
import { LiveRestroomBanner } from './components/LiveRestroomBanner';
import {
  ConfirmModal,
  EditSectionModal,
  PassHistoryModal,
  RandomPickerModal,
  RemoteFallbackModal,
} from './components/Modals';
import { ProjectorOverlay, SpotlightWinnerInfo } from './components/ProjectorOverlay';
import { RemoteControlView } from './components/RemoteControlView';
import { RestroomTrackerTab } from './components/RestroomTrackerTab';
import { RosterTab } from './components/RosterTab';
import { SettingsTab } from './components/SettingsTab';
import { SoundboardTab } from './components/SoundboardTab';
import {
  CLASSROOM_ID,
  COLOR_DEFINITIONS,
  COLOR_PALETTE_ORDER,
  FAVORITE_MYINSTANTS_BUTTONS,
  PASS_LIGHT_META,
  PASS_LIGHT_ORDER,
  deduplicateAndSortSoundButtons,
  extractMyInstantsSlug,
  suggestEmojiForSoundLabel,
} from './constants';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  addChecklistItemsToSection,
  addSoundButton,
  addStudentsToSection,
  clearAllRostersForNewYear,
  clearSectionRestroomQueue,
  clearSectionRoster,
  copyChecklistToSections,
  createSection,
  deleteChecklistItem,
  deleteChecklistItems,
  deleteSectionWithChildren,
  deleteSoundButton,
  deleteStudentFromSection,
  getSectionChecklistItems,
  importLegacyBackupIntoFirestore,
  markStudentReturned,
  refundStudentPass,
  renameSection,
  resetQuarterPassesForSection,
  saveGeneratedGroups,
  seedDefaultClassroom,
  setAllChecklistItemsCompleted,
  setStudentRestroomQueue,
  swapChecklistItemOrder,
  swapStudentQueueOrder,
  toggleChecklistItem,
  toggleStudentAttendance,
  toggleStudentNoPass,
  updateChecklistItemText,
  updateClassroomQuarter,
  updateClassroomSettings,
  updatePassLightStatus,
  updateSectionAssignmentDocUrl,
  updateSectionICanStatement,
  updateSoundButtonAudioUrl,
  useStudentPass,
} from './services/classroomService';
import { parseGoogleDocLink } from './utils/googleDocs';
import {
  ActiveTab,
  BuiltinSoundPreset,
  ChecklistItem,
  ClassSection,
  ClassroomConfig,
  GroupItem,
  PassLightStatus,
  PassLog,
  ProjectorMode,
  Quarter,
  SoundButton,
  StudentRecord,
} from './types';
import {
  getActivePlayToken,
  hasAudioGesture,
  installAudioUnlockListener,
  playAudioSrc,
  playBuiltinSound,
  playFanfareSound,
  playShuffleSound,
  playTickSound,
  playTimerAlarmSound,
  resolveMyInstantsDirectMp3,
  stopAllBoardSounds,
  unlockAudioOnGesture,
} from './utils/audio';
import { formatDurationFromSeconds, isAllowedTeacherEmail } from './utils/formatting';
import {
  getRemoteWindowUrl,
  MainDisplayState,
  postRemoteMessage,
  registerRemoteTargetWindow,
  RemoteMessage,
  subscribeRemoteMessages,
} from './utils/remoteChannel';
import {
  deleteLocalSoundClip,
  getLocalSoundObjectUrl,
  listLocalSoundClips,
  saveLocalSoundClip,
} from './utils/soundStorage';

const DEFAULT_CONFIG: ClassroomConfig = {
  title: 'CHUH Tiger Classroom Assistant',
  activeQuarter: 'Q1',
  passLightStatus: 'green',
  targetGroupSize: 4,
  targetGroupCount: 4,
  remainderStrategy: 'distribute',
  forceExactGroupCount: true,
  seeded: false,
  updatedByEmail: '',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [classroomLoaded, setClassroomLoaded] = useState(false);
  const [classroomExists, setClassroomExists] = useState(false);
  const [config, setConfig] = useState<ClassroomConfig>(DEFAULT_CONFIG);
  const [sections, setSections] = useState<ClassSection[]>([]);
  const [activeSectionId, setActiveSectionId] = useState<string>(() => {
    try {
      return localStorage.getItem('chuh_active_section_id') || 'sec_p2';
    } catch {
      return 'sec_p2';
    }
  });
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [passLogs, setPassLogs] = useState<PassLog[]>([]);
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [cloudSoundButtons, setCloudSoundButtons] = useState<SoundButton[]>([]);
  const [localSoundButtons, setLocalSoundButtons] = useState<SoundButton[]>([]);
  const [hiddenFavoriteSoundIds, setHiddenFavoriteSoundIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('chuh_hidden_sound_favorites');
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [playingSoundId, setPlayingSoundId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('groups');
  const [projectorOpen, setProjectorOpen] = useState(false);
  const [projectorMode, setProjectorMode] = useState<ProjectorMode>('groups');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [historyStudentId, setHistoryStudentId] = useState<string | null>(null);
  const [editingSection, setEditingSection] = useState<ClassSection | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const [isRemoteMode] = useState(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('view') === 'remote',
  );
  const [mainDisplayState, setMainDisplayState] = useState<MainDisplayState | null>(null);
  const [remoteFallbackUrl, setRemoteFallbackUrl] = useState<string | null>(null);
  const [mainAudioReady, setMainAudioReady] = useState(() => hasAudioGesture());

  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [spotlightWinner, setSpotlightWinner] = useState<SpotlightWinnerInfo | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);

  const [showTimerBanner, setShowTimerBanner] = useState(false);
  const [timerTotalSec, setTimerTotalSec] = useState(0);
  const [timerRemainingSec, setTimerRemainingSec] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  const [isInitializing, setIsInitializing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const initImportInputRef = useRef<HTMLInputElement | null>(null);
  const spinTimeoutRef = useRef<number | null>(null);
  const playingSoundTimerRef = useRef<number | null>(null);
  const mainInstanceIdRef = useRef<string>(
    `main_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  );
  const lastRemoteUserSectionAtRef = useRef<number>(0);
  const lastObservedMainSectionRef = useRef<string | null>(null);
  const lockedMainInstanceRef = useRef<{ id: string; lastSeenAtMs: number } | null>(null);

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  const isAuthorized =
    !authLoading &&
    user !== null &&
    user.emailVerified &&
    isAllowedTeacherEmail(user.email);

  const teacherEmail = user?.email?.toLowerCase() || '';

  // Persist active section preference locally per browser
  useEffect(() => {
    try {
      localStorage.setItem('chuh_active_section_id', activeSectionId);
    } catch {
      // Ignore storage errors
    }
  }, [activeSectionId]);

  // Classroom config & sections listeners (only when authorized)
  useEffect(() => {
    if (!isAuthorized) {
      setClassroomLoaded(false);
      setClassroomExists(false);
      setSections([]);
      return;
    }

    const classroomPath = `classrooms/${CLASSROOM_ID}`;
    const unsubClassroom = onSnapshot(
      doc(db, 'classrooms', CLASSROOM_ID),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setConfig({
            title: String(data.title || 'CHUH Tiger Classroom Assistant'),
            activeQuarter: (data.activeQuarter as Quarter) || 'Q1',
            passLightStatus:
              data.passLightStatus === 'red' || data.passLightStatus === 'yellow'
                ? data.passLightStatus
                : 'green',
            targetGroupSize: Number(data.targetGroupSize) || 4,
            targetGroupCount: Number(data.targetGroupCount) || 4,
            remainderStrategy: data.remainderStrategy === 'extra' ? 'extra' : 'distribute',
            forceExactGroupCount: data.forceExactGroupCount !== false,
            seeded: Boolean(data.seeded),
            updatedByEmail: String(data.updatedByEmail || ''),
          });
          setClassroomExists(true);
        } else {
          setClassroomExists(false);
        }
        setClassroomLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, classroomPath);
      },
    );

    const sectionsPath = `classrooms/${CLASSROOM_ID}/sections`;
    const sectionsQuery = query(
      collection(db, 'classrooms', CLASSROOM_ID, 'sections'),
      orderBy('order', 'asc'),
      limit(30),
    );
    const unsubSections = onSnapshot(
      sectionsQuery,
      (snap) => {
        const list: ClassSection[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            name: String(data.name || d.id),
            order: Number(data.order ?? 0),
            generatedGroups: Array.isArray(data.generatedGroups)
              ? (data.generatedGroups as GroupItem[])
              : [],
            iCanStatement: typeof data.iCanStatement === 'string' ? data.iCanStatement : '',
            assignmentDocUrl: typeof data.assignmentDocUrl === 'string' ? data.assignmentDocUrl : '',
            updatedByEmail: String(data.updatedByEmail || ''),
          };
        });
        setSections(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, sectionsPath);
      },
    );

    const soundButtonsPath = `classrooms/${CLASSROOM_ID}/soundButtons`;
    const soundButtonsQuery = query(
      collection(db, 'classrooms', CLASSROOM_ID, 'soundButtons'),
      orderBy('order', 'asc'),
      limit(500),
    );
    const unsubSoundButtons = onSnapshot(
      soundButtonsQuery,
      (snap) => {
        const list: SoundButton[] = snap.docs.map((d) => {
          const data = d.data();
          const kind =
            data.kind === 'myinstants' || data.kind === 'audio_url' ? data.kind : 'builtin';
          const label = String(data.label || 'Sound');
          const rawEmoji = String(data.emoji || '').trim();
          const emoji =
            !rawEmoji || rawEmoji === '🔊' ? suggestEmojiForSoundLabel(label) : rawEmoji;
          return {
            id: String(data.id || d.id),
            label,
            emoji,
            colorKey: (data.colorKey as SoundButton['colorKey']) || 'yellow',
            kind,
            source: String(data.source || 'bell'),
            order: Number(data.order ?? 0),
            updatedByEmail: String(data.updatedByEmail || ''),
          };
        });
        setCloudSoundButtons(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, soundButtonsPath);
      },
    );

    return () => {
      unsubClassroom();
      unsubSections();
      unsubSoundButtons();
    };
  }, [isAuthorized]);

  // Load locally stored MP3/audio clips from IndexedDB
  useEffect(() => {
    void listLocalSoundClips().then(setLocalSoundButtons);
  }, []);

  useEffect(() => {
    if (isRemoteMode) return;
    try {
      localStorage.setItem(
        'chuh_hidden_sound_favorites',
        JSON.stringify(hiddenFavoriteSoundIds),
      );
    } catch {
      // Ignore storage errors
    }
  }, [hiddenFavoriteSoundIds, isRemoteMode]);

  useEffect(() => {
    if (!isRemoteMode) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== 'chuh_hidden_sound_favorites') return;
      try {
        const parsed = e.newValue ? (JSON.parse(e.newValue) as unknown) : [];
        setHiddenFavoriteSoundIds(
          Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [],
        );
      } catch {
        // Ignore storage errors
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [isRemoteMode]);

  useEffect(() => {
    if (isRemoteMode) return;
    return installAudioUnlockListener(() => setMainAudioReady(true));
  }, [isRemoteMode]);

  const [resolvedMp3ById, setResolvedMp3ById] = useState<Record<string, string>>({});
  const attemptedMp3ResolveIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    const candidates = cloudSoundButtons.filter((b) => b.kind === 'myinstants');
    if (candidates.length === 0) return;

    candidates.forEach((btn) => {
      if (resolvedMp3ById[btn.id] || attemptedMp3ResolveIdsRef.current.has(btn.id)) return;
      const slug = extractMyInstantsSlug(btn.source);
      if (!slug) return;
      attemptedMp3ResolveIdsRef.current.add(btn.id);
      void resolveMyInstantsDirectMp3(slug).then((mp3Url) => {
        if (cancelled) {
          attemptedMp3ResolveIdsRef.current.delete(btn.id);
          return;
        }
        if (!mp3Url) return;
        setResolvedMp3ById((prev) =>
          prev[btn.id] === mp3Url ? prev : { ...prev, [btn.id]: mp3Url },
        );
        if (teacherEmail) {
          void updateSoundButtonAudioUrl(btn.id, mp3Url, teacherEmail);
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, [cloudSoundButtons, resolvedMp3ById, teacherEmail]);

  const upgradedCloudSoundButtons = useMemo(
    () =>
      cloudSoundButtons.map((btn) => {
        const resolved = btn.kind === 'myinstants' ? resolvedMp3ById[btn.id] : undefined;
        return resolved ? { ...btn, kind: 'audio_url' as const, source: resolved } : btn;
      }),
    [cloudSoundButtons, resolvedMp3ById],
  );

  const visibleFavoriteSoundButtons = useMemo(
    () => FAVORITE_MYINSTANTS_BUTTONS.filter((b) => !hiddenFavoriteSoundIds.includes(b.id)),
    [hiddenFavoriteSoundIds],
  );

  const allSoundButtons = useMemo(
    () =>
      deduplicateAndSortSoundButtons(visibleFavoriteSoundButtons, [
        ...upgradedCloudSoundButtons,
        ...localSoundButtons,
      ]),
    [visibleFavoriteSoundButtons, upgradedCloudSoundButtons, localSoundButtons],
  );

  // Keep activeSectionId valid when sections change
  const activeSection = useMemo(() => {
    if (sections.length === 0) return null;
    return sections.find((s) => s.id === activeSectionId) || sections[0];
  }, [sections, activeSectionId]);

  const effectiveSectionId = activeSection?.id || '';

  // Active section students, passLogs & checklistItems listeners
  useEffect(() => {
    if (!isAuthorized || !classroomExists || !effectiveSectionId) {
      setStudents([]);
      setPassLogs([]);
      setChecklistItems([]);
      return;
    }

    const studentsPath = `classrooms/${CLASSROOM_ID}/sections/${effectiveSectionId}/students`;
    const studentsQuery = query(
      collection(db, 'classrooms', CLASSROOM_ID, 'sections', effectiveSectionId, 'students'),
      orderBy('order', 'asc'),
      limit(200),
    );
    const unsubStudents = onSnapshot(
      studentsQuery,
      (snap) => {
        const list: StudentRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            name: String(data.name || ''),
            order: Number(data.order ?? 0),
            present: data.present !== false,
            isCurrentlyOut: Boolean(data.isCurrentlyOut),
            outAtMs: typeof data.outAtMs === 'number' ? data.outAtMs : null,
            noPass: Boolean(data.noPass),
            queuedAtMs:
              typeof data.queuedAtMs === 'number' && data.queuedAtMs > 0 ? data.queuedAtMs : null,
            q1Total: Number(data.q1Total ?? 4),
            q1Used: Number(data.q1Used ?? 0),
            q2Total: Number(data.q2Total ?? 4),
            q2Used: Number(data.q2Used ?? 0),
            q3Total: Number(data.q3Total ?? 4),
            q3Used: Number(data.q3Used ?? 0),
            q4Total: Number(data.q4Total ?? 4),
            q4Used: Number(data.q4Used ?? 0),
            updatedByEmail: String(data.updatedByEmail || ''),
          };
        });
        setStudents(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, studentsPath);
      },
    );

    const logsPath = `classrooms/${CLASSROOM_ID}/sections/${effectiveSectionId}/passLogs`;
    const logsQuery = query(
      collection(db, 'classrooms', CLASSROOM_ID, 'sections', effectiveSectionId, 'passLogs'),
      orderBy('createdAt', 'desc'),
      limit(200),
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        const list: PassLog[] = snap.docs.map((d) => {
          const data = d.data();
          const createdAt = data.createdAt as Timestamp | undefined;
          return {
            id: String(data.id || d.id),
            studentId: String(data.studentId || ''),
            studentName: String(data.studentName || ''),
            quarter: (data.quarter as Quarter) || 'Q1',
            action: data.action as PassLog['action'],
            outAtMs: typeof data.outAtMs === 'number' ? data.outAtMs : null,
            returnedAtMs: typeof data.returnedAtMs === 'number' ? data.returnedAtMs : null,
            durationSec: typeof data.durationSec === 'number' ? data.durationSec : null,
            recordedBy: String(data.recordedBy || ''),
            createdAtMs: createdAt ? createdAt.toMillis() : undefined,
          };
        });
        setPassLogs(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, logsPath);
      },
    );

    const checklistPath = `classrooms/${CLASSROOM_ID}/sections/${effectiveSectionId}/checklistItems`;
    const checklistQuery = query(
      collection(db, 'classrooms', CLASSROOM_ID, 'sections', effectiveSectionId, 'checklistItems'),
      orderBy('order', 'asc'),
      limit(150),
    );
    const unsubChecklist = onSnapshot(
      checklistQuery,
      (snap) => {
        const list: ChecklistItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            text: String(data.text || ''),
            completed: Boolean(data.completed),
            order: Number(data.order ?? 0),
            updatedByEmail: String(data.updatedByEmail || ''),
          };
        });
        setChecklistItems(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, checklistPath);
      },
    );

    return () => {
      unsubStudents();
      unsubLogs();
      unsubChecklist();
    };
  }, [isAuthorized, classroomExists, effectiveSectionId]);

  // Live 1-second timer tick only while at least one student is currently out
  const outStudents = useMemo(
    () => students.filter((s) => s.isCurrentlyOut),
    [students],
  );

  const queuedStudents = useMemo(
    () =>
      students
        .filter((s) => s.queuedAtMs !== null && !s.isCurrentlyOut && !s.noPass)
        .sort((a, b) => (a.queuedAtMs ?? 0) - (b.queuedAtMs ?? 0)),
    [students],
  );

  useEffect(() => {
    const hasActivePassTimers = outStudents.length > 0 || queuedStudents.length > 0;
    if (!hasActivePassTimers && !isRemoteMode) return;
    setNowMs(Date.now());
    const intervalMs = hasActivePassTimers ? 1000 : 4000;
    const id = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [outStudents.length, queuedStudents.length, isRemoteMode]);

  // Countdown timer tick (runs on Main Display only)
  useEffect(() => {
    if (isRemoteMode || !isTimerRunning || timerRemainingSec <= 0) return;
    const id = window.setInterval(() => {
      setTimerRemainingSec((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          playTimerAlarmSound();
          void confetti({ particleCount: 60, spread: 80, origin: { y: 0.3 } });
          showToast('Time is Up!', 'error');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRemoteMode, isTimerRunning, timerRemainingSec, showToast]);

  useEffect(() => {
    return () => {
      if (spinTimeoutRef.current) window.clearTimeout(spinTimeoutRef.current);
    };
  }, []);

  const handleClearSpotlight = useCallback(() => {
    if (spinTimeoutRef.current) {
      window.clearTimeout(spinTimeoutRef.current);
      spinTimeoutRef.current = null;
    }
    setIsSpinning(false);
    setSpotlightId(null);
    setSpotlightWinner(null);
  }, []);

  const handleSpotlightSpin = useCallback(() => {
    if (isSpinning) return;
    const studentById = new Map<string, StudentRecord>();
    students.forEach((s) => studentById.set(s.id, s));

    const entries: Array<SpotlightWinnerInfo> = [];
    (activeSection?.generatedGroups ?? []).forEach((g) => {
      g.studentIds.forEach((sid) => {
        const st = studentById.get(sid);
        if (st) {
          entries.push({ id: st.id, name: st.name, groupName: g.name, groupId: g.id });
        }
      });
    });

    if (entries.length === 0) {
      showToast('No grouped students available to pick from!', 'error');
      return;
    }

    setIsSpinning(true);
    setSpotlightWinner(null);

    let counter = 0;
    let speed = 40;
    const totalSteps = 22 + Math.floor(Math.random() * 12);

    const step = () => {
      const picked = entries[Math.floor(Math.random() * entries.length)];
      setSpotlightId(picked.id);
      playTickSound();
      counter++;

      if (counter >= totalSteps) {
        setIsSpinning(false);
        setSpotlightWinner(picked);
        playFanfareSound();
        void confetti({
          particleCount: 70,
          spread: 90,
          origin: { y: 0.5 },
          colors: ['#facc15', '#ffffff', '#eab308'],
        });
      } else {
        speed += 12;
        spinTimeoutRef.current = window.setTimeout(step, speed);
      }
    };

    step();
  }, [isSpinning, students, activeSection, showToast]);

  const handleStartTimer = useCallback(
    (seconds: number) => {
      if (seconds <= 0) {
        showToast('Please enter a valid time duration', 'error');
        return;
      }
      setTimerTotalSec(seconds);
      setTimerRemainingSec(seconds);
      setIsTimerRunning(true);
      setShowTimerBanner(true);
    },
    [showToast],
  );

  const handleToggleTimer = useCallback(() => {
    setIsTimerRunning((running) => (timerRemainingSec > 0 ? !running : false));
  }, [timerRemainingSec]);

  const handleAddTimerMinute = useCallback(() => {
    setTimerTotalSec((t) => t + 60);
    setTimerRemainingSec((r) => r + 60);
  }, []);

  const handleResetTimer = useCallback(() => {
    setTimerRemainingSec(timerTotalSec);
    setIsTimerRunning(true);
  }, [timerTotalSec]);

  const handleCloseTimer = useCallback(() => {
    setIsTimerRunning(false);
    setShowTimerBanner(false);
  }, []);

  // Build MainDisplayState snapshot helper
  const buildMainSnapshot = useCallback(
    (): MainDisplayState => ({
      mainInstanceId: mainInstanceIdRef.current,
      activeSectionId: effectiveSectionId,
      projectorOpen,
      projectorMode,
      audioReady: mainAudioReady,
      timer: {
        showTimerBanner,
        timerTotalSec,
        timerRemainingSec,
        isTimerRunning,
      },
      spotlight: {
        isSpinning,
        winnerName: spotlightWinner?.name || null,
        winnerGroupName: spotlightWinner?.groupName || null,
      },
      sentAtMs: Date.now(),
    }),
    [
      effectiveSectionId,
      projectorOpen,
      projectorMode,
      mainAudioReady,
      showTimerBanner,
      timerTotalSec,
      timerRemainingSec,
      isTimerRunning,
      isSpinning,
      spotlightWinner,
    ],
  );

  const remoteHandlersRef = useRef({
    buildMainSnapshot,
    handleSpotlightSpin,
    handleClearSpotlight,
    handleStartTimer,
    handleToggleTimer,
    handleAddTimerMinute,
    handleResetTimer,
    handleCloseTimer,
    showToast,
  });
  remoteHandlersRef.current = {
    buildMainSnapshot,
    handleSpotlightSpin,
    handleClearSpotlight,
    handleStartTimer,
    handleToggleTimer,
    handleAddTimerMinute,
    handleResetTimer,
    handleCloseTimer,
    showToast,
  };

  // Sync Main Display <-> Pop-Out Remote Window
  useEffect(() => {
    if (!isAuthorized || !classroomExists) return;

    if (isRemoteMode) {
      postRemoteMessage({ type: 'REMOTE_PING' });
      const unsub = subscribeRemoteMessages((msg) => {
        if (msg.type === 'CMD_STOP_SOUNDS') {
          stopAllBoardSounds();
          return;
        }
        if (msg.type !== 'MAIN_STATE') return;

        const now = Date.now();
        const incomingInstanceId = msg.payload.mainInstanceId || 'default_main';
        const locked = lockedMainInstanceRef.current;

        // Ignore competing heartbeats from other stale background tabs unless the active main tab stopped responding
        if (
          locked &&
          locked.id !== incomingInstanceId &&
          now - locked.lastSeenAtMs < 10000
        ) {
          return;
        }
        lockedMainInstanceRef.current = { id: incomingInstanceId, lastSeenAtMs: now };

        setMainDisplayState(msg.payload);

        const incomingSectionId = msg.payload.activeSectionId;
        if (!incomingSectionId) return;

        const prevMainSection = lastObservedMainSectionRef.current;
        const userRecentlyChangedInRemote = now - lastRemoteUserSectionAtRef.current < 3000;
        const isInitialSync = prevMainSection === null;
        const mainActuallyChangedSection =
          prevMainSection !== null && prevMainSection !== incomingSectionId;

        lastObservedMainSectionRef.current = incomingSectionId;

        if (!userRecentlyChangedInRemote && (isInitialSync || mainActuallyChangedSection)) {
          setActiveSectionId((curr) => (curr === incomingSectionId ? curr : incomingSectionId));
        } else if (userRecentlyChangedInRemote && mainActuallyChangedSection) {
          // Clear guard once Main acknowledges the matching section change
          lastRemoteUserSectionAtRef.current = 0;
        }
      });
      const pingId = window.setInterval(() => {
        postRemoteMessage({ type: 'REMOTE_PING' });
      }, 4000);
      return () => {
        unsub();
        window.clearInterval(pingId);
      };
    }

    const unsub = subscribeRemoteMessages((msg) => {
      const h = remoteHandlersRef.current;
      switch (msg.type) {
        case 'REMOTE_PING':
          postRemoteMessage({ type: 'MAIN_STATE', payload: h.buildMainSnapshot() });
          break;
        case 'CMD_SET_SECTION':
          setActiveSectionId(msg.sectionId);
          break;
        case 'CMD_SET_PROJECTOR':
          setProjectorOpen(msg.open);
          break;
        case 'CMD_SET_PROJECTOR_MODE':
          setProjectorMode(msg.mode);
          setProjectorOpen(true);
          break;
        case 'CMD_SPOTLIGHT_SPIN':
          setProjectorOpen(true);
          h.handleSpotlightSpin();
          break;
        case 'CMD_SPOTLIGHT_CLEAR':
          h.handleClearSpotlight();
          break;
        case 'CMD_TIMER_START':
          setProjectorOpen(true);
          h.handleStartTimer(msg.seconds);
          break;
        case 'CMD_TIMER_TOGGLE':
          h.handleToggleTimer();
          break;
        case 'CMD_TIMER_ADD_MIN':
          h.handleAddTimerMinute();
          break;
        case 'CMD_TIMER_RESET':
          h.handleResetTimer();
          break;
        case 'CMD_TIMER_CLOSE':
          h.handleCloseTimer();
          break;
        case 'CMD_PLAY_SOUND': {
          stopAllBoardSounds();
          if (playingSoundTimerRef.current) {
            window.clearTimeout(playingSoundTimerRef.current);
            playingSoundTimerRef.current = null;
          }

          if (msg.buttonId) {
            setPlayingSoundId(msg.buttonId);
          }

          if (msg.visualOnly) {
            if (msg.buttonId) {
              playingSoundTimerRef.current = window.setTimeout(() => {
                setPlayingSoundId((curr) => (curr === msg.buttonId ? null : curr));
              }, 1400);
            }
            break;
          }

          const sendAck = (status: 'started' | 'failed', reason?: 'autoplay' | 'error') => {
            if (!msg.requestId) return;
            postRemoteMessage({
              type: 'CMD_SOUND_ACK',
              requestId: msg.requestId,
              status,
              reason,
            });
          };

          const clearHighlight = () => {
            if (msg.buttonId) {
              setPlayingSoundId((curr) => (curr === msg.buttonId ? null : curr));
            }
          };

          if (msg.kind === 'builtin') {
            const started = playBuiltinSound(msg.source as BuiltinSoundPreset);
            if (started) {
              sendAck('started');
              if (msg.buttonId) {
                playingSoundTimerRef.current = window.setTimeout(clearHighlight, 1400);
              }
            } else {
              clearHighlight();
              sendAck('failed', 'autoplay');
            }
          } else if (msg.kind === 'local_file') {
            sendAck('started');
            const tokenBeforeLoad = getActivePlayToken();
            void getLocalSoundObjectUrl(msg.source).then((objUrl) => {
              if (getActivePlayToken() !== tokenBeforeLoad) return;
              if (!objUrl) {
                clearHighlight();
                sendAck('failed', 'error');
                h.showToast(`Could not load "${msg.label}" from browser storage.`, 'error');
                return;
              }
              void playAudioSrc(objUrl, clearHighlight).catch((err) => {
                clearHighlight();
                const isAutoplay = err instanceof DOMException && err.name === 'NotAllowedError';
                sendAck('failed', isAutoplay ? 'autoplay' : 'error');
                if (!isAutoplay) {
                  h.showToast(`Could not play "${msg.label}".`, 'error');
                }
              });
            });
          } else {
            sendAck('started');
            void playAudioSrc(msg.source, clearHighlight).catch((err) => {
              clearHighlight();
              const isAutoplay = err instanceof DOMException && err.name === 'NotAllowedError';
              sendAck('failed', isAutoplay ? 'autoplay' : 'error');
              if (!isAutoplay) {
                h.showToast(`Could not play "${msg.label}" audio link.`, 'error');
              }
            });
          }
          break;
        }
        case 'CMD_STOP_SOUNDS':
          stopAllBoardSounds();
          if (playingSoundTimerRef.current) {
            window.clearTimeout(playingSoundTimerRef.current);
            playingSoundTimerRef.current = null;
          }
          setPlayingSoundId(null);
          break;
      }
    });

    return unsub;
  }, [isAuthorized, classroomExists, isRemoteMode]);

  // Broadcast live main display state whenever it changes (plus 4s heartbeat)
  useEffect(() => {
    if (!isAuthorized || !classroomExists || isRemoteMode) return;
    postRemoteMessage({ type: 'MAIN_STATE', payload: buildMainSnapshot() });
    const heartbeat = window.setInterval(() => {
      postRemoteMessage({ type: 'MAIN_STATE', payload: buildMainSnapshot() });
    }, 4000);
    return () => window.clearInterval(heartbeat);
  }, [isAuthorized, classroomExists, isRemoteMode, buildMainSnapshot]);

  const handleOpenRemoteWindow = () => {
    unlockAudioOnGesture();
    setMainAudioReady(true);
    const url = getRemoteWindowUrl();
    const popup = window.open(
      url,
      'chuh_tiger_remote',
      'popup=yes,width=540,height=860,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes',
    );
    if (!popup || popup.closed) {
      setRemoteFallbackUrl(url);
      return;
    }
    registerRemoteTargetWindow(popup);
    popup.focus();
    showToast('Opened Primary Screen Remote! Drag it onto your primary monitor.');
  };

  if (!isAuthorized) {
    return <AuthGate user={user} authLoading={authLoading} />;
  }

  // Handlers
  const handleInitializeDefault = async () => {
    setIsInitializing(true);
    try {
      await seedDefaultClassroom(teacherEmail, false);
      showToast('Initialized CHUH classroom periods & rosters!');
    } finally {
      setIsInitializing(false);
    }
  };

  const handleImportBackupFile = async (file: File) => {
    setIsInitializing(true);
    try {
      const text = await file.text();
      let candidate: Record<string, unknown> | null = null;
      if (text.trim().startsWith('{')) {
        const parsed = JSON.parse(text) as { state?: Record<string, unknown> };
        candidate = parsed.state || parsed;
      } else {
        const match = text.match(/const embeddedInitialState\s*=\s*(\{[\s\S]*?\});/);
        if (match && match[1]) {
          candidate = JSON.parse(match[1]) as Record<string, unknown>;
        }
      }
      if (!candidate) {
        showToast('No saved classroom backup found in that file.', 'error');
        return;
      }
      const count = await importLegacyBackupIntoFirestore(candidate, teacherEmail);
      showToast(`Imported ${count} students and pass counts into shared cloud sync!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to import backup file.', 'error');
    } finally {
      setIsInitializing(false);
    }
  };

  const handleGenerateGroups = async () => {
    if (!activeSection) return;
    const presentStudents = students.filter((s) => s.present);
    if (presentStudents.length === 0) {
      showToast('No present students to group! Check attendance in Roster tab.', 'error');
      return;
    }

    playShuffleSound();

    const shuffled = [...presentStudents];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const targetSize = Math.max(1, config.targetGroupSize);
    const numGroups = config.forceExactGroupCount
      ? Math.max(1, config.targetGroupCount)
      : Math.min(12, Math.max(1, Math.ceil(shuffled.length / targetSize)));

    const groups: GroupItem[] = Array.from({ length: numGroups }, (_, idx) => {
      const colorKey = COLOR_PALETTE_ORDER[idx % COLOR_PALETTE_ORDER.length];
      const colorObj = COLOR_DEFINITIONS[colorKey];
      return {
        id: `group_${Date.now()}_${idx}`,
        name: `${colorObj.name} Group`,
        colorKey,
        studentIds: [],
      };
    });

    if (config.remainderStrategy === 'extra' && !config.forceExactGroupCount) {
      shuffled.forEach((st, idx) => {
        const gIdx = Math.floor(idx / targetSize);
        if (groups[gIdx]) groups[gIdx].studentIds.push(st.id);
      });
    } else {
      const overflow: StudentRecord[] = [];
      shuffled.forEach((st) => {
        const available = groups.find((g) => g.studentIds.length < targetSize);
        if (available) available.studentIds.push(st.id);
        else overflow.push(st);
      });
      overflow.forEach((st, idx) => {
        groups[idx % groups.length].studentIds.push(st.id);
      });
    }

    await saveGeneratedGroups(activeSection.id, groups, teacherEmail);
    void confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.7 },
      colors: ['#facc15', '#ffffff', '#eab308'],
    });
    showToast(`Generated ${groups.length} color groups!`);
  };

  const handleUpdateGroups = async (nextGroups: GroupItem[]) => {
    if (!activeSection) return;
    await saveGeneratedGroups(activeSection.id, nextGroups, teacherEmail);
  };

  const handleUsePass = async (student: StudentRecord) => {
    if (!activeSection) return;
    if (student.noPass) {
      showToast(`${student.name} is on the No Pass list.`, 'error');
      return;
    }
    await useStudentPass(activeSection.id, student, config.activeQuarter, teacherEmail);
    showToast(`Issued ${config.activeQuarter} pass to ${student.name}`);
  };

  const handleToggleNoPass = async (student: StudentRecord) => {
    if (!activeSection) return;
    const nextNoPass = !student.noPass;
    await toggleStudentNoPass(activeSection.id, student, nextNoPass, teacherEmail);
    showToast(
      nextNoPass
        ? `Added ${student.name} to the No Pass list`
        : `Removed ${student.name} from the No Pass list`,
    );
  };

  const handleUpdatePassLight = async (nextStatus: PassLightStatus) => {
    if (config.passLightStatus === nextStatus) return;
    await updatePassLightStatus(nextStatus, teacherEmail);
    const meta = PASS_LIGHT_META[nextStatus];
    showToast(`${meta.label}: ${meta.description}`);
  };

  const handlePlaySoundButton = async (btn: SoundButton) => {
    stopAllBoardSounds();
    if (playingSoundTimerRef.current) {
      window.clearTimeout(playingSoundTimerRef.current);
      playingSoundTimerRef.current = null;
    }

    setPlayingSoundId(btn.id);
    const clearHighlight = () => {
      setPlayingSoundId((curr) => (curr === btn.id ? null : curr));
    };

    if (btn.kind === 'builtin') {
      playBuiltinSound(btn.source as BuiltinSoundPreset);
      playingSoundTimerRef.current = window.setTimeout(clearHighlight, 1400);
      return;
    }

    if (btn.kind === 'audio_url') {
      try {
        await playAudioSrc(btn.source, clearHighlight);
      } catch {
        clearHighlight();
        showToast(`Could not play "${btn.label}" — check link or browser audio.`, 'error');
      }
      return;
    }

    if (btn.kind === 'local_file') {
      const tokenBeforeLoad = getActivePlayToken();
      const objUrl = await getLocalSoundObjectUrl(btn.source);
      if (getActivePlayToken() !== tokenBeforeLoad) return;
      if (!objUrl) {
        clearHighlight();
        showToast(`Could not load "${btn.label}" from browser storage.`, 'error');
        return;
      }
      try {
        await playAudioSrc(objUrl, clearHighlight);
      } catch {
        clearHighlight();
        showToast(`Could not play "${btn.label}".`, 'error');
      }
    }
  };

  const handleStopAllSounds = () => {
    stopAllBoardSounds();
    if (playingSoundTimerRef.current) {
      window.clearTimeout(playingSoundTimerRef.current);
      playingSoundTimerRef.current = null;
    }
    setPlayingSoundId(null);
    postRemoteMessage({ type: 'CMD_STOP_SOUNDS' });
  };

  const handleToggleQueue = async (student: StudentRecord) => {
    if (!activeSection) return;
    if (student.queuedAtMs !== null) {
      await setStudentRestroomQueue(activeSection.id, student.id, null, teacherEmail);
      showToast(`Removed ${student.name} from the restroom line`);
      return;
    }
    if (student.noPass) {
      showToast(`${student.name} is on the No Pass list.`, 'error');
      return;
    }
    if (student.isCurrentlyOut) {
      showToast(`${student.name} is already out to the restroom.`, 'error');
      return;
    }
    const maxQueuedAt = queuedStudents.reduce(
      (max, st) => Math.max(max, st.queuedAtMs ?? 0),
      0,
    );
    const nextTs = Math.max(Date.now(), maxQueuedAt + 1);
    await setStudentRestroomQueue(activeSection.id, student.id, nextTs, teacherEmail);
    showToast(`Added ${student.name} to the restroom line`);
  };

  const handleMoveQueueItem = async (index: number, direction: 'up' | 'down') => {
    if (!activeSection) return;
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= queuedStudents.length) return;
    await swapStudentQueueOrder(
      activeSection.id,
      queuedStudents[index],
      queuedStudents[targetIdx],
      teacherEmail,
    );
  };

  const handleClearQueue = async () => {
    if (!activeSection || queuedStudents.length === 0) return;
    await clearSectionRestroomQueue(activeSection.id, queuedStudents, teacherEmail);
    showToast('Cleared restroom waitlist');
  };

  const handleMarkReturned = async (student: StudentRecord) => {
    if (!activeSection) return;
    const durationSec = await markStudentReturned(
      activeSection.id,
      student,
      config.activeQuarter,
      teacherEmail,
    );
    showToast(`${student.name} returned (${formatDurationFromSeconds(durationSec)})`);
  };

  const handleRefundPass = async (student: StudentRecord) => {
    if (!activeSection) return;
    await refundStudentPass(activeSection.id, student, config.activeQuarter, teacherEmail);
    showToast(`Refunded 1 pass to ${student.name}`);
  };

  const handleResetQuarter = () => {
    if (!activeSection) return;
    setConfirmDialog({
      title: `Reset ${config.activeQuarter} Restroom Passes?`,
      message: `This will restore all students in "${activeSection.name}" back to 4 passes for ${config.activeQuarter} and clear any active restroom status.`,
      onConfirm: () => {
        setConfirmDialog(null);
        void resetQuarterPassesForSection(
          activeSection.id,
          students,
          config.activeQuarter,
          teacherEmail,
        ).then(() => showToast(`Reset ${config.activeQuarter} passes for ${activeSection.name}`));
      },
    });
  };

  const handleAddChecklistItems = async (texts: string[]) => {
    if (!activeSection || texts.length === 0) return;
    const maxOrder = checklistItems.reduce((max, item) => Math.max(max, item.order), -1);
    const count = await addChecklistItemsToSection(
      activeSection.id,
      texts,
      maxOrder + 1,
      teacherEmail,
    );
    if (count > 0) {
      showToast(
        count === 1
          ? `Added item to ${activeSection.name} checklist`
          : `Added ${count} clean bullet items to ${activeSection.name}`,
      );
    }
  };

  const handleToggleChecklistItem = async (item: ChecklistItem) => {
    if (!activeSection) return;
    await toggleChecklistItem(activeSection.id, item.id, !item.completed, teacherEmail);
  };

  const handleEditChecklistItem = async (item: ChecklistItem, nextText: string) => {
    if (!activeSection) return;
    await updateChecklistItemText(activeSection.id, item.id, nextText, teacherEmail);
    showToast('Updated checklist item');
  };

  const handleMoveChecklistItem = async (index: number, direction: 'up' | 'down') => {
    if (!activeSection) return;
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= checklistItems.length) return;
    await swapChecklistItemOrder(
      activeSection.id,
      checklistItems[index],
      checklistItems[targetIdx],
      teacherEmail,
    );
  };

  const handleDeleteChecklistItem = async (item: ChecklistItem) => {
    if (!activeSection) return;
    await deleteChecklistItem(activeSection.id, item.id);
    showToast('Removed checklist item');
  };

  const handleUncheckAllChecklist = async () => {
    if (!activeSection) return;
    await setAllChecklistItemsCompleted(activeSection.id, checklistItems, false, teacherEmail);
    showToast(`Unchecked all items for ${activeSection.name}`);
  };

  const handleClearCompletedChecklist = async () => {
    if (!activeSection) return;
    const doneItems = checklistItems.filter((item) => item.completed);
    if (doneItems.length === 0) return;
    await deleteChecklistItems(activeSection.id, doneItems);
    showToast(`Cleared ${doneItems.length} completed item${doneItems.length === 1 ? '' : 's'}`);
  };

  const handleClearAllChecklist = () => {
    if (!activeSection || checklistItems.length === 0) return;
    setConfirmDialog({
      title: 'Clear Class Checklist?',
      message: `Remove all ${checklistItems.length} checklist items from "${activeSection.name}"?`,
      onConfirm: () => {
        setConfirmDialog(null);
        void deleteChecklistItems(activeSection.id, checklistItems).then(() =>
          showToast(`Cleared checklist for ${activeSection.name}`),
        );
      },
    });
  };

  const handleSaveICanStatement = async (nextStatement: string) => {
    if (!activeSection) return;
    const trimmed = nextStatement.trim().slice(0, 600);
    const current = (activeSection.iCanStatement || '').trim();
    if (trimmed === current) return;
    await updateSectionICanStatement(activeSection.id, trimmed, teacherEmail);
    showToast(
      trimmed
        ? `Saved "I Can" statement for ${activeSection.name}`
        : `Cleared "I Can" statement for ${activeSection.name}`,
    );
  };

  const handleSaveAssignmentDocUrl = async (nextUrl: string) => {
    if (!activeSection) return;
    const trimmed = nextUrl.trim();
    const parsed = trimmed ? parseGoogleDocLink(trimmed) : null;
    if (trimmed && !parsed) {
      throw new Error('Please paste a valid Google Docs, Slides, Sheets, or Drive link.');
    }
    const normalized = parsed ? parsed.canonicalUrl : '';
    const current = (activeSection.assignmentDocUrl || '').trim();
    if (normalized === current) return;
    await updateSectionAssignmentDocUrl(activeSection.id, normalized, teacherEmail);
    showToast(
      normalized
        ? `Added ${parsed?.docTypeLabel || 'Google Doc'} preview for ${activeSection.name}`
        : `Removed assignment preview for ${activeSection.name}`,
    );
  };

  const handleCopyChecklistBetweenSections = async (
    sourceSectionId: string,
    targetSectionIds: string[],
    itemsToCopy: ChecklistItem[],
    options: { replaceExisting: boolean; resetCompleted: boolean; copyICan?: boolean },
  ) => {
    const cleanTargets = targetSectionIds.filter((id) => id && id !== sourceSectionId);
    if (cleanTargets.length === 0 || itemsToCopy.length === 0) return;
    const sourceSec = sections.find((s) => s.id === sourceSectionId);
    const iCanStatementToCopy =
      options.copyICan && sourceSec?.iCanStatement?.trim()
        ? sourceSec.iCanStatement.trim()
        : undefined;
    const updatedCount = await copyChecklistToSections(
      cleanTargets,
      itemsToCopy,
      {
        replaceExisting: options.replaceExisting,
        resetCompleted: options.resetCompleted,
        iCanStatementToCopy,
      },
      teacherEmail,
    );
    const sourceName = sourceSec?.name || 'selected period';
    showToast(
      `Copied ${itemsToCopy.length} ${itemsToCopy.length === 1 ? 'item' : 'items'} from ${sourceName} to ${updatedCount} ${updatedCount === 1 ? 'period' : 'periods'}!`,
    );
  };

  const handleExportFullYearCSV = async () => {
    try {
      let csv =
        'Class Period,Student Name,Q1 Used,Q1 Left,Q2 Used,Q2 Left,Q3 Used,Q3 Left,Q4 Used,Q4 Left,Total Used\n';
      for (const sec of sections) {
        const snap = await getDocs(
          query(
            collection(db, 'classrooms', CLASSROOM_ID, 'sections', sec.id, 'students'),
            orderBy('order', 'asc'),
            limit(200),
          ),
        );
        snap.docs.forEach((d) => {
          const s = d.data();
          const q1T = Number(s.q1Total ?? 4),
            q1U = Number(s.q1Used ?? 0);
          const q2T = Number(s.q2Total ?? 4),
            q2U = Number(s.q2Used ?? 0);
          const q3T = Number(s.q3Total ?? 4),
            q3U = Number(s.q3Used ?? 0);
          const q4T = Number(s.q4Total ?? 4),
            q4U = Number(s.q4Used ?? 0);
          const totalUsed = q1U + q2U + q3U + q4U;
          csv += `"${sec.name.replace(/"/g, '""')}","${String(s.name || '').replace(/"/g, '""')}",${q1U},${Math.max(0, q1T - q1U)},${q2U},${Math.max(0, q2T - q2U)},${q3U},${Math.max(0, q3T - q3U)},${q4U},${Math.max(0, q4T - q4U)},${totalUsed}\n`;
        });
      }
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CHUH_Restroom_Passes_FullYear_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported Full-Year Q1–Q4 CSV!');
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `classrooms/${CLASSROOM_ID}/sections`);
    }
  };

  const handleDownloadJSONBackup = async () => {
    try {
      const exportedSections = [];
      for (const sec of sections) {
        const snap = await getDocs(
          query(
            collection(db, 'classrooms', CLASSROOM_ID, 'sections', sec.id, 'students'),
            orderBy('order', 'asc'),
            limit(200),
          ),
        );
        const roster = snap.docs.map((d) => d.data());
        exportedSections.push({
          id: sec.id,
          name: sec.name,
          generatedGroups: sec.generatedGroups,
          roster,
        });
      }
      const payload = {
        exportedAt: new Date().toISOString(),
        app: 'CHUH Tiger Classroom Assistant',
        state: {
          activeQuarter: config.activeQuarter,
          settings: {
            targetGroupSize: config.targetGroupSize,
            targetGroupCount: config.targetGroupCount,
            remainderStrategy: config.remainderStrategy,
            forceExactGroupCount: config.forceExactGroupCount,
          },
          sections: exportedSections,
        },
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CHUH_Tiger_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded classroom backup (.json)');
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `classrooms/${CLASSROOM_ID}/sections`);
    }
  };

  const historyStudent = historyStudentId
    ? students.find((s) => s.id === historyStudentId) || null
    : null;

  // Loading state while Firestore resolves
  if (!classroomLoaded) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-6">
        <div className="bg-neutral-950 border border-yellow-400/30 rounded-2xl px-8 py-6 text-center space-y-3">
          <img
            src="./assets/aistudio/images_8270e23a.jpg"
            alt="Heights Tigers logo"
            className="w-12 h-12 rounded-full object-cover bg-white ring-2 ring-yellow-400 mx-auto"
          />
          <p className="text-sm font-semibold text-neutral-300">Loading shared classroom...</p>
        </div>
      </div>
    );
  }

  // First-time classroom setup (explicit user action to seed or import Google Site backup)
  if (!classroomExists) {
    return (
      <div className="min-h-screen bg-black text-neutral-100 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-lg w-full bg-neutral-950 border border-yellow-400/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="./assets/aistudio/images_8270e23a.jpg"
                alt="Heights Tigers logo"
                className="w-12 h-12 rounded-full object-cover bg-white ring-2 ring-yellow-400 shrink-0"
              />
              <div>
                <p className="text-xs font-bold text-yellow-400">Welcome, {user?.email}</p>
                <h1 className="text-xl font-black text-white">Initialize Shared Classroom</h1>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-xs font-bold rounded-xl border border-neutral-700"
            >
              Sign Out
            </button>
          </div>

          <p className="text-sm text-neutral-300 leading-relaxed">
            Your shared database is ready for both <span className="font-mono text-white">ky_baker@chuh.org</span>{' '}
            and <span className="font-mono text-white">j_kravitz@chuh.org</span>. Load your preloaded
            schedule (Periods 2, 3, 5, 6, 8) or import a backup from your previous Google Site.
          </p>

          <input
            ref={initImportInputRef}
            type="file"
            accept=".json,.html,.htm"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportBackupFile(f);
              e.target.value = '';
            }}
          />

          <div className="space-y-3">
            <button
              type="button"
              disabled={isInitializing}
              onClick={() => void handleInitializeDefault()}
              className="w-full py-3 px-5 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 disabled:opacity-60 text-black font-black text-sm rounded-xl shadow-lg transition-all"
            >
              {isInitializing
                ? 'Setting up shared rosters...'
                : 'Load Preloaded Schedule (Periods 2, 3, 5, 6, 8)'}
            </button>

            <button
              type="button"
              disabled={isInitializing}
              onClick={() => initImportInputRef.current?.click()}
              className="w-full py-3 px-5 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 text-yellow-300 font-extrabold text-sm rounded-xl border border-yellow-400/35 flex items-center justify-center gap-2 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Import Existing Google Site Backup (.json / .html)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isRemoteMode) {
    return (
      <RemoteControlView
        userEmail={user?.email || ''}
        onSignOut={() => void signOut(auth)}
        sections={sections}
        activeSection={activeSection}
        onSelectSection={(id) => {
          lastRemoteUserSectionAtRef.current = Date.now();
          if (lastObservedMainSectionRef.current === null) {
            lastObservedMainSectionRef.current = id;
          }
          setActiveSectionId(id);
          const nextSec = sections.find((s) => s.id === id);
          if (nextSec) showToast(`Switched class to "${nextSec.name}"`);
        }}
        students={students}
        config={config}
        nowMs={nowMs}
        mainState={mainDisplayState}
        onSendCommand={(cmd: RemoteMessage) => postRemoteMessage(cmd)}
        onUpdatePassLight={(status) => void handleUpdatePassLight(status)}
        onGenerateGroups={() => void handleGenerateGroups()}
        onUpdateSettings={(patch) => void updateClassroomSettings(patch, teacherEmail)}
        onUsePass={(s) => void handleUsePass(s)}
        onMarkReturned={(s) => void handleMarkReturned(s)}
        onToggleNoPass={(s) => void handleToggleNoPass(s)}
        onToggleQueue={(s) => void handleToggleQueue(s)}
        onMoveQueueItem={(idx, dir) => void handleMoveQueueItem(idx, dir)}
        onClearQueue={() => void handleClearQueue()}
        soundButtons={allSoundButtons}
        checklistItems={checklistItems}
        onToggleChecklistItem={(item) => void handleToggleChecklistItem(item)}
        onAddChecklistItems={(texts) => void handleAddChecklistItems(texts)}
        onUncheckAllChecklist={() => void handleUncheckAllChecklist()}
        toast={toast}
        onToast={showToast}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-black text-neutral-100">
      <div className="flex-1 flex flex-col max-w-[1520px] w-full mx-auto p-3 sm:p-5 lg:px-8 lg:py-5 space-y-4">
        {/* Top Header */}
        <header className="bg-neutral-950 border border-yellow-400/40 rounded-3xl p-4 sm:px-6 sm:py-4 shadow-2xl flex flex-col xl:flex-row xl:items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-4">
            <img
              src="./assets/aistudio/images_8270e23a.jpg"
              alt="Heights Tigers logo"
              className="w-14 h-14 rounded-full object-cover bg-white ring-2 ring-yellow-400 shadow-lg shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
                <span className="font-bold text-yellow-400">Heights High Tigers</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-300 font-semibold">Live Cloud Sync</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono truncate">{user?.email}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-0.5">
                CHUH <span className="text-yellow-400">Tiger</span> Classroom Assistant
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2 sm:gap-3">
            <div className="min-w-[200px] sm:min-w-[230px] flex-1 sm:flex-initial">
              <label
                htmlFor="sectionSelect"
                className="block text-[11px] font-bold text-yellow-400/90 mb-1"
              >
                Active Class Period
              </label>
              <div className="relative">
                <select
                  id="sectionSelect"
                  value={activeSection?.id || ''}
                  onChange={(e) => {
                    setActiveSectionId(e.target.value);
                    const nextSec = sections.find((s) => s.id === e.target.value);
                    if (nextSec) showToast(`Switched class to "${nextSec.name}"`);
                  }}
                  className="w-full appearance-none bg-black border border-yellow-400/45 text-yellow-300 font-extrabold text-sm rounded-xl px-3.5 py-2.5 pr-8 focus:ring-2 focus:ring-yellow-400 focus:outline-none cursor-pointer"
                >
                  {sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-yellow-400 pointer-events-none absolute right-2.5 top-3" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Restroom Pass Light"
                className="flex items-center gap-1 bg-black border border-neutral-800 rounded-xl p-1"
              >
                {PASS_LIGHT_ORDER.map((light) => {
                  const isActive = config.passLightStatus === light;
                  const meta = PASS_LIGHT_META[light];
                  const activeClasses =
                    light === 'green'
                      ? 'bg-emerald-400 text-black'
                      : light === 'yellow'
                        ? 'bg-yellow-400 text-black'
                        : 'bg-rose-500 text-white';
                  const dotClasses =
                    light === 'green'
                      ? 'bg-emerald-400'
                      : light === 'yellow'
                        ? 'bg-yellow-400'
                        : 'bg-rose-500';
                  return (
                    <button
                      key={light}
                      type="button"
                      onClick={() => void handleUpdatePassLight(light)}
                      title={`${meta.label}: ${meta.description}`}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all whitespace-nowrap ${
                        isActive
                          ? `${activeClasses} shadow-sm`
                          : 'text-neutral-300 hover:text-white'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-2.5 h-2.5 rounded-full ${
                          isActive ? 'bg-black/75' : dotClasses
                        }`}
                      />
                      <span>{meta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="px-3.5 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-xs sm:text-sm rounded-xl border border-yellow-400/35 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>Pick Student</span>
              </button>

              <button
                type="button"
                onClick={handleOpenRemoteWindow}
                title="Open a pop-out control window for your primary screen"
                className="px-3.5 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-emerald-300 font-extrabold text-xs sm:text-sm rounded-xl border border-emerald-500/40 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Pop-Out Remote</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProjectorMode(
                    activeTab === 'restroom'
                      ? 'restroom'
                      : activeTab === 'checklist'
                        ? 'checklist'
                        : activeTab === 'soundboard'
                          ? 'soundboard'
                          : 'groups',
                  );
                  setProjectorOpen(true);
                }}
                className="px-4 py-2.5 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-extrabold text-xs sm:text-sm rounded-xl shadow-lg flex items-center gap-1.5 transition-all whitespace-nowrap"
              >
                <MonitorPlay className="w-4 h-4" />
                <span>Projector View</span>
              </button>

              <button
                type="button"
                onClick={() => void signOut(auth)}
                title="Sign out"
                className="px-3 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-bold text-xs sm:text-sm rounded-xl border border-neutral-700 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Live Restroom Banner across all tabs */}
        <LiveRestroomBanner
          outStudents={outStudents}
          nowMs={nowMs}
          onMarkReturned={(s) => void handleMarkReturned(s)}
        />

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-2 border-b border-neutral-800 pb-2.5 overflow-x-auto no-print">
          {(
            [
              { id: 'groups', label: '🎨 Color Groups' },
              { id: 'soundboard', label: '🔊 Soundboard' },
              {
                id: 'restroom',
                label: `🚻 Restroom Tracker (${config.activeQuarter})`,
                count: outStudents.length,
              },
              {
                id: 'checklist',
                label: '✅ Checklist',
                count: checklistItems.filter((item) => !item.completed).length,
              },
              { id: 'roster', label: '📋 Class Roster' },
              { id: 'settings', label: '⚙️ Group Rules & Class Manager' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-5 py-3 text-base sm:text-lg rounded-xl transition-all flex items-center gap-2.5 whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-yellow-400 text-black font-black shadow-md'
                  : 'font-extrabold text-neutral-300 hover:text-yellow-300'
              }`}
            >
              <span>{tab.label}</span>
              {'count' in tab && tab.count > 0 && (
                <span
                  className={`px-2.5 py-0.5 text-xs font-black font-mono tabular-nums rounded-full ${
                    activeTab === tab.id ? 'bg-black text-yellow-300' : 'bg-yellow-400 text-black'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Active Tab Content */}
        <main>
          {activeTab === 'groups' && (
            <ColorGroupsTab
              section={activeSection}
              students={students}
              onGenerateGroups={() => void handleGenerateGroups()}
              onUpdateGroups={(next) => void handleUpdateGroups(next)}
              onToast={showToast}
            />
          )}

          {activeTab === 'soundboard' && (
            <SoundboardTab
              favoriteButtons={visibleFavoriteSoundButtons}
              hiddenFavoritesCount={
                FAVORITE_MYINSTANTS_BUTTONS.length - visibleFavoriteSoundButtons.length
              }
              onHideFavorite={(id) => {
                setHiddenFavoriteSoundIds((prev) =>
                  prev.includes(id) ? prev : [...prev, id],
                );
                showToast('Removed button from Soundboard');
              }}
              onUnhideFavorite={(id) => {
                setHiddenFavoriteSoundIds((prev) => prev.filter((x) => x !== id));
                showToast('Added sound button to Soundboard!');
              }}
              onRestoreFavorites={() => {
                setHiddenFavoriteSoundIds([]);
                showToast('Restored all 19 favorite sound buttons!');
              }}
              cloudButtons={upgradedCloudSoundButtons}
              localButtons={localSoundButtons}
              onAddCloudButton={async (input) => {
                const maxOrder = cloudSoundButtons.reduce(
                  (max, btn) => Math.max(max, Number.isFinite(btn.order) ? btn.order : 0),
                  -1,
                );
                const created = await addSoundButton(
                  { ...input, order: Math.min(500, maxOrder + 1) },
                  teacherEmail,
                );
                showToast(`Added "${created.label}" to Soundboard!`);
              }}
              onDeleteCloudButton={async (id) => {
                await deleteSoundButton(id);
                showToast('Removed button from Soundboard');
              }}
              onAddLocalClip={async (input) => {
                const maxOrder = localSoundButtons.reduce(
                  (max, btn) => Math.max(max, Number.isFinite(btn.order) ? btn.order : 0),
                  -1,
                );
                const saved = await saveLocalSoundClip({
                  ...input,
                  order: maxOrder + 1,
                });
                setLocalSoundButtons((prev) => [...prev, saved]);
                showToast(`Saved "${saved.label}" clip to Soundboard!`);
              }}
              onDeleteLocalClip={async (id) => {
                await deleteLocalSoundClip(id);
                setLocalSoundButtons((prev) => prev.filter((b) => b.id !== id));
                showToast('Removed audio clip');
              }}
              onPlayButton={(btn) => void handlePlaySoundButton(btn)}
              onStopAll={handleStopAllSounds}
              playingId={playingSoundId}
              onToast={showToast}
            />
          )}

          {activeTab === 'restroom' && (
            <RestroomTrackerTab
              section={activeSection}
              students={students}
              passLogs={passLogs}
              activeQuarter={config.activeQuarter}
              passLightStatus={config.passLightStatus}
              nowMs={nowMs}
              onSwitchQuarter={(q) =>
                void updateClassroomQuarter(q, teacherEmail).then(() =>
                  showToast(`Switched Restroom Tracker to ${q}`),
                )
              }
              onUpdatePassLight={(status) => void handleUpdatePassLight(status)}
              onUsePass={(s) => void handleUsePass(s)}
              onMarkReturned={(s) => void handleMarkReturned(s)}
              onRefundPass={(s) => void handleRefundPass(s)}
              onToggleNoPass={(s) => void handleToggleNoPass(s)}
              onToggleQueue={(s) => void handleToggleQueue(s)}
              onMoveQueueItem={(idx, dir) => void handleMoveQueueItem(idx, dir)}
              onClearQueue={() => void handleClearQueue()}
              onResetQuarter={handleResetQuarter}
              onOpenHistory={(s) => setHistoryStudentId(s.id)}
              onExportFullYearCSV={() => void handleExportFullYearCSV()}
              onToast={showToast}
            />
          )}

          {activeTab === 'checklist' && (
            <ChecklistTab
              section={activeSection}
              sections={sections}
              items={checklistItems}
              onAddItems={handleAddChecklistItems}
              onToggleItem={handleToggleChecklistItem}
              onEditItem={handleEditChecklistItem}
              onMoveItem={handleMoveChecklistItem}
              onDeleteItem={handleDeleteChecklistItem}
              onUncheckAll={handleUncheckAllChecklist}
              onClearCompleted={handleClearCompletedChecklist}
              onClearAll={handleClearAllChecklist}
              onSaveICanStatement={handleSaveICanStatement}
              onSaveAssignmentDocUrl={handleSaveAssignmentDocUrl}
              onLoadSectionChecklist={getSectionChecklistItems}
              onCopyChecklistBetweenSections={handleCopyChecklistBetweenSections}
              onOpenProjector={() => {
                setProjectorMode('checklist');
                setProjectorOpen(true);
              }}
            />
          )}

          {activeTab === 'roster' && (
            <RosterTab
              section={activeSection}
              students={students}
              onAddStudents={(names) => {
                if (!activeSection) return;
                void addStudentsToSection(
                  activeSection.id,
                  names,
                  students.length,
                  teacherEmail,
                ).then(() =>
                  showToast(
                    names.length === 1
                      ? `Added ${names[0]} to ${activeSection.name}`
                      : `Imported ${names.length} students into ${activeSection.name}`,
                  ),
                );
              }}
              onToggleAttendance={(s) => {
                if (!activeSection) return;
                void toggleStudentAttendance(activeSection.id, s.id, !s.present, teacherEmail);
              }}
              onToggleNoPass={(s) => void handleToggleNoPass(s)}
              onDeleteStudent={(s) => {
                if (!activeSection) return;
                void deleteStudentFromSection(activeSection.id, s.id).then(() =>
                  showToast(`Removed ${s.name} from roster`),
                );
              }}
              onClearRoster={() => {
                if (!activeSection || students.length === 0) return;
                setConfirmDialog({
                  title: 'Clear Active Roster?',
                  message: `Remove all ${students.length} students from "${activeSection.name}"?`,
                  onConfirm: () => {
                    setConfirmDialog(null);
                    void clearSectionRoster(activeSection.id, teacherEmail).then(() =>
                      showToast(`Cleared roster for ${activeSection.name}`),
                    );
                  },
                });
              }}
              onToast={showToast}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              config={config}
              sections={sections}
              onUpdateSettings={(patch) => void updateClassroomSettings(patch, teacherEmail)}
              onCreateSection={(name) =>
                void createSection(name, sections.length, teacherEmail).then((newId) => {
                  setActiveSectionId(newId);
                  showToast(`Added class "${name}"`);
                })
              }
              onOpenRenameSection={(sec) => setEditingSection(sec)}
              onDeleteSection={(sec) => {
                if (sections.length <= 1) {
                  showToast('You must keep at least one class period!', 'error');
                  return;
                }
                setConfirmDialog({
                  title: 'Delete Class Section?',
                  message: `Are you sure you want to delete "${sec.name}" and its roster?`,
                  onConfirm: () => {
                    setConfirmDialog(null);
                    void deleteSectionWithChildren(sec.id).then(() =>
                      showToast('Class section removed'),
                    );
                  },
                });
              }}
              onRestoreDefaults={() =>
                setConfirmDialog({
                  title: 'Restore Default Schedule & Rosters?',
                  message:
                    'This will restore Periods 2, 3, 5, 6, and 8 along with your preloaded student rosters.',
                  onConfirm: () => {
                    setConfirmDialog(null);
                    void seedDefaultClassroom(teacherEmail, true).then(() => {
                      setActiveSectionId('sec_p2');
                      showToast('Restored default schedule and rosters!');
                    });
                  },
                })
              }
              onClearAllRosters={() =>
                setConfirmDialog({
                  title: 'Clear All Rosters for New Year?',
                  message:
                    'This will remove all students and restroom logs across every class period while keeping your period names.',
                  onConfirm: () => {
                    setConfirmDialog(null);
                    void clearAllRostersForNewYear(teacherEmail).then(() =>
                      showToast('All rosters cleared for the new school year!'),
                    );
                  },
                })
              }
              onDownloadJSONBackup={() => void handleDownloadJSONBackup()}
              onImportBackupFile={(file) => void handleImportBackupFile(file)}
              onExportFullYearCSV={() => void handleExportFullYearCSV()}
            />
          )}
        </main>
      </div>

      {/* Overlays & Modals */}
      <ProjectorOverlay
        isOpen={projectorOpen}
        projectorMode={projectorMode}
        onChangeProjectorMode={setProjectorMode}
        onClose={() => setProjectorOpen(false)}
        onOpenRemote={handleOpenRemoteWindow}
        sections={sections}
        activeSection={activeSection}
        onSwitchSection={(id) => {
          setActiveSectionId(id);
          const sec = sections.find((s) => s.id === id);
          if (sec) showToast(`Switched presentation to "${sec.name}"`);
        }}
        students={students}
        config={config}
        nowMs={nowMs}
        spotlightId={spotlightId}
        spotlightWinner={spotlightWinner}
        isSpinning={isSpinning}
        onSpotlightSpin={handleSpotlightSpin}
        onClearSpotlight={handleClearSpotlight}
        showTimerBanner={showTimerBanner}
        timerTotalSec={timerTotalSec}
        timerRemainingSec={timerRemainingSec}
        isTimerRunning={isTimerRunning}
        onStartTimer={handleStartTimer}
        onToggleTimer={handleToggleTimer}
        onAddTimerMinute={handleAddTimerMinute}
        onResetTimer={handleResetTimer}
        onCloseTimer={handleCloseTimer}
        onUpdatePassLight={(status) => void handleUpdatePassLight(status)}
        onGenerateGroups={() => void handleGenerateGroups()}
        onUpdateGroups={(next) => void handleUpdateGroups(next)}
        onUpdateSettings={(patch) => void updateClassroomSettings(patch, teacherEmail)}
        onUsePass={(s) => void handleUsePass(s)}
        onMarkReturned={(s) => void handleMarkReturned(s)}
        onToggleQueue={(s) => void handleToggleQueue(s)}
        soundButtons={allSoundButtons}
        onPlaySound={(btn) => void handlePlaySoundButton(btn)}
        onStopAllSounds={handleStopAllSounds}
        playingSoundId={playingSoundId}
        checklistItems={checklistItems}
        onToggleChecklistItem={(item) => void handleToggleChecklistItem(item)}
        onAddChecklistItems={(texts) => void handleAddChecklistItems(texts)}
        onUncheckAllChecklist={() => void handleUncheckAllChecklist()}
        onSaveICanStatement={handleSaveICanStatement}
        onSaveAssignmentDocUrl={handleSaveAssignmentDocUrl}
        onLoadSectionChecklist={getSectionChecklistItems}
        onCopyChecklistBetweenSections={handleCopyChecklistBetweenSections}
      />

      <PassHistoryModal
        student={historyStudent}
        passLogs={passLogs}
        onClose={() => setHistoryStudentId(null)}
      />

      <RandomPickerModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        students={students}
        onToast={showToast}
      />

      <EditSectionModal
        sectionName={editingSection ? editingSection.name : null}
        onSave={(newName) => {
          if (!editingSection) return;
          const targetId = editingSection.id;
          setEditingSection(null);
          void renameSection(targetId, newName, teacherEmail).then(() =>
            showToast(`Renamed class to "${newName}"`),
          );
        }}
        onClose={() => setEditingSection(null)}
      />

      <ConfirmModal
        isOpen={confirmDialog !== null}
        title={confirmDialog?.title || ''}
        message={confirmDialog?.message || ''}
        onConfirm={() => confirmDialog?.onConfirm()}
        onCancel={() => setConfirmDialog(null)}
      />

      <RemoteFallbackModal
        remoteUrl={remoteFallbackUrl}
        onClose={() => setRemoteFallbackUrl(null)}
        onCopySuccess={() => showToast('Copied Remote Control link!')}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 px-4 py-2.5 rounded-xl font-extrabold text-sm shadow-2xl z-[70] transition-all ${
            toast.type === 'error'
              ? 'bg-rose-600 border border-rose-400 text-white'
              : 'bg-neutral-950 border border-yellow-400 text-yellow-300'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
