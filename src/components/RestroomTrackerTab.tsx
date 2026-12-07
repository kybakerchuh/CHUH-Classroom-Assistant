import React, { useMemo, useState } from 'react';
import {
  Search,
  FileSpreadsheet,
  RotateCcw,
  History,
  Ban,
  ListOrdered,
  ArrowUp,
  ArrowDown,
  X,
  Plus,
} from 'lucide-react';
import { QUARTERS } from '../constants';
import { ClassSection, PassLog, Quarter, RestroomFilter, StudentRecord } from '../types';
import {
  formatDateTimeShort,
  formatDurationFromSeconds,
  formatElapsedDuration,
  getQuarterPassStats,
} from '../utils/formatting';

interface RestroomTrackerTabProps {
  section: ClassSection | null;
  students: StudentRecord[];
  passLogs: PassLog[];
  activeQuarter: Quarter;
  nowMs: number;
  onSwitchQuarter: (q: Quarter) => void;
  onUsePass: (student: StudentRecord) => void;
  onMarkReturned: (student: StudentRecord) => void;
  onRefundPass: (student: StudentRecord) => void;
  onToggleNoPass: (student: StudentRecord) => void;
  onToggleQueue: (student: StudentRecord) => void;
  onMoveQueueItem: (index: number, direction: 'up' | 'down') => void;
  onClearQueue: () => void;
  onResetQuarter: () => void;
  onOpenHistory: (student: StudentRecord) => void;
  onExportFullYearCSV: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const RestroomTrackerTab: React.FC<RestroomTrackerTabProps> = ({
  section,
  students,
  passLogs,
  activeQuarter,
  nowMs,
  onSwitchQuarter,
  onUsePass,
  onMarkReturned,
  onRefundPass,
  onToggleNoPass,
  onToggleQueue,
  onMoveQueueItem,
  onClearQueue,
  onResetQuarter,
  onOpenHistory,
  onExportFullYearCSV,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<RestroomFilter>('all');
  const [selectedQueueStudentId, setSelectedQueueStudentId] = useState('');

  let totalUsedInQuarter = 0;
  let currentlyOutCount = 0;
  let noPassCount = 0;
  students.forEach((s) => {
    const st = getQuarterPassStats(s, activeQuarter);
    totalUsedInQuarter += st.used;
    if (s.isCurrentlyOut) currentlyOutCount++;
    if (s.noPass) noPassCount++;
  });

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

  const queueEligibleStudents = useMemo(
    () =>
      students
        .filter((s) => !s.isCurrentlyOut && !s.noPass && s.queuedAtMs === null)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [students],
  );

  const effectiveQueueCandidateId = queueEligibleStudents.some(
    (s) => s.id === selectedQueueStudentId,
  )
    ? selectedQueueStudentId
    : queueEligibleStudents[0]?.id || '';

  const filteredStudents = students.filter((s) => {
    const st = getQuarterPassStats(s, activeQuarter);
    if (searchQuery.trim() && !s.name.toLowerCase().includes(searchQuery.trim().toLowerCase())) {
      return false;
    }
    if (filter === 'out' && !s.isCurrentlyOut) return false;
    if (filter === 'queued' && !queuePositionById.has(s.id)) return false;
    if (filter === 'nopass' && !s.noPass) return false;
    if (filter === 'low' && st.remaining > 1) return false;
    return true;
  });

  const handleExportQuarterCSV = () => {
    if (!section) return;
    const dateTag = new Date().toISOString().slice(0, 10);
    let csv = 'Class Period,Quarter,Student Name,Passes Used,Passes Remaining,No Pass List,Recent Logs\n';
    students.forEach((s) => {
      const qStats = getQuarterPassStats(s, activeQuarter);
      const studentLogs = passLogs
        .filter((l) => l.studentId === s.id && l.quarter === activeQuarter)
        .slice(0, 10)
        .map((l) => {
          const timeLabel = formatDateTimeShort(l.outAtMs || l.createdAtMs || null);
          const durLabel =
            l.durationSec !== null ? `, ${formatDurationFromSeconds(l.durationSec)}` : '';
          return `${l.action} (${timeLabel}${durLabel})`;
        })
        .join(' | ');
      csv += `"${section.name.replace(/"/g, '""')}","${activeQuarter}","${s.name.replace(/"/g, '""')}",${qStats.used},${qStats.remaining},"${s.noPass ? 'Yes' : 'No'}","${studentLogs.replace(/"/g, '""')}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CHUH_Restroom_${activeQuarter}_${dateTag}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Exported ${activeQuarter} Restroom CSV!`);
  };

  return (
    <div className="space-y-6">
      {/* Quarter Selector & Summary Bar */}
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-neutral-800 pb-5">
          <div>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-yellow-300">
              Quarterly Restroom Pass Tracker
            </h2>
            <p className="text-base sm:text-lg text-neutral-300 mt-1.5">
              Every student receives 4 passes per quarter. All usage, elapsed time, waitlist order,
              and No Pass flags sync live across co-teacher devices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-black p-1.5 rounded-xl border border-neutral-800 self-start lg:self-auto shrink-0">
            {QUARTERS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSwitchQuarter(q)}
                className={`px-5 py-3 font-black text-base rounded-lg transition-all whitespace-nowrap ${
                  activeQuarter === q
                    ? 'bg-yellow-400 text-black shadow-md'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                Quarter {q.replace('Q', '')}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-black p-4 rounded-xl border border-neutral-800">
            <span className="text-xs sm:text-sm font-bold text-neutral-400 block">
              Active Quarter
            </span>
            <span className="text-xl sm:text-2xl font-black text-yellow-400 mt-0.5 block">
              Quarter {activeQuarter.replace('Q', '')}
            </span>
          </div>
          <div className="bg-black p-4 rounded-xl border border-neutral-800">
            <span className="text-xs sm:text-sm font-bold text-neutral-400 block">
              Total Passes Used
            </span>
            <span className="text-xl sm:text-2xl font-black text-neutral-100 font-mono tabular-nums mt-0.5 block">
              {totalUsedInQuarter} Pass{totalUsedInQuarter === 1 ? '' : 'es'}
            </span>
          </div>
          <div className="bg-black p-4 rounded-xl border border-neutral-800">
            <span className="text-xs sm:text-sm font-bold text-neutral-400 block">
              Currently Out
            </span>
            <span
              className={`text-xl sm:text-2xl font-black font-mono tabular-nums mt-0.5 block ${
                currentlyOutCount > 0 ? 'text-yellow-300' : 'text-emerald-400'
              }`}
            >
              {currentlyOutCount} Student{currentlyOutCount === 1 ? '' : 's'}
            </span>
          </div>
          <div className="bg-black p-4 rounded-xl border border-neutral-800 flex items-center">
            <button
              type="button"
              onClick={onResetQuarter}
              className="w-full py-2.5 px-4 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-extrabold text-sm rounded-xl border border-rose-500/30 transition-all flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Quarter Passes</span>
            </button>
          </div>
        </div>
      </div>

      {/* Next Up Restroom Line (Waitlist) */}
      <section className="bg-neutral-950 border border-yellow-400/35 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-neutral-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-400 text-black flex items-center justify-center shrink-0">
              <ListOrdered className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-xl font-black text-yellow-300">Next Up Restroom Line</h3>
                <span className="text-xs sm:text-sm font-bold text-neutral-300 font-mono tabular-nums">
                  {queuedStudents.length} waiting
                  {noPassCount > 0 ? ` · ${noPassCount} on No Pass list` : ''}
                </span>
              </div>
              <p className="text-sm text-neutral-400 mt-0.5">
                Track students waiting to go next and send the first person out when the pass
                returns.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {queueEligibleStudents.length > 0 && (
              <div className="flex items-center gap-2 flex-1 sm:flex-initial">
                <select
                  aria-label="Add student to restroom line"
                  value={effectiveQueueCandidateId}
                  onChange={(e) => setSelectedQueueStudentId(e.target.value)}
                  className="bg-black border border-neutral-700 text-white font-bold text-sm rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-yellow-400 focus:outline-none min-w-[190px]"
                >
                  {queueEligibleStudents.map((st) => {
                    const qStats = getQuarterPassStats(st, activeQuarter);
                    return (
                      <option key={st.id} value={st.id}>
                        {st.name} ({qStats.remaining}/{qStats.total} left)
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const candidate = queueEligibleStudents.find(
                      (s) => s.id === effectiveQueueCandidateId,
                    );
                    if (candidate) onToggleQueue(candidate);
                  }}
                  className="px-4 py-2.5 bg-yellow-400 hover:bg-yellow-300 text-black font-black text-sm rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Add to Line</span>
                </button>
              </div>
            )}

            {queuedStudents.length > 0 && (
              <button
                type="button"
                onClick={onClearQueue}
                className="px-3.5 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-rose-300 font-bold text-sm rounded-xl border border-neutral-700 transition-colors whitespace-nowrap"
              >
                Clear Line
              </button>
            )}
          </div>
        </div>

        {queuedStudents.length === 0 ? (
          <div className="bg-black border border-neutral-800 rounded-xl px-4 py-4 text-sm text-neutral-400 flex flex-wrap items-center justify-between gap-2">
            <span>
              No students currently waiting in line. Use &ldquo;Add to Line&rdquo; above or click{' '}
              <strong className="text-yellow-300">+ Line</strong> on any student card below.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {queuedStudents.map((s, idx) => {
              const qStats = getQuarterPassStats(s, activeQuarter);
              const waitMs = s.queuedAtMs ? Math.max(0, nowMs - s.queuedAtMs) : 0;
              const waitStr = formatElapsedDuration(waitMs);
              const isNext = idx === 0;

              return (
                <div
                  key={s.id}
                  className={`bg-black border-2 rounded-xl px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition-all ${
                    isNext ? 'border-yellow-400 shadow-lg shadow-yellow-400/10' : 'border-neutral-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`px-2.5 py-1 rounded-lg font-black font-mono tabular-nums text-xs sm:text-sm shrink-0 ${
                        isNext
                          ? 'bg-yellow-400 text-black'
                          : 'bg-neutral-900 text-neutral-300 border border-neutral-700'
                      }`}
                    >
                      {isNext ? '#1 NEXT' : `#${idx + 1}`}
                    </span>
                    <div className="min-w-0">
                      <div className="font-black text-lg sm:text-xl text-white truncate">
                        {s.name}
                      </div>
                      <div className="text-xs sm:text-sm text-neutral-400 font-semibold flex items-center gap-2 flex-wrap">
                        <span
                          className={`font-mono tabular-nums ${
                            qStats.remaining === 0 ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {qStats.remaining}/{qStats.total} left
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-neutral-400">
                          Waiting {waitStr}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveQueueItem(idx, 'up')}
                      title="Move up in line"
                      className="p-2 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-30 text-neutral-300 hover:text-yellow-300 rounded-lg border border-neutral-800 transition-colors"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === queuedStudents.length - 1}
                      onClick={() => onMoveQueueItem(idx, 'down')}
                      title="Move down in line"
                      className="p-2 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-30 text-neutral-300 hover:text-yellow-300 rounded-lg border border-neutral-800 transition-colors"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={qStats.remaining === 0}
                      onClick={() => onUsePass(s)}
                      className={`px-3.5 py-2 font-black text-xs sm:text-sm rounded-xl transition-all whitespace-nowrap ${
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
                      className="p-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-rose-400 rounded-lg border border-neutral-800 transition-colors"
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

      {/* Search, Filter & CSV Toolbar */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3.5">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student name..."
            className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 pr-10 text-sm text-white placeholder-neutral-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
          />
          <Search className="w-4 h-4 text-neutral-400 absolute right-3.5 top-3.5" />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'out', label: 'Currently Out' },
              { id: 'queued', label: `In Line (${queuedStudents.length})` },
              { id: 'nopass', label: `No Pass List (${noPassCount})` },
              { id: 'low', label: '0–1 Passes Left' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`px-4 py-2.5 text-sm font-extrabold rounded-xl transition-all whitespace-nowrap ${
                filter === btn.id
                  ? btn.id === 'nopass'
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'bg-yellow-400 text-black shadow-sm'
                  : 'bg-neutral-900 text-neutral-300 hover:text-yellow-300 border border-neutral-800'
              }`}
            >
              {btn.label}
            </button>
          ))}

          <button
            type="button"
            onClick={handleExportQuarterCSV}
            className="px-4 py-2.5 text-sm font-extrabold rounded-xl bg-neutral-900 hover:bg-neutral-800 text-yellow-300 border border-yellow-400/35 flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Quarter CSV</span>
          </button>
          <button
            type="button"
            onClick={onExportFullYearCSV}
            className="px-4 py-2.5 text-sm font-extrabold rounded-xl bg-neutral-900 hover:bg-neutral-800 text-emerald-300 border border-emerald-500/30 flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Full Year (Q1–Q4) CSV</span>
          </button>
        </div>
      </div>

      {/* Student Pass Grid */}
      {students.length === 0 ? (
        <div className="py-12 text-center bg-neutral-950/90 border border-neutral-800 rounded-2xl">
          <div className="text-4xl mb-2">🚻</div>
          <h3 className="text-lg font-black text-yellow-300">No Students in This Class Period</h3>
          <p className="text-sm text-neutral-400 mt-1">
            Add students in the Class Roster tab to begin tracking Q1–Q4 restroom passes.
          </p>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="py-10 text-center bg-neutral-950/90 border border-neutral-800 rounded-2xl text-sm text-neutral-400 font-bold">
          No matching students for the current search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredStudents.map((s) => {
            const qStats = getQuarterPassStats(s, activeQuarter);
            const elapsedMs = s.isCurrentlyOut && s.outAtMs ? Math.max(0, nowMs - s.outAtMs) : 0;
            const elapsedStr = formatElapsedDuration(elapsedMs);
            const isOverFiveMin = s.isCurrentlyOut && elapsedMs >= 5 * 60 * 1000;
            const queuePos = queuePositionById.get(s.id);

            return (
              <div
                key={s.id}
                className={`bg-neutral-950 border-2 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all ${
                  s.isCurrentlyOut
                    ? isOverFiveMin
                      ? 'border-rose-400 shadow-lg shadow-rose-500/15'
                      : 'border-yellow-400 shadow-lg shadow-yellow-400/15'
                    : s.noPass
                      ? 'border-rose-500/80 shadow-lg shadow-rose-500/10'
                      : queuePos
                        ? 'border-yellow-400/50'
                        : 'border-neutral-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-black text-xl sm:text-2xl tracking-tight text-white truncate">
                        {s.name}
                      </h3>
                      {s.isCurrentlyOut && (
                        <span
                          className={`px-2.5 py-1 text-xs font-black font-mono tabular-nums rounded-lg ${
                            isOverFiveMin
                              ? 'bg-rose-500 text-white'
                              : 'bg-yellow-400 text-black'
                          }`}
                        >
                          OUT · {elapsedStr}
                        </span>
                      )}
                      {!s.isCurrentlyOut && s.noPass && (
                        <span className="px-2.5 py-0.5 text-xs font-black bg-rose-500 text-white rounded-lg">
                          NO PASS
                        </span>
                      )}
                      {!s.isCurrentlyOut && !s.noPass && queuePos && (
                        <span className="px-2.5 py-0.5 text-xs font-black font-mono tabular-nums bg-yellow-400 text-black rounded-lg">
                          LINE #{queuePos}
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-sm sm:text-base font-bold mt-1 ${
                        s.noPass
                          ? 'text-rose-400'
                          : qStats.remaining === 0
                            ? 'text-rose-400'
                            : qStats.remaining === 1
                              ? 'text-yellow-300'
                              : 'text-emerald-400'
                      }`}
                    >
                      {s.noPass ? (
                        <span>
                          On No Pass List · <span className="font-mono tabular-nums">{qStats.remaining}</span>/{qStats.total} left
                        </span>
                      ) : (
                        <>
                          <span className="font-mono tabular-nums">{qStats.remaining}</span> of{' '}
                          <span className="font-mono tabular-nums">{qStats.total}</span> passes left (
                          {activeQuarter})
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleNoPass(s)}
                      title={s.noPass ? 'Remove from No Pass list' : 'Mark as No Pass'}
                      className={`px-2.5 py-1.5 font-bold text-xs rounded-lg border flex items-center gap-1 transition-colors whitespace-nowrap ${
                        s.noPass
                          ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border-rose-500/60'
                          : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-rose-300 border-neutral-700'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>{s.noPass ? 'No Pass ✓' : 'No Pass'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenHistory(s)}
                      className="px-2.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-yellow-300 font-bold text-xs rounded-lg border border-neutral-700 flex items-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>History</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between bg-black border border-neutral-800 rounded-xl px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    {Array.from({ length: qStats.total }).map((_, idx) => {
                      const available = idx < qStats.remaining;
                      return available ? (
                        <span key={idx} title="Available Pass" className="text-xl">
                          🎟️
                        </span>
                      ) : (
                        <span key={idx} title="Used Pass" className="text-xl opacity-30 grayscale">
                          ⚪
                        </span>
                      );
                    })}
                  </div>
                  <span className="text-sm font-black font-mono tabular-nums text-neutral-300">
                    {qStats.used}/{qStats.total} Used
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {s.isCurrentlyOut ? (
                    <button
                      type="button"
                      onClick={() => onMarkReturned(s)}
                      className="flex-1 py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm rounded-xl shadow-md active:scale-[0.98] transition-all whitespace-nowrap"
                    >
                      Mark Returned ({elapsedStr})
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={s.noPass || qStats.remaining === 0}
                      onClick={() => onUsePass(s)}
                      className={`flex-1 py-3 px-3.5 font-black text-sm rounded-xl transition-all whitespace-nowrap ${
                        s.noPass
                          ? 'bg-rose-950/60 text-rose-300/70 border border-rose-500/30 cursor-not-allowed'
                          : qStats.remaining === 0
                            ? 'bg-neutral-900 text-neutral-500 cursor-not-allowed'
                            : 'bg-yellow-400 hover:bg-yellow-300 text-black shadow-md active:scale-[0.98]'
                      }`}
                    >
                      {s.noPass
                        ? 'No Pass List'
                        : qStats.remaining === 0
                          ? 'No Passes Left'
                          : 'Use Pass'}
                    </button>
                  )}

                  {!s.isCurrentlyOut && (
                    <button
                      type="button"
                      disabled={s.noPass}
                      onClick={() => onToggleQueue(s)}
                      title={
                        s.noPass
                          ? 'Student is on the No Pass list'
                          : queuePos
                            ? 'Remove from Next Up line'
                            : 'Add to Next Up line'
                      }
                      className={`px-3 py-3 font-extrabold text-sm rounded-xl border transition-all whitespace-nowrap ${
                        s.noPass
                          ? 'bg-neutral-950 text-neutral-600 border-neutral-800 cursor-not-allowed'
                          : queuePos
                            ? 'bg-yellow-400/20 hover:bg-yellow-400/30 text-yellow-300 border-yellow-400/60'
                            : 'bg-neutral-900 hover:bg-neutral-800 text-yellow-300 border-neutral-700'
                      }`}
                    >
                      {queuePos ? `In Line #${queuePos}` : '+ Line'}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={qStats.used <= 0}
                    onClick={() => onRefundPass(s)}
                    title="Refund 1 Pass"
                    className={`px-3 py-3 font-extrabold text-sm rounded-xl border transition-all whitespace-nowrap ${
                      qStats.used <= 0
                        ? 'bg-neutral-950 text-neutral-600 border-neutral-800 cursor-not-allowed'
                        : 'bg-neutral-900 hover:bg-neutral-800 text-yellow-300 border-neutral-700'
                    }`}
                  >
                    +1 Pass
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
