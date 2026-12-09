import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { X, AlertTriangle, ExternalLink, Copy } from 'lucide-react';
import { QUARTERS } from '../constants';
import { PassLog, Quarter, StudentRecord } from '../types';
import { playFanfareSound, playTickSound } from '../utils/audio';
import {
  formatDateTimeShort,
  formatDurationFromSeconds,
  formatTimeShort,
  getQuarterPassStats,
} from '../utils/formatting';

interface PassHistoryModalProps {
  student: StudentRecord | null;
  passLogs: PassLog[];
  onClose: () => void;
}

export const PassHistoryModal: React.FC<PassHistoryModalProps> = ({
  student,
  passLogs,
  onClose,
}) => {
  const [quarterFilter, setQuarterFilter] = useState<'ALL' | Quarter>('ALL');

  if (!student) return null;

  const studentLogs = passLogs.filter((l) => l.studentId === student.id);
  const filteredLogs =
    quarterFilter === 'ALL'
      ? studentLogs
      : studentLogs.filter((l) => l.quarter === quarterFilter);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl animate-popIn relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-white"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="flex items-center gap-3 border-b border-neutral-800 pb-3">
          <div className="w-10 h-10 rounded-xl bg-yellow-400 text-black flex items-center justify-center font-black text-xl">
            📜
          </div>
          <div>
            <h3 className="text-xl font-black text-white">{student.name} — Pass History</h3>
            <p className="text-xs text-neutral-400">Full Q1–Q4 timestamped restroom pass logs</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-black p-1 rounded-xl border border-neutral-800">
          {(['ALL', ...QUARTERS] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuarterFilter(q)}
              className={`flex-1 py-1.5 font-black text-xs rounded-lg transition-colors ${
                quarterFilter === q ? 'bg-yellow-400 text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {q === 'ALL' ? 'All (Q1–Q4)' : q}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-2 text-center text-xs">
          {QUARTERS.map((q) => {
            const st = getQuarterPassStats(student, q);
            return (
              <div key={q} className="bg-black border border-neutral-800 rounded-xl p-2">
                <div className="font-black text-yellow-300">{q}</div>
                <div className="text-[11px] text-neutral-300 font-bold font-mono">
                  {st.used}/{st.total} Used
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1 text-xs">
          {filteredLogs.length === 0 ? (
            <div className="text-center py-8 text-neutral-500 font-bold">
              No restroom pass activity recorded yet.
            </div>
          ) : (
            filteredLogs.map((log) => {
              const when = formatDateTimeShort(log.outAtMs || log.createdAtMs || null);
              const retTime = log.returnedAtMs ? formatTimeShort(log.returnedAtMs) : null;
              const durLabel =
                log.durationSec !== null ? formatDurationFromSeconds(log.durationSec) : null;
              return (
                <div
                  key={log.id}
                  className="p-2.5 bg-black border border-neutral-800 rounded-xl flex items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-yellow-400/20 text-yellow-300 font-black rounded text-[10px]">
                        {log.quarter}
                      </span>
                      <span className="font-extrabold text-neutral-200">{log.action}</span>
                    </div>
                    <div className="text-[11px] text-neutral-400 font-mono">
                      {when}
                      {retTime && ` → Returned ${retTime}${durLabel ? ` (${durLabel})` : ''}`}
                    </div>
                    <div className="text-[10px] text-neutral-500">Recorded by {log.recordedBy}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-xs rounded-xl border border-yellow-400/35 transition-all"
        >
          Close History
        </button>
      </div>
    </div>
  );
};

interface RandomPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: StudentRecord[];
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const RandomPickerModal: React.FC<RandomPickerModalProps> = ({
  isOpen,
  onClose,
  students,
  onToast,
}) => {
  const [pickedName, setPickedName] = useState('Ready?');
  const [isWinner, setIsWinner] = useState(false);
  const [isRolling, setIsRolling] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const handleRoll = () => {
    if (isRolling) return;
    const present = students.filter((s) => s.present);
    if (present.length === 0) {
      onToast('No present students in roster!', 'error');
      return;
    }

    setIsRolling(true);
    setIsWinner(false);

    let counter = 0;
    let speed = 40;
    const totalSteps = 20 + Math.floor(Math.random() * 10);

    const step = () => {
      const picked = present[Math.floor(Math.random() * present.length)];
      setPickedName(picked.name);
      playTickSound();
      counter++;

      if (counter >= totalSteps) {
        setIsRolling(false);
        setIsWinner(true);
        playFanfareSound();
        void confetti({
          particleCount: 60,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#facc15', '#ffffff', '#eab308'],
        });
      } else {
        speed += 12;
        timeoutRef.current = window.setTimeout(step, speed);
      }
    };

    step();
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-6 shadow-2xl animate-popIn relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-white"
        >
          <X className="w-6 h-6" />
        </button>

        <img
          src="./assets/aistudio/images_8270e23a.jpg"
          alt="Heights Tigers logo"
          className="w-16 h-16 rounded-full object-cover bg-white ring-2 ring-yellow-400 mx-auto shadow-lg"
        />

        <div className="space-y-1">
          <h3 className="text-2xl font-black text-white">Tiger Random Picker</h3>
          <p className="text-xs text-neutral-400">Picks a random present student from the roster</p>
        </div>

        <div
          className={`bg-black border-2 border-yellow-400/50 rounded-2xl py-8 px-4 text-yellow-300 font-black text-2xl sm:text-3xl min-h-[100px] flex items-center justify-center shadow-inner ${
            isWinner ? 'animate-tigerGlow' : ''
          }`}
        >
          {pickedName}
        </div>

        <button
          type="button"
          disabled={isRolling}
          onClick={handleRoll}
          className="w-full py-3 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 disabled:opacity-70 text-black font-black text-base rounded-xl shadow-lg active:scale-[0.99] transition-all"
        >
          {isRolling ? 'Picking...' : 'Roll Student'}
        </button>
      </div>
    </div>
  );
};

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl animate-popIn">
        <div className="w-14 h-14 rounded-2xl bg-yellow-400/20 border border-yellow-400/40 text-yellow-300 mx-auto flex items-center justify-center">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <div>
          <h3 className="text-xl font-black text-white">{title}</h3>
          <p className="text-xs text-neutral-400 mt-1.5 leading-relaxed">{message}</p>
        </div>
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-3 bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs rounded-xl shadow-lg transition-all"
          >
            Yes, Confirm
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 bg-neutral-900 text-neutral-300 hover:text-white font-extrabold text-xs rounded-xl transition-all"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

interface EditSectionModalProps {
  sectionName: string | null;
  onSave: (newName: string) => void;
  onClose: () => void;
}

export const EditSectionModal: React.FC<EditSectionModalProps> = ({
  sectionName,
  onSave,
  onClose,
}) => {
  const [value, setValue] = useState(sectionName || '');

  useEffect(() => {
    if (sectionName !== null) setValue(sectionName);
  }, [sectionName]);

  if (sectionName === null) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl animate-popIn relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-white"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="flex items-center gap-3 border-b border-neutral-800 pb-3">
          <div className="w-10 h-10 rounded-xl bg-yellow-400 text-black flex items-center justify-center font-black text-xl">
            ✏️
          </div>
          <div>
            <h3 className="text-xl font-black text-white">Rename Class Period</h3>
            <p className="text-xs text-neutral-400">Update section name for the schedule</p>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold text-yellow-300">Class Period Name</label>
          <input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && value.trim()) onSave(value.trim());
            }}
            placeholder="e.g. Period 4 - Honors Geometry"
            className="w-full bg-black border border-neutral-700 rounded-xl p-3 text-sm text-white focus:ring-2 focus:ring-yellow-400 focus:outline-none"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              if (value.trim()) onSave(value.trim());
            }}
            className="flex-1 py-3 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-black text-sm rounded-xl shadow-lg transition-all"
          >
            Save Changes
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 bg-neutral-900 text-neutral-300 hover:text-white font-bold text-sm rounded-xl transition-all"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

interface RemoteFallbackModalProps {
  remoteUrl: string | null;
  onClose: () => void;
  onCopySuccess: () => void;
}

export const RemoteFallbackModal: React.FC<RemoteFallbackModalProps> = ({
  remoteUrl,
  onClose,
  onCopySuccess,
}) => {
  if (!remoteUrl) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(remoteUrl);
      onCopySuccess();
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="bg-neutral-950 border-2 border-yellow-400 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl animate-popIn relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-white"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="space-y-1.5 pr-6">
          <h3 className="text-xl font-black text-white">Open Primary Screen Remote</h3>
          <p className="text-sm text-neutral-300 leading-relaxed">
            Your browser blocked the automatic pop-up window. Click below to open the Remote
            Control in a separate window or tab, then drag it onto your primary screen.
          </p>
        </div>

        <div className="space-y-2.5">
          <a
            href={remoteUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="w-full py-3 px-4 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-black text-sm rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open Remote Window</span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="w-full py-2.5 px-4 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-bold text-sm rounded-xl border border-yellow-400/35 flex items-center justify-center gap-2 transition-colors"
          >
            <Copy className="w-4 h-4" />
            <span>Copy Remote Link</span>
          </button>
        </div>
      </div>
    </div>
  );
};

