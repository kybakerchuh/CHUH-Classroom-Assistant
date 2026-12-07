import React, { useState } from 'react';
import { Search, FileSpreadsheet, RotateCcw, History } from 'lucide-react';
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
  onResetQuarter,
  onOpenHistory,
  onExportFullYearCSV,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<RestroomFilter>('all');

  let totalUsedInQuarter = 0;
  let currentlyOutCount = 0;
  students.forEach((s) => {
    const st = getQuarterPassStats(s, activeQuarter);
    totalUsedInQuarter += st.used;
    if (s.isCurrentlyOut) currentlyOutCount++;
  });

  const filteredStudents = students.filter((s) => {
    const st = getQuarterPassStats(s, activeQuarter);
    if (searchQuery.trim() && !s.name.toLowerCase().includes(searchQuery.trim().toLowerCase())) {
      return false;
    }
    if (filter === 'out' && !s.isCurrentlyOut) return false;
    if (filter === 'low' && st.remaining > 1) return false;
    return true;
  });

  const handleExportQuarterCSV = () => {
    if (!section) return;
    const dateTag = new Date().toISOString().slice(0, 10);
    let csv = 'Class Period,Quarter,Student Name,Passes Used,Passes Remaining,Recent Logs\n';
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
      csv += `"${section.name.replace(/"/g, '""')}","${activeQuarter}","${s.name.replace(/"/g, '""')}",${qStats.used},${qStats.remaining},"${studentLogs.replace(/"/g, '""')}"\n`;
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
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-neutral-800 pb-4">
          <div>
            <h2 className="text-2xl sm:text-[26px] font-black text-yellow-300">
              Quarterly Restroom Pass Tracker
            </h2>
            <p className="text-sm text-neutral-300 mt-1">
              Every student receives 4 passes per quarter. All usage, elapsed time, and refunds sync
              live across co-teacher devices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-black p-1.5 rounded-xl border border-neutral-800 self-start lg:self-auto">
            {QUARTERS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSwitchQuarter(q)}
                className={`px-4 py-2.5 font-black text-sm rounded-lg transition-all whitespace-nowrap ${
                  activeQuarter === q
                    ? 'bg-yellow-400 text-black shadow-md'
                    : 'text-neutral-400 hover:text-white'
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

      {/* Search, Filter & CSV Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3.5">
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
              { id: 'low', label: '0–1 Passes Left' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`px-4 py-2.5 text-sm font-extrabold rounded-xl transition-all whitespace-nowrap ${
                filter === btn.id
                  ? 'bg-yellow-400 text-black shadow-sm'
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

            return (
              <div
                key={s.id}
                className={`bg-neutral-950 border-2 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all ${
                  s.isCurrentlyOut
                    ? isOverFiveMin
                      ? 'border-rose-400 shadow-lg shadow-rose-500/15'
                      : 'border-yellow-400 shadow-lg shadow-yellow-400/15'
                    : 'border-neutral-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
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
                    </div>
                    <div
                      className={`text-sm sm:text-base font-bold mt-1 ${
                        qStats.remaining === 0
                          ? 'text-rose-400'
                          : qStats.remaining === 1
                            ? 'text-yellow-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      <span className="font-mono tabular-nums">{qStats.remaining}</span> of{' '}
                      <span className="font-mono tabular-nums">{qStats.total}</span> passes left (
                      {activeQuarter})
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenHistory(s)}
                    className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 hover:text-yellow-300 font-bold text-xs rounded-lg border border-neutral-700 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>History</span>
                  </button>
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

                <div className="flex items-center gap-2.5">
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
                      disabled={qStats.remaining === 0}
                      onClick={() => onUsePass(s)}
                      className={`flex-1 py-3 px-4 font-black text-sm rounded-xl transition-all whitespace-nowrap ${
                        qStats.remaining === 0
                          ? 'bg-neutral-900 text-neutral-500 cursor-not-allowed'
                          : 'bg-yellow-400 hover:bg-yellow-300 text-black shadow-md active:scale-[0.98]'
                      }`}
                    >
                      {qStats.remaining === 0 ? 'No Passes Left' : 'Use Pass'}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={qStats.used <= 0}
                    onClick={() => onRefundPass(s)}
                    title="Refund 1 Pass"
                    className={`px-4 py-3 font-extrabold text-sm rounded-xl border transition-all whitespace-nowrap ${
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
