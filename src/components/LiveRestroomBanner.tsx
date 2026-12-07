import React from 'react';
import { StudentRecord } from '../types';
import { formatElapsedDuration } from '../utils/formatting';

interface LiveRestroomBannerProps {
  outStudents: StudentRecord[];
  nowMs: number;
  onMarkReturned: (student: StudentRecord) => void;
  compact?: boolean;
}

export const LiveRestroomBanner: React.FC<LiveRestroomBannerProps> = ({
  outStudents,
  nowMs,
  onMarkReturned,
  compact = false,
}) => {
  if (outStudents.length === 0) return null;

  if (compact) {
    return (
      <div className="mb-2 bg-neutral-950 border-2 border-yellow-400 rounded-xl px-3 py-2 shadow-lg flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base" aria-hidden="true">
            🚻
          </span>
          <span className="font-bold text-yellow-300">Out to Restroom:</span>
          <div className="flex flex-wrap items-center gap-2">
            {outStudents.map((s) => {
              const elapsedMs = s.outAtMs ? Math.max(0, nowMs - s.outAtMs) : 0;
              const isOverFiveMin = elapsedMs >= 5 * 60 * 1000;
              return (
                <span
                  key={s.id}
                  className={`inline-flex items-center gap-2 bg-black border rounded-lg px-2.5 py-1 ${
                    isOverFiveMin ? 'border-rose-400' : 'border-yellow-400/50'
                  }`}
                >
                  <strong className="text-white">{s.name}</strong>
                  <span
                    className={`font-mono font-black ${
                      isOverFiveMin ? 'text-rose-400' : 'text-yellow-300'
                    }`}
                  >
                    {formatElapsedDuration(elapsedMs)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onMarkReturned(s)}
                    className="px-2 py-0.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded text-[11px] transition-colors whitespace-nowrap"
                  >
                    Return
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-neutral-950 border-2 border-yellow-400/90 rounded-2xl p-3.5 sm:p-4 shadow-xl flex items-center justify-between gap-4 flex-wrap animate-popIn no-print">
      <div className="flex items-center gap-3 w-full">
        <div className="w-10 h-10 rounded-xl bg-yellow-400 text-black flex items-center justify-center font-black text-xl shrink-0">
          🚻
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 text-sm">
            <span className="font-black text-yellow-300 tracking-wide">
              Currently Out to Restroom
            </span>
            <span className="text-neutral-500" aria-hidden="true">
              ·
            </span>
            <span className="font-bold text-neutral-300">
              {outStudents.length} Student{outStudents.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="text-sm sm:text-base font-extrabold text-white flex flex-wrap gap-2.5">
            {outStudents.map((s) => {
              const elapsedMs = s.outAtMs ? Math.max(0, nowMs - s.outAtMs) : 0;
              const isOverFiveMin = elapsedMs >= 5 * 60 * 1000;
              return (
                <div
                  key={s.id}
                  className={`inline-flex items-center gap-3 bg-black border rounded-xl px-3.5 py-2 text-sm ${
                    isOverFiveMin ? 'border-rose-400/80' : 'border-yellow-400/50'
                  }`}
                >
                  <span className="font-black text-white">{s.name}</span>
                  <span
                    className={`font-mono tabular-nums font-black px-2 py-0.5 rounded-lg ${
                      isOverFiveMin
                        ? 'text-rose-300 bg-rose-500/20'
                        : 'text-yellow-300 bg-yellow-400/15'
                    }`}
                  >
                    {formatElapsedDuration(elapsedMs)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onMarkReturned(s)}
                    className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs sm:text-sm rounded-lg transition-colors whitespace-nowrap"
                  >
                    Mark Returned
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
