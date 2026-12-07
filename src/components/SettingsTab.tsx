import React, { useRef, useState } from 'react';
import { Download, Upload, FileSpreadsheet, Pencil, Trash2, Globe } from 'lucide-react';
import { ALLOWED_TEACHER_EMAILS } from '../constants';
import { ClassSection, ClassroomConfig, RemainderStrategy } from '../types';

interface SettingsTabProps {
  config: ClassroomConfig;
  sections: ClassSection[];
  onUpdateSettings: (patch: Partial<ClassroomConfig>) => void;
  onCreateSection: (name: string) => void;
  onOpenRenameSection: (section: ClassSection) => void;
  onDeleteSection: (section: ClassSection) => void;
  onRestoreDefaults: () => void;
  onClearAllRosters: () => void;
  onDownloadJSONBackup: () => void;
  onImportBackupFile: (file: File) => void;
  onExportFullYearCSV: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  config,
  sections,
  onUpdateSettings,
  onCreateSection,
  onOpenRenameSection,
  onDeleteSection,
  onRestoreDefaults,
  onClearAllRosters,
  onDownloadJSONBackup,
  onImportBackupFile,
  onExportFullYearCSV,
}) => {
  const [newSectionName, setNewSectionName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCreate = () => {
    const trimmed = newSectionName.trim();
    if (!trimmed) return;
    onCreateSection(trimmed);
    setNewSectionName('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Grouping Parameters & Backup */}
      <div className="space-y-6">
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
          <h3 className="font-black text-yellow-300 text-2xl border-b border-neutral-800 pb-3">
            Grouping Parameters
          </h3>

          <div className="space-y-2.5">
            <label className="block text-sm sm:text-base font-bold text-neutral-200">
              Quick Size Presets (Students / Group)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {[2, 3, 4, 5, 6].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onUpdateSettings({ targetGroupSize: sz })}
                  className={`py-2.5 font-black text-sm rounded-xl border transition-all ${
                    config.targetGroupSize === sz
                      ? 'bg-yellow-400 text-black border-yellow-400 shadow-md'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-yellow-300 border-yellow-400/35 opacity-90'
                  }`}
                >
                  {sz === 2 ? 'Pairs (2)' : sz === 3 ? 'Trios (3)' : sz}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="block text-sm sm:text-base font-bold text-neutral-200">
              Quick Group Presets (Total # of Groups)
            </label>
            <div className="grid grid-cols-6 gap-2">
              {[2, 3, 4, 5, 6, 8].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onUpdateSettings({ targetGroupCount: cnt })}
                  className={`py-2.5 font-black text-sm sm:text-base rounded-xl border transition-all ${
                    config.targetGroupCount === cnt
                      ? 'bg-yellow-400 text-black border-yellow-400 shadow-md'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-yellow-300 border-yellow-400/35 opacity-90'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-neutral-800">
            <div>
              <label
                htmlFor="forceExactToggle"
                className="text-sm sm:text-base font-bold text-neutral-200"
              >
                Force Exact Group Count
              </label>
              <p className="text-sm text-neutral-400 mt-0.5">
                Always generate the exact # of groups even if some end up empty
              </p>
            </div>
            <input
              id="forceExactToggle"
              type="checkbox"
              checked={config.forceExactGroupCount}
              onChange={(e) => onUpdateSettings({ forceExactGroupCount: e.target.checked })}
              className="w-5 h-5 accent-yellow-400 cursor-pointer rounded shrink-0"
            />
          </div>

          <div className="space-y-2 pt-2">
            <label className="block text-sm sm:text-base font-bold text-neutral-200">
              Leftover Student Rule
            </label>
            <select
              value={config.remainderStrategy}
              onChange={(e) =>
                onUpdateSettings({ remainderStrategy: e.target.value as RemainderStrategy })
              }
              className="w-full bg-black border border-neutral-700 text-neutral-100 text-sm sm:text-base rounded-xl p-3 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
            >
              <option value="distribute">Distribute evenly across groups (Recommended)</option>
              <option value="extra">Create an extra smaller group</option>
            </select>
          </div>
        </div>

        {/* Backup, Restore & Full-Year Export */}
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg sm:text-xl font-black text-emerald-300">
              Data Backup &amp; Google Site Import
            </h3>
            <span className="text-sm font-semibold text-neutral-400 shrink-0">
              Cloud Sync Active
            </span>
          </div>
          <p className="text-sm text-neutral-300 leading-relaxed">
            Import a saved <code className="text-yellow-300">.json</code> or{' '}
            <code className="text-yellow-300">.html</code> snapshot from your previous Google Site to
            migrate existing pass counts, or download a fresh backup anytime.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.html,.htm"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportBackupFile(file);
              e.target.value = '';
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onDownloadJSONBackup}
              className="py-3 px-4 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-extrabold text-sm rounded-xl border border-emerald-500/40 transition-colors flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Download Backup (.json)</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="py-3 px-4 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-sm rounded-xl border border-yellow-400/35 transition-colors flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>Import Backup (.json / .html)</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onExportFullYearCSV}
            className="w-full py-3 px-4 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 font-extrabold text-sm rounded-xl border border-neutral-700 transition-colors flex items-center justify-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Export All Periods Q1–Q4 Restroom Report (.csv)</span>
          </button>
        </div>
      </div>

      {/* Right: Class Sections Manager & GitHub Hosting Info */}
      <div className="space-y-6">
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
          <div className="flex flex-wrap items-center justify-between border-b border-neutral-800 pb-3 gap-2">
            <h3 className="font-black text-yellow-300 text-2xl">Class Sections Manager</h3>
            <span className="text-sm text-neutral-400 font-semibold">
              Add, Rename or Remove Periods
            </span>
          </div>

          <div className="space-y-2">
            <label className="block text-sm sm:text-base font-bold text-neutral-200">
              Add New Class Period
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreate();
                }}
                placeholder="e.g. Period 4 - Honors Geometry"
                className="flex-1 bg-black border border-neutral-700 rounded-xl px-4 py-2.5 text-sm sm:text-base text-neutral-100 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCreate}
                className="px-5 py-2.5 bg-yellow-400 hover:bg-yellow-300 text-black font-black text-sm sm:text-base rounded-xl transition-colors whitespace-nowrap"
              >
                Add Class
              </button>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="block text-sm sm:text-base font-bold text-neutral-200">
              Active Schedule
            </label>
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {sections.map((sec) => (
                <div
                  key={sec.id}
                  className="p-3.5 bg-black border border-neutral-800 rounded-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-extrabold text-base sm:text-lg text-yellow-300 truncate">
                      {sec.name}
                    </div>
                    <div className="text-sm text-neutral-400">
                      Updated by {sec.updatedByEmail}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-auto">
                    <button
                      type="button"
                      onClick={() => onOpenRenameSection(sec)}
                      className="px-3 py-1.5 bg-yellow-400/20 text-yellow-300 hover:bg-yellow-400/30 rounded-lg text-sm font-bold border border-yellow-400/35 flex items-center gap-1.5 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Rename</span>
                    </button>
                    {sections.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteSection(sec)}
                        className="px-3 py-1.5 bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 rounded-lg text-sm font-bold border border-rose-500/30 flex items-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-800 space-y-2.5">
            <label className="block text-sm sm:text-base font-bold text-yellow-300">
              School Year Rollover Tools
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onRestoreDefaults}
                className="flex-1 py-3 px-4 bg-neutral-900 hover:bg-neutral-800 text-yellow-300 font-extrabold text-sm rounded-xl border border-yellow-400/35 transition-colors"
              >
                Restore Default Schedule &amp; Rosters
              </button>
              <button
                type="button"
                onClick={onClearAllRosters}
                className="flex-1 py-3 px-4 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-extrabold text-sm rounded-xl border border-rose-500/30 transition-colors"
              >
                Clear All Rosters for New Year
              </button>
            </div>
          </div>
        </div>

        {/* GitHub Pages & Co-Teacher Access Card */}
        <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-3">
          <h3 className="font-black text-yellow-300 text-lg sm:text-xl flex items-center gap-2">
            <Globe className="w-5 h-5" />
            <span>GitHub Pages &amp; Co-Teacher Access</span>
          </h3>
          <p className="text-sm text-neutral-300 leading-relaxed">
            This repository includes a GitHub Actions workflow (
            <code className="text-yellow-300">.github/workflows/deploy.yml</code>) for GitHub Pages.
            After enabling Pages in your GitHub repository settings, add your{' '}
            <code className="text-yellow-300">&lt;username&gt;.github.io</code> domain to Firebase
            Authentication &rarr; Authorized Domains so both{' '}
            <span className="font-mono text-white">{ALLOWED_TEACHER_EMAILS[0]}</span> and{' '}
            <span className="font-mono text-white">{ALLOWED_TEACHER_EMAILS[1]}</span> can sign in
            and sync in real time.
          </p>
        </div>
      </div>
    </div>
  );
};
