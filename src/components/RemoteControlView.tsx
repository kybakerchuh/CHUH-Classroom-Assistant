import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  CheckSquare,
  ChevronDown,
  ListOrdered,
  LogOut,
  Monitor,
  MonitorOff,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { COLOR_DEFINITIONS, suggestEmojiForSoundLabel } from '../constants';
import {
  BuiltinSoundPreset,
  ChecklistItem,
  ClassSection,
  ClassroomConfig,
  PassLightStatus,
  RestroomFilter,
  SoundButton,
  StudentRecord,
} from '../types';
import {
  getActivePlayToken,
  playAudioSrc,
  playBuiltinSound,
  stopAllBoardSounds,
  subscribeStopAllSounds,
  unlockAudioOnGesture,
} from '../utils/audio';
import { parseAndCleanChecklistInput } from '../utils/checklistFormat';
import { formatElapsedDuration, getQuarterPassStats } from '../utils/formatting';
import {
  MainDisplayState,
  RemoteMessage,
  subscribeRemoteMessages,
} from '../utils/remoteChannel';
import { getLocalSoundObjectUrl } from '../utils/soundStorage';
import { PassTrafficLightPanel } from './PassTrafficLight';

interface RemoteControlViewProps {
  userEmail: string;
  onSignOut: () => void;
  sections: ClassSection[];
  activeSection: ClassSection | null;
  onSelectSection: (sectionId: string) => void;
  students: StudentRecord[];
  config: ClassroomConfig;
  nowMs: number;
  mainState: MainDisplayState | null;
  onSendCommand: (cmd: RemoteMessage) => void;
  onUpdatePassLight: (status: PassLightStatus) => void;
  onGenerateGroups: () => void;
  onUpdateSettings: (patch: Partial<ClassroomConfig>) => void;
  onUsePass: (student: StudentRecord) => void;
  onMarkReturned: (student: StudentRecord) => void;
  onToggleNoPass: (student: StudentRecord) => void;
  onToggleQueue: (student: StudentRecord) => void;
  onMoveQueueItem: (index: number, direction: 'up' | 'down') => void;
  onClearQueue: () => void;
  soundButtons: SoundButton[];
  checklistItems: ChecklistItem[];
  onToggleChecklistItem: (item: ChecklistItem) => void;
  onAddChecklistItems: (texts: string[]) => void;
  onUncheckAllChecklist: () => void;
  toast: { msg: string; type: 'success' | 'error' } | null;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const RemoteControlView: React.FC<RemoteControlViewProps> = ({
  userEmail,
  onSignOut,
  sections,
  activeSection,
  onSelectSection,
  students,
  config,
  nowMs,
  mainState,
  onSendCommand,
  onUpdatePassLight,
  onGenerateGroups,
  onUpdateSettings,
  onUsePass,
  onMarkReturned,
  onToggleNoPass,
  onToggleQueue,
  onMoveQueueItem,
  onClearQueue,
  soundButtons,
  checklistItems,
  onToggleChecklistItem,
  onAddChecklistItems,
  onUncheckAllChecklist,
  toast,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<RestroomFilter>('all');
  const [showGroupOptions, setShowGroupOptions] = useState(false);
  const [customMin, setCustomMin] = useState(5);
  const [customSec, setCustomSec] = useState(0);
  const [quickChecklistInput, setQuickChecklistInput] = useState('');
  const [playingSoundId, setPlayingSoundId] = useState<string | null>(null);
  const [iframeResetEpoch, setIframeResetEpoch] = useState(0);
  const playingSoundTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return subscribeStopAllSounds(() => {
      setIframeResetEpoch((n) => n + 1);
      if (playingSoundTimerRef.current) {
        window.clearTimeout(playingSoundTimerRef.current);
        playingSoundTimerRef.current = null;
      }
      setPlayingSoundId(null);
    });
  }, []);

  const pendingSoundRequestsRef = useRef<
    Map<
      string,
      {
        fallbackTimerId: number | null;
        cleanupTimerId: number;
        label: string;
        playLocal: () => void;
      }
    >
  >(new Map());

  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  useEffect(() => {
    const pendingMap = pendingSoundRequestsRef.current;
    const unsub = subscribeRemoteMessages((msg) => {
      if (msg.type !== 'CMD_SOUND_ACK') return;
      const entry = pendingMap.get(msg.requestId);
      if (!entry) return;

      if (entry.fallbackTimerId !== null) {
        window.clearTimeout(entry.fallbackTimerId);
        entry.fallbackTimerId = null;
      }

      if (msg.status === 'failed') {
        window.clearTimeout(entry.cleanupTimerId);
        pendingMap.delete(msg.requestId);
        if (msg.reason === 'autoplay') {
          entry.playLocal();
        } else {
          setPlayingSoundId(null);
          onToastRef.current(`Could not play "${entry.label}" audio link.`, 'error');
        }
      }
    });

    return () => {
      unsub();
      pendingMap.forEach((entry) => {
        if (entry.fallbackTimerId !== null) window.clearTimeout(entry.fallbackTimerId);
        window.clearTimeout(entry.cleanupTimerId);
      });
      pendingMap.clear();
      if (playingSoundTimerRef.current) {
        window.clearTimeout(playingSoundTimerRef.current);
      }
    };
  }, []);

  const isMainConnected =
    mainState !== null && Math.abs(nowMs - mainState.sentAtMs) < 12000;
  const projectorOpen = mainState?.projectorOpen ?? false;
  const projectorMode = mainState?.projectorMode ?? 'groups';

  const playSoundLocally = (btn: SoundButton) => {
    const clearHighlight = () => {
      setPlayingSoundId((curr) => (curr === btn.id ? null : curr));
    };

    if (btn.kind === 'builtin') {
      playBuiltinSound(btn.source as BuiltinSoundPreset);
      if (playingSoundTimerRef.current) {
        window.clearTimeout(playingSoundTimerRef.current);
      }
      playingSoundTimerRef.current = window.setTimeout(clearHighlight, 1400);
      return;
    }
    if (btn.kind === 'local_file') {
      const tokenBeforeLoad = getActivePlayToken();
      void getLocalSoundObjectUrl(btn.source).then((objUrl) => {
        if (getActivePlayToken() !== tokenBeforeLoad) return;
        if (!objUrl) {
          clearHighlight();
          onToast(`Could not load "${btn.label}" from browser storage.`, 'error');
          return;
        }
        void playAudioSrc(objUrl, clearHighlight).catch(() => {
          clearHighlight();
          onToast(`Could not play "${btn.label}".`, 'error');
        });
      });
      return;
    }
    if (btn.kind === 'audio_url') {
      void playAudioSrc(btn.source, clearHighlight).catch(() => {
        clearHighlight();
        onToast(`Could not play "${btn.label}" audio link.`, 'error');
      });
    }
  };

  const handleTriggerSound = (btn: SoundButton) => {
    if (btn.kind === 'myinstants') return;

    unlockAudioOnGesture();
    stopAllBoardSounds();
    if (playingSoundTimerRef.current) {
      window.clearTimeout(playingSoundTimerRef.current);
      playingSoundTimerRef.current = null;
    }
    pendingSoundRequestsRef.current.forEach((entry) => {
      if (entry.fallbackTimerId !== null) window.clearTimeout(entry.fallbackTimerId);
      window.clearTimeout(entry.cleanupTimerId);
    });
    pendingSoundRequestsRef.current.clear();

    setPlayingSoundId(btn.id);

    const canTryMainDisplay = isMainConnected && Boolean(mainState?.audioReady);
    if (!canTryMainDisplay) {
      playSoundLocally(btn);
      if (isMainConnected) {
        onSendCommand({
          type: 'CMD_PLAY_SOUND',
          kind: btn.kind,
          source: btn.source,
          label: btn.label,
          buttonId: btn.id,
          visualOnly: true,
        });
      }
      return;
    }

    playingSoundTimerRef.current = window.setTimeout(() => {
      setPlayingSoundId((curr) => (curr === btn.id ? null : curr));
    }, 1800);

    const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const fallbackTimerId = window.setTimeout(() => {
      const entry = pendingSoundRequestsRef.current.get(requestId);
      if (!entry) return;
      window.clearTimeout(entry.cleanupTimerId);
      pendingSoundRequestsRef.current.delete(requestId);
      entry.playLocal();
    }, 160);

    const cleanupTimerId = window.setTimeout(() => {
      pendingSoundRequestsRef.current.delete(requestId);
    }, 3000);

    pendingSoundRequestsRef.current.set(requestId, {
      fallbackTimerId,
      cleanupTimerId,
      label: btn.label,
      playLocal: () => playSoundLocally(btn),
    });

    onSendCommand({
      type: 'CMD_PLAY_SOUND',
      kind: btn.kind,
      source: btn.source,
      label: btn.label,
      buttonId: btn.id,
      requestId,
    });
  };

  const handleStopSounds = () => {
    setIframeResetEpoch((n) => n + 1);
    stopAllBoardSounds();
    if (playingSoundTimerRef.current) {
      window.clearTimeout(playingSoundTimerRef.current);
      playingSoundTimerRef.current = null;
    }
    setPlayingSoundId(null);
    pendingSoundRequestsRef.current.forEach((entry) => {
      if (entry.fallbackTimerId !== null) window.clearTimeout(entry.fallbackTimerId);
      window.clearTimeout(entry.cleanupTimerId);
    });
    pendingSoundRequestsRef.current.clear();
    onSendCommand({ type: 'CMD_STOP_SOUNDS' });
  };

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

  const queuePositionById = useMemo(() => {
    const map = new Map<string, number>();
    queuedStudents.forEach((s, idx) => map.set(s.id, idx + 1));
    return map;
  }, [queuedStudents]);

  const noPassCount = useMemo(
    () => students.filter((s) => s.noPass).length,
    [students],
  );

  const filteredStudents = useMemo(
    () =>
      students.filter((s) => {
        const st = getQuarterPassStats(s, config.activeQuarter);
        if (
          searchQuery.trim() &&
          !s.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
        ) {
          return false;
        }
        if (filter === 'out' && !s.isCurrentlyOut) return false;
        if (filter === 'queued' && !queuePositionById.has(s.id)) return false;
        if (filter === 'nopass' && !s.noPass) return false;
        if (filter === 'low' && st.remaining > 1) return false;
        return true;
      }),
    [students, config.activeQuarter, searchQuery, filter, queuePositionById],
  );

  const timer = mainState?.timer;
  const timerM = timer ? Math.floor(timer.timerRemainingSec / 60) : 0;
  const timerS = timer ? timer.timerRemainingSec % 60 : 0;
  const timerFormatted = `${String(timerM).padStart(2, '0')}:${String(timerS).padStart(2, '0')}`;

  return (
    <div className="min-h-screen bg-black text-neutral-100 p-3 sm:p-4">
      <div className="max-w-2xl mx-auto space-y-4 pb-12">
        {/* Compact Remote Header */}
        <header className="bg-neutral-950 border border-yellow-400/45 rounded-2xl p-4 shadow-xl space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="./assets/aistudio/images_8270e23a.jpg"
                alt="Heights Tigers logo"
                className="w-11 h-11 rounded-full object-cover bg-white ring-2 ring-yellow-400 shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-black text-white truncate">
                  Primary Screen <span className="text-yellow-400">Remote</span>
                </h1>
                <div className="flex items-center gap-2 text-xs text-neutral-400 flex-wrap">
                  <span
                    className={`font-bold ${
                      isMainConnected ? 'text-emerald-400' : 'text-yellow-300'
                    }`}
                  >
                    {isMainConnected
                      ? projectorOpen
                        ? projectorMode === 'restroom'
                          ? 'Main Display: Restroom Projector On'
                          : projectorMode === 'checklist'
                            ? 'Main Display: Checklist Projector On'
                            : projectorMode === 'soundboard'
                              ? 'Main Display: Soundboard Projector On'
                              : 'Main Display: Groups Projector On'
                        : 'Main Display Linked'
                      : 'Cloud Sync Ready'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono truncate">{userEmail}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              title="Sign Out"
              className="p-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 rounded-xl border border-neutral-700 shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="relative">
              <select
                aria-label="Active Class Period"
                value={activeSection?.id || ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  onSelectSection(nextId);
                  onSendCommand({ type: 'CMD_SET_SECTION', sectionId: nextId });
                }}
                className="w-full appearance-none bg-black border border-yellow-400/50 text-yellow-300 font-black text-sm rounded-xl px-3.5 py-2.5 pr-9 focus:ring-2 focus:ring-yellow-400 focus:outline-none cursor-pointer"
              >
                {sections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-yellow-400 pointer-events-none absolute right-3 top-3" />
            </div>

            <button
              type="button"
              onClick={() =>
                onSendCommand({ type: 'CMD_SET_PROJECTOR', open: !projectorOpen })
              }
              className={`px-4 py-2.5 rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                projectorOpen
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg'
                  : 'bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black shadow-lg'
              }`}
            >
              {projectorOpen ? (
                <>
                  <MonitorOff className="w-4 h-4 shrink-0" />
                  <span>Exit Projector View</span>
                </>
              ) : (
                <>
                  <Monitor className="w-4 h-4 shrink-0" />
                  <span>Show Projector View</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-black border border-neutral-800 rounded-xl p-1">
            <button
              type="button"
              onClick={() => onSendCommand({ type: 'CMD_SET_PROJECTOR_MODE', mode: 'groups' })}
              className={`py-2 px-2 rounded-lg font-black text-xs transition-all whitespace-nowrap ${
                projectorMode === 'groups'
                  ? 'bg-yellow-400 text-black shadow-sm'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              🎨 Groups
            </button>
            <button
              type="button"
              onClick={() => onSendCommand({ type: 'CMD_SET_PROJECTOR_MODE', mode: 'restroom' })}
              className={`py-2 px-2 rounded-lg font-black text-xs transition-all whitespace-nowrap ${
                projectorMode === 'restroom'
                  ? 'bg-yellow-400 text-black shadow-sm'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              🚦 Restroom
            </button>
            <button
              type="button"
              onClick={() => onSendCommand({ type: 'CMD_SET_PROJECTOR_MODE', mode: 'checklist' })}
              className={`py-2 px-2 rounded-lg font-black text-xs transition-all whitespace-nowrap ${
                projectorMode === 'checklist'
                  ? 'bg-yellow-400 text-black shadow-sm'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              ✅ Checklist
            </button>
            <button
              type="button"
              onClick={() => onSendCommand({ type: 'CMD_SET_PROJECTOR_MODE', mode: 'soundboard' })}
              className={`py-2 px-2 rounded-lg font-black text-xs transition-all whitespace-nowrap ${
                projectorMode === 'soundboard'
                  ? 'bg-yellow-400 text-black shadow-sm'
                  : 'text-neutral-300 hover:text-white'
              }`}
            >
              🔊 Soundboard
            </button>
          </div>
        </header>

        {/* Pass Traffic Light Control */}
        <PassTrafficLightPanel
          status={config.passLightStatus}
          onChange={onUpdatePassLight}
          compact
        />

        {/* Main Display Controls: Spotlight, Color Groups & Timer */}
        <section className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-4 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-black text-yellow-300">
              Main Display Controls
            </h2>
            <button
              type="button"
              onClick={() => setShowGroupOptions((v) => !v)}
              className="text-xs font-bold text-neutral-300 hover:text-yellow-300 px-2.5 py-1 bg-neutral-900 rounded-lg border border-neutral-800"
            >
              {showGroupOptions ? 'Hide Group Rules' : 'Group Rules'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={mainState?.spotlight.isSpinning}
              onClick={() => onSendCommand({ type: 'CMD_SPOTLIGHT_SPIN' })}
              className="py-3 px-4 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 disabled:opacity-60 text-black font-black text-sm rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {mainState?.spotlight.isSpinning ? 'Spinning...' : 'Spotlight Student'}
              </span>
            </button>

            <button
              type="button"
              onClick={onGenerateGroups}
              className="py-3 px-4 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-black text-sm rounded-xl border border-yellow-400/40 flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>Reshuffle Groups</span>
            </button>
          </div>

          {mainState?.spotlight.winnerName && (
            <div className="bg-black border border-yellow-400/60 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="text-sm font-black text-yellow-300 truncate">
                🏆 {mainState.spotlight.winnerName}{' '}
                <span className="text-xs text-neutral-400 font-bold">
                  ({mainState.spotlight.winnerGroupName})
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSendCommand({ type: 'CMD_SPOTLIGHT_CLEAR' })}
                className="text-xs font-bold text-neutral-400 hover:text-white px-2 py-1 bg-neutral-900 rounded-lg shrink-0"
              >
                Clear
              </button>
            </div>
          )}

          {showGroupOptions && (
            <div className="bg-black border border-neutral-800 rounded-xl p-3 space-y-3">
              <div>
                <span className="block text-xs font-bold text-yellow-300 mb-1.5">
                  Students / Group
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {[2, 3, 4, 5, 6].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onUpdateSettings({ targetGroupSize: sz })}
                      className={`py-1.5 font-black text-xs rounded-lg border transition-all ${
                        config.targetGroupSize === sz
                          ? 'bg-yellow-400 text-black border-yellow-400'
                          : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-yellow-400/40'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold text-yellow-300 mb-1.5">
                  Total # of Groups
                </span>
                <div className="grid grid-cols-6 gap-1.5">
                  {[2, 3, 4, 5, 6, 8].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => onUpdateSettings({ targetGroupCount: cnt })}
                      className={`py-1.5 font-black text-xs rounded-lg border transition-all ${
                        config.targetGroupCount === cnt
                          ? 'bg-yellow-400 text-black border-yellow-400'
                          : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-yellow-400/40'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Classroom Timer Remote */}
          <div className="bg-black border border-neutral-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-black text-white">
                <Timer className="w-4 h-4 text-yellow-400" />
                <span>Projector Timer</span>
              </div>
              {timer?.showTimerBanner && (
                <span
                  className={`font-mono tabular-nums font-black text-xl ${
                    timer.timerRemainingSec === 0 ? 'text-rose-400' : 'text-yellow-300'
                  }`}
                >
                  {timerFormatted}
                </span>
              )}
            </div>

            {timer?.showTimerBanner && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSendCommand({ type: 'CMD_TIMER_TOGGLE' })}
                  className={`flex-1 py-2 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 ${
                    timer.isTimerRunning
                      ? 'bg-yellow-400 text-black'
                      : 'bg-emerald-500 text-black'
                  }`}
                >
                  {timer.isTimerRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Resume</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onSendCommand({ type: 'CMD_TIMER_ADD_MIN' })}
                  className="py-2 px-3 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-bold text-xs rounded-xl border border-neutral-700"
                >
                  +1 Min
                </button>
                <button
                  type="button"
                  onClick={() => onSendCommand({ type: 'CMD_TIMER_RESET' })}
                  className="py-2 px-3 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-bold text-xs rounded-xl border border-neutral-700 flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendCommand({ type: 'CMD_TIMER_CLOSE' })}
                  className="py-2 px-3 bg-neutral-900 hover:bg-neutral-800 text-rose-300 font-bold text-xs rounded-xl border border-neutral-700"
                >
                  Hide
                </button>
              </div>
            )}

            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 5, 10].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    onSendCommand({ type: 'CMD_TIMER_START', seconds: m * 60 })
                  }
                  className="py-2 bg-neutral-900 hover:bg-yellow-400 hover:text-black text-yellow-300 font-black text-xs rounded-lg border border-yellow-400/30 transition-colors"
                >
                  {m}m
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                aria-label="Custom timer minutes"
                min={0}
                max={99}
                value={customMin}
                onChange={(e) => setCustomMin(Math.max(0, Number(e.target.value)))}
                className="w-16 bg-neutral-950 border border-neutral-700 rounded-lg py-1.5 text-center text-sm font-mono font-black text-yellow-300"
              />
              <span className="text-xs font-bold text-neutral-400">m</span>
              <input
                type="number"
                aria-label="Custom timer seconds"
                min={0}
                max={59}
                value={customSec}
                onChange={(e) =>
                  setCustomSec(Math.min(59, Math.max(0, Number(e.target.value))))
                }
                className="w-16 bg-neutral-950 border border-neutral-700 rounded-lg py-1.5 text-center text-sm font-mono font-black text-yellow-300"
              />
              <span className="text-xs font-bold text-neutral-400">s</span>
              <button
                type="button"
                onClick={() => {
                  const total = customMin * 60 + customSec;
                  if (total > 0) onSendCommand({ type: 'CMD_TIMER_START', seconds: total });
                }}
                className="flex-1 py-2 px-3 bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs rounded-lg transition-colors"
              >
                Start Custom
              </button>
            </div>
          </div>
        </section>

        {/* Quick Soundboard */}
        {soundButtons.length > 0 && (
          <section className="isolate bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-yellow-400" />
                <h2 className="text-base font-black text-yellow-300">
                  Quick Soundboard
                </h2>
              </div>
              <button
                type="button"
                onClick={handleStopSounds}
                className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-rose-300 font-bold text-xs rounded-lg border border-rose-500/30 flex items-center gap-1 cursor-pointer"
              >
                <VolumeX className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {soundButtons.map((b) => {
                const color = COLOR_DEFINITIONS[b.colorKey] || COLOR_DEFINITIONS.yellow;
                const isPlaying = playingSoundId === b.id;
                const displayEmoji =
                  !b.emoji || b.emoji === '🔊' ? suggestEmojiForSoundLabel(b.label) : b.emoji;

                if (b.kind === 'myinstants') {
                  return (
                    <div
                      key={b.id}
                      className={`relative overflow-hidden bg-black hover:bg-neutral-900 border ${color.cardBorder} rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-left transition-all cursor-pointer`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-lg shrink-0">{displayEmoji}</span>
                        <span className={`text-xs sm:text-sm font-black ${color.headerText} truncate`}>
                          {b.label}
                        </span>
                      </div>
                      <Play className={`w-3.5 h-3.5 shrink-0 fill-current ${color.headerText}`} />
                      <iframe
                        key={`${b.id}_${iframeResetEpoch}`}
                        title={b.label}
                        src={b.source}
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
                    key={b.id}
                    type="button"
                    onClick={() => handleTriggerSound(b)}
                    className={`bg-black hover:bg-neutral-900 border ${color.cardBorder} rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-all cursor-pointer ${
                      isPlaying ? 'ring-2 ring-yellow-400 bg-neutral-900' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0">{displayEmoji}</span>
                      <span className={`text-xs sm:text-sm font-black ${color.headerText} truncate`}>
                        {b.label}
                      </span>
                    </div>
                    {isPlaying ? (
                      <Volume2 className="w-3.5 h-3.5 shrink-0 text-yellow-400 animate-pulse" />
                    ) : (
                      <Play className={`w-3.5 h-3.5 shrink-0 fill-current ${color.headerText}`} />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Class Checklist Remote */}
        <section className="isolate bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3 shadow-xl">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-yellow-400" />
              <h2 className="text-base font-black text-yellow-300">
                Class Checklist ({checklistItems.filter((i) => i.completed).length}/
                {checklistItems.length})
              </h2>
            </div>
            {checklistItems.some((i) => i.completed) && (
              <button
                type="button"
                onClick={onUncheckAllChecklist}
                className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 font-bold text-xs rounded-lg border border-neutral-700 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3 text-yellow-400" />
                <span>Uncheck All</span>
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = parseAndCleanChecklistInput(quickChecklistInput);
              if (parsed.length === 0) return;
              onAddChecklistItems(parsed);
              setQuickChecklistInput('');
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={quickChecklistInput}
              onChange={(e) => setQuickChecklistInput(e.target.value)}
              placeholder="Add or paste item..."
              className="flex-1 bg-black border border-neutral-800 focus:border-yellow-400 rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-neutral-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={parseAndCleanChecklistInput(quickChecklistInput).length === 0}
              className="px-3 py-2 bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 text-black font-black text-xs rounded-xl shrink-0"
            >
              Add
            </button>
          </form>

          {checklistItems.length === 0 ? (
            <p className="text-xs text-neutral-400 bg-black border border-neutral-800 rounded-xl px-3 py-2.5">
              No checklist items for {activeSection?.name || 'this class'}.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {checklistItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onToggleChecklistItem(item)}
                  className={`w-full text-left bg-black border rounded-xl px-3 py-2 flex items-center gap-2.5 transition-colors ${
                    item.completed
                      ? 'border-emerald-500/40 text-neutral-500'
                      : 'border-neutral-800 hover:border-yellow-400/50 text-white'
                  }`}
                >
                  {item.completed ? (
                    <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-yellow-400 shrink-0" />
                  )}
                  <span
                    className={`text-xs sm:text-sm font-bold break-words ${
                      item.completed ? 'line-through' : ''
                    }`}
                  >
                    {item.text}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Currently Out */}
        {outStudents.length > 0 && (
          <section className="bg-neutral-950 border-2 border-yellow-400 rounded-2xl p-4 space-y-2.5 shadow-xl">
            <h2 className="text-base font-black text-yellow-300">
              Currently Out ({outStudents.length})
            </h2>
            <div className="space-y-2">
              {outStudents.map((s) => {
                const elapsedMs = s.outAtMs ? Math.max(0, nowMs - s.outAtMs) : 0;
                const isOverFiveMin = elapsedMs >= 5 * 60 * 1000;
                return (
                  <div
                    key={s.id}
                    className={`bg-black border rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                      isOverFiveMin ? 'border-rose-400' : 'border-yellow-400/50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-black text-base text-white truncate">
                        {s.name}
                      </span>
                      <span
                        className={`font-mono tabular-nums font-black text-sm px-2 py-0.5 rounded-lg ${
                          isOverFiveMin
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-yellow-400/15 text-yellow-300'
                        }`}
                      >
                        {formatElapsedDuration(elapsedMs)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMarkReturned(s)}
                      className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl shrink-0"
                    >
                      Mark Returned
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Next Up Restroom Line */}
        <section className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListOrdered className="w-4 h-4 text-yellow-400" />
              <h2 className="text-base font-black text-yellow-300">
                Next Up Line ({queuedStudents.length})
              </h2>
            </div>
            {queuedStudents.length > 0 && (
              <button
                type="button"
                onClick={onClearQueue}
                className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-rose-300 font-bold text-xs rounded-lg border border-neutral-700"
              >
                Clear Line
              </button>
            )}
          </div>

          {queuedStudents.length === 0 ? (
            <p className="text-xs text-neutral-400 bg-black border border-neutral-800 rounded-xl px-3 py-2.5">
              No students waiting in line. Tap <strong className="text-yellow-300">+ Line</strong>{' '}
              by any student below.
            </p>
          ) : (
            <div className="space-y-2">
              {queuedStudents.map((s, idx) => {
                const qStats = getQuarterPassStats(s, config.activeQuarter);
                const waitMs = s.queuedAtMs ? Math.max(0, nowMs - s.queuedAtMs) : 0;
                return (
                  <div
                    key={s.id}
                    className={`bg-black border rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${
                      idx === 0 ? 'border-yellow-400' : 'border-neutral-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded font-mono tabular-nums font-black text-xs shrink-0 ${
                          idx === 0
                            ? 'bg-yellow-400 text-black'
                            : 'bg-neutral-900 text-neutral-300'
                        }`}
                      >
                        {idx === 0 ? '#1' : `#${idx + 1}`}
                      </span>
                      <div className="min-w-0">
                        <div className="font-black text-sm text-white truncate">{s.name}</div>
                        <div className="text-[11px] font-mono tabular-nums text-neutral-400">
                          {qStats.remaining}/{qStats.total} left · {formatElapsedDuration(waitMs)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveQueueItem(idx, 'up')}
                        className="p-1.5 bg-neutral-900 disabled:opacity-30 text-neutral-300 rounded-lg border border-neutral-800"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === queuedStudents.length - 1}
                        onClick={() => onMoveQueueItem(idx, 'down')}
                        className="p-1.5 bg-neutral-900 disabled:opacity-30 text-neutral-300 rounded-lg border border-neutral-800"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={qStats.remaining === 0}
                        onClick={() => onUsePass(s)}
                        className={`px-2.5 py-1.5 font-black text-xs rounded-lg ${
                          qStats.remaining === 0
                            ? 'bg-neutral-900 text-neutral-500 cursor-not-allowed'
                            : 'bg-yellow-400 hover:bg-yellow-300 text-black'
                        }`}
                      >
                        Send Out
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleQueue(s)}
                        className="p-1.5 bg-neutral-900 text-neutral-400 hover:text-rose-400 rounded-lg border border-neutral-800"
                        title="Remove from line"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Private Quick Pass Roster */}
        <section className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3 shadow-xl">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-base font-black text-white">
              Quick Restroom Passes ({config.activeQuarter})
            </h2>
            <span className="text-xs font-bold text-neutral-400">
              Private to primary screen
            </span>
          </div>

          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student name..."
              className="w-full bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5 pr-9 text-sm text-white placeholder-neutral-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
            />
            <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-3" />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'queued', label: `Line (${queuedStudents.length})` },
                { id: 'nopass', label: `No Pass (${noPassCount})` },
                { id: 'low', label: '0–1 Left' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilter(btn.id)}
                className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-colors ${
                  filter === btn.id
                    ? btn.id === 'nopass'
                      ? 'bg-rose-500 text-white'
                      : 'bg-yellow-400 text-black'
                    : 'bg-neutral-900 text-neutral-300 border border-neutral-800'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {filteredStudents.length === 0 ? (
              <div className="text-center py-6 text-xs text-neutral-500 font-bold">
                No matching students.
              </div>
            ) : (
              filteredStudents.map((s) => {
                const qStats = getQuarterPassStats(s, config.activeQuarter);
                const queuePos = queuePositionById.get(s.id);
                return (
                  <div
                    key={s.id}
                    className={`bg-black border rounded-xl px-3 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 ${
                      s.isCurrentlyOut
                        ? 'border-yellow-400'
                        : s.noPass
                          ? 'border-rose-500/70'
                          : 'border-neutral-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-black text-sm sm:text-base text-white truncate flex items-center gap-1.5">
                        <span>{s.name}</span>
                        {s.noPass && (
                          <span className="px-1.5 py-0.5 text-[10px] font-black bg-rose-500 text-white rounded">
                            NO PASS
                          </span>
                        )}
                        {!s.isCurrentlyOut && !s.noPass && queuePos && (
                          <span className="px-1.5 py-0.5 text-[10px] font-black bg-yellow-400 text-black rounded font-mono">
                            #{queuePos}
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-xs font-bold font-mono tabular-nums ${
                          s.noPass || qStats.remaining === 0
                            ? 'text-rose-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {qStats.remaining}/{qStats.total} left
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                      {!s.isCurrentlyOut && (
                        <button
                          type="button"
                          disabled={s.noPass}
                          onClick={() => onToggleQueue(s)}
                          className={`px-2.5 py-1.5 font-bold text-xs rounded-lg border flex items-center gap-1 ${
                            s.noPass
                              ? 'bg-neutral-950 text-neutral-600 border-neutral-800 cursor-not-allowed'
                              : queuePos
                                ? 'bg-yellow-400/20 text-yellow-300 border-yellow-400/60'
                                : 'bg-neutral-900 text-yellow-300 border-neutral-700'
                          }`}
                        >
                          {!queuePos && <Plus className="w-3 h-3" />}
                          <span>{queuePos ? `#${queuePos}` : 'Line'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleNoPass(s)}
                        className={`px-2.5 py-1.5 font-bold text-xs rounded-lg border flex items-center gap-1 ${
                          s.noPass
                            ? 'bg-rose-500/20 text-rose-300 border-rose-500/60'
                            : 'bg-neutral-900 text-neutral-400 border-neutral-700'
                        }`}
                      >
                        <Ban className="w-3 h-3" />
                        <span>{s.noPass ? 'No Pass ✓' : 'No Pass'}</span>
                      </button>

                      {s.isCurrentlyOut ? (
                        <button
                          type="button"
                          onClick={() => onMarkReturned(s)}
                          className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-lg"
                        >
                          Return
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={s.noPass || qStats.remaining === 0}
                          onClick={() => onUsePass(s)}
                          className={`px-3 py-1.5 font-black text-xs rounded-lg ${
                            s.noPass || qStats.remaining === 0
                              ? 'bg-neutral-900 text-neutral-500 cursor-not-allowed'
                              : 'bg-yellow-400 hover:bg-yellow-300 text-black'
                          }`}
                        >
                          Use Pass
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {toast && (
        <div
          className={`fixed bottom-4 right-4 px-4 py-2 rounded-xl font-extrabold text-xs shadow-2xl z-50 ${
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
};
