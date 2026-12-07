import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { RefreshCw, X } from 'lucide-react';
import { COLOR_DEFINITIONS } from '../constants';
import { ClassSection, ClassroomConfig, GroupItem, StudentRecord } from '../types';
import { playFanfareSound, playTickSound, playTimerAlarmSound } from '../utils/audio';
import { getQuarterPassStats } from '../utils/formatting';
import { LiveRestroomBanner } from './LiveRestroomBanner';

interface ProjectorOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  sections: ClassSection[];
  activeSection: ClassSection | null;
  onSwitchSection: (sectionId: string) => void;
  students: StudentRecord[];
  config: ClassroomConfig;
  nowMs: number;
  onGenerateGroups: () => void;
  onUpdateGroups: (groups: GroupItem[]) => void;
  onUpdateSettings: (patch: Partial<ClassroomConfig>) => void;
  onUsePass: (student: StudentRecord) => void;
  onMarkReturned: (student: StudentRecord) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const ProjectorOverlay: React.FC<ProjectorOverlayProps> = ({
  isOpen,
  onClose,
  sections,
  activeSection,
  onSwitchSection,
  students,
  config,
  nowMs,
  onGenerateGroups,
  onUpdateGroups,
  onUpdateSettings,
  onUsePass,
  onMarkReturned,
  onToast,
}) => {
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [spotlightWinner, setSpotlightWinner] = useState<{
    id: string;
    name: string;
    groupName: string;
    groupId: string;
  } | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);

  const [showRestroomModal, setShowRestroomModal] = useState(false);
  const [restroomSearch, setRestroomSearch] = useState('');

  const [showGroupingModal, setShowGroupingModal] = useState(false);
  const [showTimerModal, setShowTimerModal] = useState(false);
  const [customMin, setCustomMin] = useState(5);
  const [customSec, setCustomSec] = useState(0);

  const [showTimerBanner, setShowTimerBanner] = useState(false);
  const [timerTotalSec, setTimerTotalSec] = useState(0);
  const [timerRemainingSec, setTimerRemainingSec] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  const [dragInfo, setDragInfo] = useState<{ groupIdx: number; studentIdx: number } | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const spinTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isTimerRunning || timerRemainingSec <= 0) return;
    const id = window.setInterval(() => {
      setTimerRemainingSec((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          playTimerAlarmSound();
          void confetti({ particleCount: 60, spread: 80, origin: { y: 0.3 } });
          onToast('Time is Up!', 'error');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isTimerRunning, timerRemainingSec, onToast]);

  useEffect(() => {
    return () => {
      if (spinTimeoutRef.current) window.clearTimeout(spinTimeoutRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const studentById = new Map<string, StudentRecord>();
  students.forEach((s) => studentById.set(s.id, s));

  const outStudents = students.filter((s) => s.isCurrentlyOut);
  const groups = activeSection?.generatedGroups ?? [];

  const handleSpotlightSpin = () => {
    if (isSpinning) return;
    const entries: Array<{ id: string; name: string; groupName: string; groupId: string }> = [];
    groups.forEach((g) => {
      g.studentIds.forEach((sid) => {
        const st = studentById.get(sid);
        if (st) {
          entries.push({ id: st.id, name: st.name, groupName: g.name, groupId: g.id });
        }
      });
    });

    if (entries.length === 0) {
      onToast('No grouped students available to pick from!', 'error');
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
  };

  const startTimer = (seconds: number) => {
    if (seconds <= 0) {
      onToast('Please enter a valid time duration', 'error');
      return;
    }
    setTimerTotalSec(seconds);
    setTimerRemainingSec(seconds);
    setIsTimerRunning(true);
    setShowTimerBanner(true);
    setShowTimerModal(false);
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
  let gridColsClass = 'grid-cols-2';
  if (count === 1) gridColsClass = 'grid-cols-1';
  else if (count === 2) gridColsClass = 'grid-cols-2';
  else if (count === 3) gridColsClass = 'grid-cols-3';
  else if (count === 4) gridColsClass = 'grid-cols-2 sm:grid-cols-4';
  else if (count <= 6) gridColsClass = 'grid-cols-2 sm:grid-cols-3';
  else if (count <= 8) gridColsClass = 'grid-cols-2 sm:grid-cols-4';
  else gridColsClass = 'grid-cols-3 lg:grid-cols-6';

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
      <div className="flex flex-wrap items-center justify-between border-b border-yellow-400/35 pb-2.5 mb-2 gap-2 shrink-0">
        <div className="flex items-center gap-3">
          <img
            src="./assets/aistudio/images_8270e23a.jpg"
            alt="Heights Tigers logo"
            className="w-9 h-9 rounded-full object-cover bg-white ring-2 ring-yellow-400 shadow-md shrink-0"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-yellow-400 hidden md:inline">
              Heights High Whiteboard
            </span>
            <select
              value={activeSection?.id || ''}
              onChange={(e) => onSwitchSection(e.target.value)}
              className="bg-neutral-950 border border-yellow-400/50 text-yellow-300 font-black text-xs sm:text-sm px-3 py-1 rounded-xl cursor-pointer focus:ring-2 focus:ring-yellow-400 focus:outline-none"
            >
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSpotlightSpin}
            disabled={isSpinning}
            className="px-3 py-1.5 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-extrabold text-xs rounded-xl shadow-lg flex items-center gap-1.5 active:scale-95 transition-all whitespace-nowrap"
          >
            <span>🐅 Spotlight Student</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRestroomModal(true)}
            className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-xs rounded-xl border border-yellow-400/40 flex items-center gap-1.5 transition-all whitespace-nowrap"
          >
            <span>🚻 Restroom Pass</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGroupingModal(true)}
            className="px-3 py-1.5 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-extrabold text-xs rounded-xl shadow-lg flex items-center gap-1.5 active:scale-95 transition-all whitespace-nowrap"
          >
            <span>🎨 Group Students</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTimerModal(true)}
            className="px-3 py-1.5 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-extrabold text-xs rounded-xl shadow-lg flex items-center gap-1.5 active:scale-95 transition-all whitespace-nowrap"
          >
            <span>⏱️ Timer</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSpotlightId(null);
              setSpotlightWinner(null);
              onGenerateGroups();
            }}
            className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-xs rounded-xl border border-yellow-400/40 flex items-center gap-1.5 transition-all whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 text-yellow-400" />
            <span>Reshuffle</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Exit Presentation Mode"
            className="p-1.5 text-neutral-400 hover:text-white bg-neutral-900 hover:bg-neutral-800 rounded-xl border border-neutral-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <LiveRestroomBanner
        outStudents={outStudents}
        nowMs={nowMs}
        onMarkReturned={onMarkReturned}
        compact
      />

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
              onClick={() => timerRemainingSec > 0 && setIsTimerRunning((r) => !r)}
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
              onClick={() => {
                setTimerTotalSec((t) => t + 60);
                setTimerRemainingSec((r) => r + 60);
              }}
              className="px-2.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-bold text-xs rounded-xl border border-yellow-400/35 transition-all"
            >
              +1 Min
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRemainingSec(timerTotalSec);
                setIsTimerRunning(true);
              }}
              className="px-2.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-bold text-xs rounded-xl border border-neutral-700 transition-all"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => {
                setIsTimerRunning(false);
                setShowTimerBanner(false);
              }}
              className="p-1.5 text-neutral-400 hover:text-white transition-colors"
              title="Close Timer Banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Groups Grid */}
      {groups.length === 0 ? (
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
                className={`bg-neutral-950 border-2 ${color.cardBorder} rounded-2xl p-2.5 sm:p-3 flex flex-col shadow-2xl overflow-hidden h-full min-h-0 transition-all ${
                  dragOverIdx === groupIdx ? 'ring-4 ring-yellow-400' : ''
                } ${isGroupWinner ? 'spotlight-group-winner' : ''}`}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2.5 shrink-0 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg sm:text-xl shrink-0">{color.dot}</span>
                    <h3
                      className={`text-lg sm:text-xl lg:text-2xl font-black ${color.headerText} truncate uppercase tracking-wide`}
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

                <div className="space-y-2 flex-1 min-h-0 overflow-y-auto p-1">
                  {resolvedStudents.length === 0 ? (
                    <div className="text-sm text-neutral-500 italic text-center py-6">
                      Drag students here
                    </div>
                  ) : (
                    resolvedStudents.map(({ student, sIdx }) => {
                      const isWinner = spotlightWinner?.id === student.id;
                      const isSpinHighlight = !spotlightWinner && spotlightId === student.id;
                      const nameSizeClass =
                        resolvedStudents.length > 8
                          ? 'text-base sm:text-lg leading-snug'
                          : resolvedStudents.length > 5
                            ? 'text-xl sm:text-2xl leading-tight'
                            : 'text-2xl sm:text-3xl lg:text-[32px] leading-tight';
                      const rowPaddingClass =
                        resolvedStudents.length > 5 ? 'px-3 py-2' : 'px-3.5 py-2.5';

                      return (
                        <div
                          key={`${student.id}_${sIdx}`}
                          draggable
                          onDragStart={() => setDragInfo({ groupIdx, studentIdx: sIdx })}
                          className={`${rowPaddingClass} bg-black rounded-xl border border-white/10 flex items-center justify-between gap-2.5 cursor-grab active:cursor-grabbing hover:border-yellow-400 transition-all group/item ${
                            isWinner ? 'spotlight-winner animate-tigerGlow' : ''
                          } ${isSpinHighlight ? 'ring-2 ring-yellow-300 bg-yellow-400 text-black' : ''}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-3 h-3 rounded-full ${color.badgeBg} shrink-0`}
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
                            className="opacity-0 group-hover/item:opacity-100 text-neutral-400 hover:text-rose-400 p-0.5 rounded transition-opacity shrink-0"
                          >
                            <X className="w-4 h-4" />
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
          <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-5 sm:p-7 max-w-lg w-full space-y-4 shadow-2xl animate-popIn relative">
            <button
              type="button"
              onClick={() => setShowRestroomModal(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="flex items-center gap-3 border-b border-neutral-800 pb-3 pr-8">
              <div className="w-10 h-10 rounded-xl bg-yellow-400 text-black flex items-center justify-center font-black text-xl">
                🚻
              </div>
              <div>
                <h3 className="text-xl font-black text-white">Whiteboard Restroom Pass</h3>
                <p className="text-xs text-yellow-300 font-bold">
                  Active Quarter: {config.activeQuarter} (4 Passes / Qtr)
                </p>
              </div>
            </div>

            <input
              type="text"
              value={restroomSearch}
              onChange={(e) => setRestroomSearch(e.target.value)}
              placeholder="Filter student name..."
              className="w-full bg-black border border-neutral-700 rounded-xl px-3.5 py-2 text-xs text-white focus:ring-2 focus:ring-yellow-400 focus:outline-none"
            />

            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {filteredRestroomStudents.length === 0 ? (
                <div className="text-center py-6 text-xs text-neutral-500 font-bold">
                  No matching students found.
                </div>
              ) : (
                filteredRestroomStudents.map((s) => {
                  const qStats = getQuarterPassStats(s, config.activeQuarter);
                  return (
                    <div
                      key={s.id}
                      className="p-2.5 bg-black border border-neutral-800 rounded-xl flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-black text-xs text-white flex items-center gap-1.5">
                          <span>{s.name}</span>
                          {s.noPass && (
                            <span className="px-1.5 py-0.5 text-[10px] font-black bg-rose-500 text-white rounded">
                              NO PASS
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-[11px] font-bold font-mono ${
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
                          className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl"
                        >
                          Return
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={s.noPass || qStats.remaining === 0}
                          onClick={() => onUsePass(s)}
                          className={`px-3 py-1.5 font-black text-xs rounded-xl ${
                            s.noPass || qStats.remaining === 0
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
                    onClick={() => startTimer(m * 60)}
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
              onClick={() => startTimer(customMin * 60 + customSec)}
              className="w-full py-3 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-black text-base rounded-xl shadow-lg active:scale-[0.99] transition-all"
            >
              Start Custom Timer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
