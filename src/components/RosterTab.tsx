import React, { useState } from 'react';
import { Ban, Trash2, UserPlus, Upload } from 'lucide-react';
import { ClassSection, StudentRecord } from '../types';
import { parseImportedStudentName } from '../utils/formatting';

interface RosterTabProps {
  section: ClassSection | null;
  students: StudentRecord[];
  onAddStudents: (names: string[]) => void;
  onToggleAttendance: (student: StudentRecord) => void;
  onToggleNoPass: (student: StudentRecord) => void;
  onDeleteStudent: (student: StudentRecord) => void;
  onClearRoster: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const RosterTab: React.FC<RosterTabProps> = ({
  section,
  students,
  onAddStudents,
  onToggleAttendance,
  onToggleNoPass,
  onDeleteStudent,
  onClearRoster,
  onToast,
}) => {
  const [newName, setNewName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [firstNameOnly, setFirstNameOnly] = useState(true);

  const presentCount = students.filter((s) => s.present).length;

  const handleAddSingle = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddStudents([trimmed]);
    setNewName('');
  };

  const handleBulkImport = () => {
    const text = bulkText.trim();
    if (!text) return;
    const names = text
      .split(/[\r\n]+/)
      .map((line) => parseImportedStudentName(line, firstNameOnly))
      .filter(Boolean);

    if (names.length === 0) {
      onToast('No valid student names found to import.', 'error');
      return;
    }
    onAddStudents(names);
    setBulkText('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Column: Add / Import */}
      <div className="space-y-6">
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
          <h3 className="font-black text-yellow-300 text-xl flex items-center gap-2">
            <UserPlus className="w-5 h-5" />
            <span>Add Student</span>
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddSingle();
              }}
              placeholder="e.g. Jordan"
              className="flex-1 bg-black border border-neutral-700 rounded-xl px-4 py-2.5 text-base text-neutral-100 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddSingle}
              className="px-5 py-2.5 bg-yellow-400 hover:bg-yellow-300 text-black font-black text-base rounded-xl transition-colors"
            >
              Add
            </button>
          </div>
          <p className="text-sm text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3.5 py-2.5 font-medium">
            Changes sync immediately to Firestore for both co-teachers while keeping all existing
            passes intact.
          </p>
        </div>

        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
          <h3 className="font-black text-yellow-300 text-xl flex items-center gap-2">
            <Upload className="w-5 h-5" />
            <span>Bulk Import Roster</span>
          </h3>
          <p className="text-sm text-neutral-300">
            Paste student rows from your school roster (one student per line):
          </p>
          <textarea
            rows={6}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={'Smith, Jordan A 09\nJohnson, Maya K 09\nWilliams-Davis, Alex M 09 08/21/2026 -'}
            className="w-full bg-black border border-neutral-700 rounded-xl p-3.5 text-sm text-neutral-100 focus:ring-2 focus:ring-yellow-400 focus:outline-none font-mono"
          />
          <label className="flex items-start gap-2.5 text-sm text-neutral-300 font-semibold cursor-pointer select-none">
            <input
              type="checkbox"
              checked={firstNameOnly}
              onChange={(e) => setFirstNameOnly(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-yellow-400 rounded cursor-pointer shrink-0"
            />
            <span>
              First names only (auto-strips &ldquo;Last, First&rdquo;, middle initials, grades &amp;
              dates)
            </span>
          </label>
          <button
            type="button"
            onClick={handleBulkImport}
            className="w-full py-3 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-sm sm:text-base rounded-xl border border-yellow-400/35 transition-colors"
          >
            Import Roster
          </button>
        </div>

        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 shadow-xl flex items-center justify-between gap-3">
          <div>
            <span className="text-base font-bold text-neutral-200 block">Clear Active Roster</span>
            <span className="text-sm text-neutral-400">Remove all students in this class</span>
          </div>
          <button
            type="button"
            onClick={onClearRoster}
            disabled={students.length === 0}
            className="px-4 py-2 bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 text-rose-300 font-bold text-sm rounded-xl border border-rose-500/30 transition-colors whitespace-nowrap shrink-0"
          >
            Clear Roster
          </button>
        </div>
      </div>

      {/* Right Column: Roster List */}
      <div className="lg:col-span-2 bg-neutral-950 border border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col space-y-4">
        <div className="flex flex-wrap items-center justify-between border-b border-neutral-800 pb-4 gap-3">
          <div>
            <h3 className="font-black text-2xl text-white">
              Roster: {section?.name || 'No Section'}
            </h3>
            <p className="text-sm sm:text-base text-neutral-400 mt-0.5">
              Toggle student attendance to include/exclude from color shuffling
            </p>
          </div>
          <span className="text-base sm:text-lg font-black font-mono tabular-nums text-yellow-300 shrink-0">
            {presentCount} / {students.length} Present
          </span>
        </div>

        {students.length === 0 ? (
          <div className="p-8 text-center text-neutral-400 font-bold text-base space-y-2">
            <div className="text-4xl">📋</div>
            <div>No students in this class period yet.</div>
            <div className="text-sm text-neutral-500">
              Add individual students or paste your class list on the left.
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
            {students.map((s, idx) => (
              <div
                key={s.id}
                className="p-3 sm:p-3.5 bg-black border border-neutral-800 rounded-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:border-yellow-400/50 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-sm sm:text-base font-black font-mono tabular-nums text-neutral-500 w-8 shrink-0">
                    #{idx + 1}
                  </span>
                  <span
                    className={`font-extrabold text-lg sm:text-xl truncate ${
                      s.present ? 'text-white' : 'text-neutral-500 line-through'
                    }`}
                  >
                    {s.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-auto">
                  <button
                    type="button"
                    onClick={() => onToggleNoPass(s)}
                    title={s.noPass ? 'Remove from No Pass list' : 'Mark as No Pass'}
                    className={`px-3 py-1.5 rounded-lg text-sm font-bold border flex items-center gap-1.5 transition-all whitespace-nowrap ${
                      s.noPass
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                        : 'bg-neutral-900 text-neutral-400 hover:text-rose-300 border-neutral-800'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{s.noPass ? 'No Pass ✓' : 'No Pass'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleAttendance(s)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${
                      s.present
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                    }`}
                  >
                    {s.present ? '✓ Present' : '✕ Absent'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteStudent(s)}
                    className="p-2 text-neutral-500 hover:text-rose-400 transition-colors"
                    title="Delete Student"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
