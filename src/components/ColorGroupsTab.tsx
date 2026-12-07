import React, { useState } from 'react';
import { RefreshCw, Download, Copy, Printer, X } from 'lucide-react';
import { COLOR_DEFINITIONS } from '../constants';
import { ClassSection, GroupItem, StudentRecord } from '../types';

interface ColorGroupsTabProps {
  section: ClassSection | null;
  students: StudentRecord[];
  onGenerateGroups: () => void;
  onUpdateGroups: (groups: GroupItem[]) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const ColorGroupsTab: React.FC<ColorGroupsTabProps> = ({
  section,
  students,
  onGenerateGroups,
  onUpdateGroups,
  onToast,
}) => {
  const [dragInfo, setDragInfo] = useState<{ groupIdx: number; studentIdx: number } | null>(null);
  const [dragOverGroupIdx, setDragOverGroupIdx] = useState<number | null>(null);

  const studentById = new Map<string, StudentRecord>();
  students.forEach((s) => studentById.set(s.id, s));

  const groups = section?.generatedGroups ?? [];

  const handleDropStudent = (targetGroupIdx: number) => {
    setDragOverGroupIdx(null);
    if (!dragInfo || dragInfo.groupIdx === targetGroupIdx) {
      setDragInfo(null);
      return;
    }

    const nextGroups = groups.map((g) => ({
      ...g,
      studentIds: [...g.studentIds],
    }));

    const sourceGroup = nextGroups[dragInfo.groupIdx];
    const targetGroup = nextGroups[targetGroupIdx];
    if (!sourceGroup || !targetGroup) {
      setDragInfo(null);
      return;
    }

    const [movedId] = sourceGroup.studentIds.splice(dragInfo.studentIdx, 1);
    if (movedId) {
      targetGroup.studentIds.push(movedId);
      onUpdateGroups(nextGroups);
      const movedStudent = studentById.get(movedId);
      onToast(`Moved ${movedStudent?.name || 'student'} to ${targetGroup.name}`);
    }
    setDragInfo(null);
  };

  const handleRemoveFromGroup = (groupIdx: number, studentIdx: number) => {
    const nextGroups = groups.map((g) => ({
      ...g,
      studentIds: [...g.studentIds],
    }));
    const target = nextGroups[groupIdx];
    if (!target) return;
    const [removedId] = target.studentIds.splice(studentIdx, 1);
    if (removedId) {
      onUpdateGroups(nextGroups);
      const removedStudent = studentById.get(removedId);
      onToast(`Removed ${removedStudent?.name || 'student'} from ${target.name}`);
    }
  };

  const handleExportCSV = () => {
    if (!section || groups.length === 0) {
      onToast('No groups to export!', 'error');
      return;
    }
    let csv = 'Group Name,Student Name\n';
    groups.forEach((g) => {
      g.studentIds.forEach((sid) => {
        const st = studentById.get(sid);
        if (st) {
          csv += `"${g.name.replace(/"/g, '""')}","${st.name.replace(/"/g, '""')}"\n`;
        }
      });
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${section.name.replace(/[^a-z0-9]/gi, '_')}_Groups.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Groups CSV exported!');
  };

  const handleCopyText = async () => {
    if (!section || groups.length === 0) {
      onToast('No groups to copy!', 'error');
      return;
    }
    let text = `CHUH Heights High School - ${section.name}\nGenerated Color Groups\n\n`;
    groups.forEach((g) => {
      const names = g.studentIds
        .map((sid) => studentById.get(sid)?.name)
        .filter((n): n is string => Boolean(n));
      text += `--- ${g.name} (${names.length} students) ---\n`;
      names.forEach((name) => {
        text += `• ${name}\n`;
      });
      text += '\n';
    });
    try {
      await navigator.clipboard.writeText(text);
      onToast('Groups copied to clipboard!');
    } catch {
      onToast('Unable to copy automatically', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-xl no-print">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onGenerateGroups}
            className="px-6 py-3 bg-gradient-to-r from-yellow-300 to-yellow-400 hover:from-yellow-200 hover:to-yellow-300 text-black font-black text-sm rounded-xl shadow-lg shadow-yellow-400/20 flex items-center gap-2 active:scale-[0.98] transition-all whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4 stroke-[2.5]" />
            <span>Generate Color Groups</span>
          </button>
          <span className="text-xs font-bold text-neutral-400 hidden sm:inline">
            {groups.length} Color Group{groups.length === 1 ? '' : 's'} Created
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 font-bold text-xs rounded-xl border border-neutral-700 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-yellow-400" />
            <span>CSV Export</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="px-3.5 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 font-bold text-xs rounded-xl border border-neutral-700 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Copy className="w-4 h-4 text-yellow-400" />
            <span>Copy Text</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 font-bold text-xs rounded-xl border border-neutral-700 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-yellow-400" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="py-12 text-center bg-neutral-950/90 border border-neutral-800 rounded-2xl px-4">
          <img
            src="./assets/aistudio/images_8270e23a.jpg"
            alt="Heights Tigers logo"
            className="w-14 h-14 rounded-full object-cover bg-white ring-2 ring-yellow-400 mx-auto mb-3"
          />
          <h3 className="text-lg font-black text-yellow-300">No Color Groups Generated Yet</h3>
          <p className="text-xs text-neutral-400 mt-1 max-w-md mx-auto">
            Click &ldquo;Generate Color Groups&rdquo; above to shuffle present students into Red,
            Orange, Blue, Yellow, Green &amp; Purple groups. Updates sync live for both co-teachers.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {groups.map((group, groupIdx) => {
            const color = COLOR_DEFINITIONS[group.colorKey] || COLOR_DEFINITIONS.red;
            const resolvedStudents = group.studentIds
              .map((sid, sIdx) => ({
                student: studentById.get(sid),
                sIdx,
              }))
              .filter(
                (entry): entry is { student: StudentRecord; sIdx: number } =>
                  Boolean(entry.student),
              );

            return (
              <div
                key={group.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverGroupIdx(groupIdx);
                }}
                onDragLeave={() => setDragOverGroupIdx(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropStudent(groupIdx);
                }}
                className={`bg-neutral-950 border-2 ${color.cardBorder} rounded-2xl p-4 flex flex-col shadow-xl transition-all group-card ${
                  dragOverGroupIdx === groupIdx ? 'ring-2 ring-yellow-400' : ''
                }`}
              >
                <div className="flex items-center justify-between border-b border-neutral-800 pb-3 mb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg" aria-hidden="true">
                      {color.dot}
                    </span>
                    <h3
                      className={`font-black text-base ${color.headerText} uppercase tracking-wide truncate`}
                    >
                      {group.name}
                    </h3>
                  </div>
                  <span
                    className={`text-xs font-black ${color.badgeBg} text-black px-2.5 py-0.5 rounded-full font-mono`}
                  >
                    {resolvedStudents.length}
                  </span>
                </div>

                <div className="space-y-2 flex-1 min-h-[100px]">
                  {resolvedStudents.length === 0 ? (
                    <div className="text-xs text-neutral-500 italic text-center py-8">
                      Drag students here
                    </div>
                  ) : (
                    resolvedStudents.map(({ student, sIdx }) => (
                      <div
                        key={`${student.id}_${sIdx}`}
                        draggable
                        onDragStart={() => setDragInfo({ groupIdx, studentIdx: sIdx })}
                        className="p-2.5 bg-black rounded-xl border border-neutral-800 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing hover:border-yellow-400 transition-all group/item"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-2.5 h-2.5 rounded-full ${color.badgeBg} shrink-0`} />
                          <span className="font-bold text-xs text-neutral-200 truncate">
                            {student.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFromGroup(groupIdx, sIdx)}
                          title="Remove from group"
                          className="opacity-60 group-hover/item:opacity-100 text-neutral-400 hover:text-rose-400 p-0.5 transition-opacity"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
