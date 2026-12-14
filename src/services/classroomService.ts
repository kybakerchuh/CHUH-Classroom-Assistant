import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  WriteBatch,
} from 'firebase/firestore';
import { CLASSROOM_ID, DEFAULT_TEACHER_SECTIONS } from '../constants';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ChecklistItem,
  ClassroomConfig,
  ColorKey,
  GroupItem,
  PassLightStatus,
  Quarter,
  RemainderStrategy,
  SoundButton,
  StudentRecord,
} from '../types';
import { cleanSingleChecklistLine } from '../utils/checklistFormat';
import { getQuarterPassStats, getQuarterUsedField, sanitizeFirestoreId } from '../utils/formatting';
import { parseGoogleDocLink } from '../utils/googleDocs';

const classroomDocRef = () => doc(db, 'classrooms', CLASSROOM_ID);
const sectionsColRef = () => collection(db, 'classrooms', CLASSROOM_ID, 'sections');
const sectionDocRef = (sectionId: string) =>
  doc(db, 'classrooms', CLASSROOM_ID, 'sections', sectionId);
const studentsColRef = (sectionId: string) =>
  collection(db, 'classrooms', CLASSROOM_ID, 'sections', sectionId, 'students');
const studentDocRef = (sectionId: string, studentId: string) =>
  doc(db, 'classrooms', CLASSROOM_ID, 'sections', sectionId, 'students', studentId);
const passLogsColRef = (sectionId: string) =>
  collection(db, 'classrooms', CLASSROOM_ID, 'sections', sectionId, 'passLogs');
const passLogDocRef = (sectionId: string, logId: string) =>
  doc(db, 'classrooms', CLASSROOM_ID, 'sections', sectionId, 'passLogs', logId);
const checklistItemsColRef = (sectionId: string) =>
  collection(db, 'classrooms', CLASSROOM_ID, 'sections', sectionId, 'checklistItems');
const checklistItemDocRef = (sectionId: string, itemId: string) =>
  doc(db, 'classrooms', CLASSROOM_ID, 'sections', sectionId, 'checklistItems', itemId);
const soundButtonDocRef = (buttonId: string) =>
  doc(db, 'classrooms', CLASSROOM_ID, 'soundButtons', buttonId);

function createUniqueId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

async function commitInChunks(operations: Array<(batch: WriteBatch) => void>): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = operations.slice(i, i + CHUNK_SIZE);
    slice.forEach((op) => op(batch));
    await batch.commit();
  }
}

export async function seedDefaultClassroom(email: string, resetExisting = false): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}`;
  try {
    if (resetExisting) {
      await wipeAllSectionsAndChildren();
    }

    const ops: Array<(batch: WriteBatch) => void> = [];

    ops.push((batch) => {
      batch.set(classroomDocRef(), {
        title: 'CHUH Tiger Classroom Assistant',
        activeQuarter: 'Q1',
        passLightStatus: 'green',
        targetGroupSize: 4,
        targetGroupCount: 4,
        remainderStrategy: 'distribute',
        forceExactGroupCount: true,
        seeded: true,
        updatedAt: serverTimestamp(),
        updatedByEmail: email,
      });
    });

    DEFAULT_TEACHER_SECTIONS.forEach((sec) => {
      ops.push((batch) => {
        batch.set(sectionDocRef(sec.id), {
          id: sec.id,
          name: sec.name,
          order: sec.order,
          generatedGroups: [],
          updatedAt: serverTimestamp(),
          updatedByEmail: email,
        });
      });

      sec.students.forEach((st, idx) => {
        ops.push((batch) => {
          batch.set(studentDocRef(sec.id, st.id), {
            id: st.id,
            name: st.name,
            order: idx,
            present: true,
            isCurrentlyOut: false,
            outAtMs: null,
            noPass: false,
            queuedAtMs: null,
            q1Total: 4,
            q1Used: 0,
            q2Total: 4,
            q2Used: 0,
            q3Total: 4,
            q3Used: 0,
            q4Total: 4,
            q4Used: 0,
            updatedAt: serverTimestamp(),
            updatedByEmail: email,
          });
        });
      });
    });

    await commitInChunks(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function wipeAllSectionsAndChildren(): Promise<void> {
  const secSnap = await getDocs(query(sectionsColRef(), limit(50)));
  const deleteOps: Array<(batch: WriteBatch) => void> = [];

  for (const secDoc of secSnap.docs) {
    const secId = secDoc.id;
    const studentsSnap = await getDocs(query(studentsColRef(secId), limit(500)));
    studentsSnap.docs.forEach((stDoc) => {
      deleteOps.push((batch) => batch.delete(stDoc.ref));
    });

    const logsSnap = await getDocs(query(passLogsColRef(secId), limit(500)));
    logsSnap.docs.forEach((logDoc) => {
      deleteOps.push((batch) => batch.delete(logDoc.ref));
    });

    const checklistSnap = await getDocs(query(checklistItemsColRef(secId), limit(500)));
    checklistSnap.docs.forEach((chkDoc) => {
      deleteOps.push((batch) => batch.delete(chkDoc.ref));
    });

    deleteOps.push((batch) => batch.delete(secDoc.ref));
  }

  if (deleteOps.length > 0) {
    await commitInChunks(deleteOps);
  }
}

export async function updateClassroomQuarter(quarter: Quarter, email: string): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}`;
  try {
    await updateDoc(classroomDocRef(), {
      activeQuarter: quarter,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePassLightStatus(
  passLightStatus: PassLightStatus,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}`;
  try {
    await updateDoc(classroomDocRef(), {
      passLightStatus,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateClassroomSettings(
  patch: Partial<
    Pick<
      ClassroomConfig,
      'targetGroupSize' | 'targetGroupCount' | 'remainderStrategy' | 'forceExactGroupCount'
    >
  >,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}`;
  try {
    await updateDoc(classroomDocRef(), {
      ...patch,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createSection(name: string, order: number, email: string): Promise<string> {
  const sectionId = createUniqueId('sec');
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}`;
  try {
    const batch = writeBatch(db);
    batch.set(sectionDocRef(sectionId), {
      id: sectionId,
      name: name.trim().slice(0, 100),
      order,
      generatedGroups: [],
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
    await batch.commit();
    return sectionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function renameSection(sectionId: string, name: string, email: string): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}`;
  try {
    await updateDoc(sectionDocRef(sectionId), {
      name: name.trim().slice(0, 100),
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSectionICanStatement(
  sectionId: string,
  iCanStatement: string,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}`;
  const cleaned = iCanStatement.trim().slice(0, 600);
  try {
    await updateDoc(sectionDocRef(sectionId), {
      iCanStatement: cleaned,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSectionAssignmentDocUrl(
  sectionId: string,
  assignmentDocUrl: string,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}`;
  const trimmed = assignmentDocUrl.trim();
  const parsed = trimmed ? parseGoogleDocLink(trimmed) : null;
  if (trimmed && !parsed) {
    throw new Error('Please paste a valid Google Docs, Slides, Sheets, or Drive link.');
  }
  const normalizedUrl = parsed ? parsed.canonicalUrl.slice(0, 500) : '';
  try {
    await updateDoc(sectionDocRef(sectionId), {
      assignmentDocUrl: normalizedUrl,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSectionWithChildren(sectionId: string): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}`;
  try {
    const deleteOps: Array<(batch: WriteBatch) => void> = [];
    const studentsSnap = await getDocs(query(studentsColRef(sectionId), limit(500)));
    studentsSnap.docs.forEach((d) => deleteOps.push((batch) => batch.delete(d.ref)));
    const logsSnap = await getDocs(query(passLogsColRef(sectionId), limit(500)));
    logsSnap.docs.forEach((d) => deleteOps.push((batch) => batch.delete(d.ref)));
    const checklistSnap = await getDocs(query(checklistItemsColRef(sectionId), limit(500)));
    checklistSnap.docs.forEach((d) => deleteOps.push((batch) => batch.delete(d.ref)));
    deleteOps.push((batch) => batch.delete(sectionDocRef(sectionId)));
    await commitInChunks(deleteOps);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveGeneratedGroups(
  sectionId: string,
  generatedGroups: GroupItem[],
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}`;
  try {
    const safeGroups = generatedGroups.slice(0, 12).map((g) => ({
      id: sanitizeFirestoreId(g.id, 'grp'),
      name: g.name.slice(0, 60),
      colorKey: g.colorKey,
      studentIds: g.studentIds.slice(0, 60),
    }));
    await updateDoc(sectionDocRef(sectionId), {
      generatedGroups: safeGroups,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addStudentsToSection(
  sectionId: string,
  names: string[],
  startingOrder: number,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students`;
  try {
    const ops: Array<(batch: WriteBatch) => void> = [];
    names.forEach((rawName, idx) => {
      const cleanName = rawName.trim().slice(0, 80);
      if (!cleanName) return;
      const studentId = createUniqueId(`st_${idx}`);
      ops.push((batch) => {
        batch.set(studentDocRef(sectionId, studentId), {
          id: studentId,
          name: cleanName,
          order: startingOrder + idx,
          present: true,
          isCurrentlyOut: false,
          outAtMs: null,
          noPass: false,
          queuedAtMs: null,
          q1Total: 4,
          q1Used: 0,
          q2Total: 4,
          q2Used: 0,
          q3Total: 4,
          q3Used: 0,
          q4Total: 4,
          q4Used: 0,
          updatedAt: serverTimestamp(),
          updatedByEmail: email,
        });
      });
    });
    if (ops.length > 0) {
      await commitInChunks(ops);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleStudentAttendance(
  sectionId: string,
  studentId: string,
  present: boolean,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students/${studentId}`;
  try {
    await updateDoc(studentDocRef(sectionId, studentId), {
      present,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleStudentNoPass(
  sectionId: string,
  student: StudentRecord,
  noPass: boolean,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students/${student.id}`;
  try {
    await updateDoc(studentDocRef(sectionId, student.id), {
      noPass,
      ...(noPass && student.queuedAtMs !== null ? { queuedAtMs: null } : {}),
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setStudentRestroomQueue(
  sectionId: string,
  studentId: string,
  queuedAtMs: number | null,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students/${studentId}`;
  try {
    await updateDoc(studentDocRef(sectionId, studentId), {
      queuedAtMs,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function swapStudentQueueOrder(
  sectionId: string,
  firstStudent: StudentRecord,
  secondStudent: StudentRecord,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students`;
  try {
    const firstTs = firstStudent.queuedAtMs ?? Date.now();
    let secondTs = secondStudent.queuedAtMs ?? firstTs + 1;
    if (firstTs === secondTs) {
      secondTs = firstTs + 1;
    }

    const batch = writeBatch(db);
    batch.update(studentDocRef(sectionId, firstStudent.id), {
      queuedAtMs: secondTs,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
    batch.update(studentDocRef(sectionId, secondStudent.id), {
      queuedAtMs: firstTs,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearSectionRestroomQueue(
  sectionId: string,
  queuedStudents: StudentRecord[],
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students`;
  try {
    const ops: Array<(batch: WriteBatch) => void> = queuedStudents.map((st) => (batch) => {
      batch.update(studentDocRef(sectionId, st.id), {
        queuedAtMs: null,
        updatedAt: serverTimestamp(),
        updatedByEmail: email,
      });
    });
    if (ops.length > 0) {
      await commitInChunks(ops);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentFromSection(
  sectionId: string,
  studentId: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students/${studentId}`;
  try {
    await deleteDoc(studentDocRef(sectionId, studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearSectionRoster(sectionId: string, email: string): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students`;
  try {
    const ops: Array<(batch: WriteBatch) => void> = [];
    const studentsSnap = await getDocs(query(studentsColRef(sectionId), limit(500)));
    studentsSnap.docs.forEach((d) => ops.push((batch) => batch.delete(d.ref)));
    ops.push((batch) =>
      batch.update(sectionDocRef(sectionId), {
        generatedGroups: [],
        updatedAt: serverTimestamp(),
        updatedByEmail: email,
      }),
    );
    await commitInChunks(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllRostersForNewYear(email: string): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections`;
  try {
    const secSnap = await getDocs(query(sectionsColRef(), limit(50)));
    const ops: Array<(batch: WriteBatch) => void> = [];
    for (const secDoc of secSnap.docs) {
      const secId = secDoc.id;
      const studentsSnap = await getDocs(query(studentsColRef(secId), limit(500)));
      studentsSnap.docs.forEach((d) => ops.push((batch) => batch.delete(d.ref)));
      const logsSnap = await getDocs(query(passLogsColRef(secId), limit(500)));
      logsSnap.docs.forEach((d) => ops.push((batch) => batch.delete(d.ref)));
      ops.push((batch) =>
        batch.update(secDoc.ref, {
          generatedGroups: [],
          updatedAt: serverTimestamp(),
          updatedByEmail: email,
        }),
      );
    }
    if (ops.length > 0) {
      await commitInChunks(ops);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function useStudentPass(
  sectionId: string,
  student: StudentRecord,
  quarter: Quarter,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students/${student.id}`;
  try {
    const stats = getQuarterPassStats(student, quarter);
    if (student.isCurrentlyOut || student.noPass || stats.used >= stats.total) return;

    const nowMs = Date.now();
    const usedField = getQuarterUsedField(quarter);
    const logId = createUniqueId('log');

    const batch = writeBatch(db);
    batch.update(studentDocRef(sectionId, student.id), {
      isCurrentlyOut: true,
      outAtMs: nowMs,
      ...(student.queuedAtMs !== null ? { queuedAtMs: null } : {}),
      [usedField]: stats.used + 1,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
    batch.set(passLogDocRef(sectionId, logId), {
      id: logId,
      studentId: student.id,
      studentName: student.name,
      quarter,
      action: 'Used Pass',
      outAtMs: nowMs,
      returnedAtMs: null,
      durationSec: null,
      recordedBy: email,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markStudentReturned(
  sectionId: string,
  student: StudentRecord,
  quarter: Quarter,
  email: string,
): Promise<number> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students/${student.id}`;
  try {
    const nowMs = Date.now();
    const durationSec =
      student.outAtMs && student.outAtMs > 0
        ? Math.min(86400, Math.max(0, Math.round((nowMs - student.outAtMs) / 1000)))
        : 0;
    const logId = createUniqueId('log');

    const batch = writeBatch(db);
    batch.update(studentDocRef(sectionId, student.id), {
      isCurrentlyOut: false,
      outAtMs: null,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
    batch.set(passLogDocRef(sectionId, logId), {
      id: logId,
      studentId: student.id,
      studentName: student.name,
      quarter,
      action: 'Returned',
      outAtMs: student.outAtMs ?? nowMs,
      returnedAtMs: nowMs,
      durationSec,
      recordedBy: email,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return durationSec;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function refundStudentPass(
  sectionId: string,
  student: StudentRecord,
  quarter: Quarter,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students/${student.id}`;
  try {
    const stats = getQuarterPassStats(student, quarter);
    if (stats.used <= 0) return;

    const usedField = getQuarterUsedField(quarter);
    const logId = createUniqueId('log');

    const batch = writeBatch(db);
    batch.update(studentDocRef(sectionId, student.id), {
      [usedField]: stats.used - 1,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
    batch.set(passLogDocRef(sectionId, logId), {
      id: logId,
      studentId: student.id,
      studentName: student.name,
      quarter,
      action: 'Refunded (+1 Pass)',
      outAtMs: Date.now(),
      returnedAtMs: null,
      durationSec: null,
      recordedBy: email,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resetQuarterPassesForSection(
  sectionId: string,
  students: StudentRecord[],
  quarter: Quarter,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/students`;
  try {
    const usedField = getQuarterUsedField(quarter);
    const ops: Array<(batch: WriteBatch) => void> = [];

    students.forEach((student) => {
      ops.push((batch) => {
        batch.update(studentDocRef(sectionId, student.id), {
          [usedField]: 0,
          isCurrentlyOut: false,
          outAtMs: null,
          updatedAt: serverTimestamp(),
          updatedByEmail: email,
        });
      });
    });

    const logId = createUniqueId('reset');
    ops.push((batch) => {
      batch.set(passLogDocRef(sectionId, logId), {
        id: logId,
        studentId: 'quarter_reset',
        studentName: 'All Students',
        quarter,
        action: 'Quarter Reset',
        outAtMs: Date.now(),
        returnedAtMs: null,
        durationSec: null,
        recordedBy: email,
        createdAt: serverTimestamp(),
      });
    });

    await commitInChunks(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

interface LegacyStudentShape {
  id?: string;
  name?: string;
  present?: boolean;
  isCurrentlyOut?: boolean;
  outAt?: number | null;
  outAtMs?: number | null;
  noPass?: boolean;
  queuedAtMs?: number | null;
  passes?: Record<
    string,
    {
      total?: number;
      used?: number;
    }
  >;
  q1Total?: number;
  q1Used?: number;
  q2Total?: number;
  q2Used?: number;
  q3Total?: number;
  q3Used?: number;
  q4Total?: number;
  q4Used?: number;
}

interface LegacySectionShape {
  id?: string;
  name?: string;
  roster?: LegacyStudentShape[];
  generatedGroups?: Array<{
    id?: string;
    name?: string;
    colorKey?: string;
    students?: Array<{ id?: string }>;
    studentIds?: string[];
  }>;
}

interface LegacyBackupShape {
  activeQuarter?: string;
  sections?: LegacySectionShape[];
  settings?: {
    targetGroupSize?: number;
    targetGroupCount?: number;
    remainderStrategy?: RemainderStrategy;
    forceExactGroupCount?: boolean;
  };
}

export async function importLegacyBackupIntoFirestore(
  rawState: LegacyBackupShape,
  email: string,
): Promise<number> {
  const path = `classrooms/${CLASSROOM_ID}`;
  if (!rawState || !Array.isArray(rawState.sections) || rawState.sections.length === 0) {
    throw new Error('Backup file does not contain any valid class sections.');
  }

  try {
    await wipeAllSectionsAndChildren();
    const ops: Array<(batch: WriteBatch) => void> = [];

    const activeQuarter: Quarter =
      rawState.activeQuarter === 'Q2' ||
      rawState.activeQuarter === 'Q3' ||
      rawState.activeQuarter === 'Q4'
        ? rawState.activeQuarter
        : 'Q1';

    ops.push((batch) => {
      batch.set(classroomDocRef(), {
        title: 'CHUH Tiger Classroom Assistant',
        activeQuarter,
        passLightStatus: 'green',
        targetGroupSize: Math.min(20, Math.max(1, Number(rawState.settings?.targetGroupSize) || 4)),
        targetGroupCount: Math.min(12, Math.max(1, Number(rawState.settings?.targetGroupCount) || 4)),
        remainderStrategy: rawState.settings?.remainderStrategy === 'extra' ? 'extra' : 'distribute',
        forceExactGroupCount: rawState.settings?.forceExactGroupCount !== false,
        seeded: true,
        updatedAt: serverTimestamp(),
        updatedByEmail: email,
      });
    });

    let importedStudents = 0;

    rawState.sections.forEach((sec, secIdx) => {
      const secId = sanitizeFirestoreId(sec.id || `sec_${secIdx}`, `sec_${secIdx}`);
      const safeGroups = (sec.generatedGroups || []).slice(0, 12).map((g, gIdx) => {
        const colorKey =
          g.colorKey === 'red' ||
          g.colorKey === 'orange' ||
          g.colorKey === 'blue' ||
          g.colorKey === 'yellow' ||
          g.colorKey === 'green' ||
          g.colorKey === 'purple'
            ? g.colorKey
            : 'red';
        const studentIds = Array.isArray(g.studentIds)
          ? g.studentIds
          : Array.isArray(g.students)
            ? g.students
                .map((st) => sanitizeFirestoreId(st.id || '', 'st'))
                .filter(Boolean)
            : [];
        return {
          id: sanitizeFirestoreId(g.id || `grp_${gIdx}`, `grp_${gIdx}`),
          name: (g.name || 'Group').slice(0, 60),
          colorKey,
          studentIds: studentIds.slice(0, 60),
        };
      });

      ops.push((batch) => {
        batch.set(sectionDocRef(secId), {
          id: secId,
          name: (sec.name || `Class ${secIdx + 1}`).slice(0, 100),
          order: secIdx,
          generatedGroups: safeGroups,
          updatedAt: serverTimestamp(),
          updatedByEmail: email,
        });
      });

      (sec.roster || []).forEach((st, stIdx) => {
        const stId = sanitizeFirestoreId(st.id || `st_${secIdx}_${stIdx}`, `st_${stIdx}`);
        const q1Total = Math.min(20, Math.max(1, st.q1Total ?? st.passes?.Q1?.total ?? 4));
        const q2Total = Math.min(20, Math.max(1, st.q2Total ?? st.passes?.Q2?.total ?? 4));
        const q3Total = Math.min(20, Math.max(1, st.q3Total ?? st.passes?.Q3?.total ?? 4));
        const q4Total = Math.min(20, Math.max(1, st.q4Total ?? st.passes?.Q4?.total ?? 4));

        const q1Used = Math.min(q1Total, Math.max(0, st.q1Used ?? st.passes?.Q1?.used ?? 0));
        const q2Used = Math.min(q2Total, Math.max(0, st.q2Used ?? st.passes?.Q2?.used ?? 0));
        const q3Used = Math.min(q3Total, Math.max(0, st.q3Used ?? st.passes?.Q3?.used ?? 0));
        const q4Used = Math.min(q4Total, Math.max(0, st.q4Used ?? st.passes?.Q4?.used ?? 0));

        const isOut = Boolean(st.isCurrentlyOut);
        const outAtMs = isOut ? Number(st.outAtMs ?? st.outAt ?? Date.now()) : null;

        importedStudents++;
        ops.push((batch) => {
          batch.set(studentDocRef(secId, stId), {
            id: stId,
            name: (st.name || `Student ${stIdx + 1}`).slice(0, 80),
            order: stIdx,
            present: st.present !== false,
            isCurrentlyOut: isOut,
            outAtMs,
            noPass: Boolean(st.noPass),
            queuedAtMs:
              typeof st.queuedAtMs === 'number' && st.queuedAtMs > 0 ? st.queuedAtMs : null,
            q1Total,
            q1Used,
            q2Total,
            q2Used,
            q3Total,
            q3Used,
            q4Total,
            q4Used,
            updatedAt: serverTimestamp(),
            updatedByEmail: email,
          });
        });
      });
    });

    await commitInChunks(ops);
    return importedStudents;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addSoundButton(
  input: {
    label: string;
    emoji: string;
    colorKey: ColorKey;
    kind: 'builtin' | 'myinstants' | 'audio_url';
    source: string;
    order: number;
  },
  email: string,
): Promise<SoundButton> {
  const buttonId = createUniqueId('snd');
  const path = `classrooms/${CLASSROOM_ID}/soundButtons/${buttonId}`;
  const cleanLabel = input.label.trim().slice(0, 50) || 'Sound Button';
  const cleanEmoji = input.emoji.trim().slice(0, 16) || '🔊';
  const cleanSource = input.source.trim().slice(0, 500);
  const safeOrder = Math.min(500, Math.max(0, Math.floor(input.order)));

  try {
    await setDoc(soundButtonDocRef(buttonId), {
      id: buttonId,
      label: cleanLabel,
      emoji: cleanEmoji,
      colorKey: input.colorKey,
      kind: input.kind,
      source: cleanSource,
      order: safeOrder,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });

    return {
      id: buttonId,
      label: cleanLabel,
      emoji: cleanEmoji,
      colorKey: input.colorKey,
      kind: input.kind,
      source: cleanSource,
      order: safeOrder,
      updatedByEmail: email,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSoundButtonAudioUrl(
  buttonId: string,
  audioUrl: string,
  email: string,
): Promise<void> {
  const cleanSource = audioUrl.trim().slice(0, 500);
  if (!cleanSource.startsWith('https://')) return;
  try {
    await updateDoc(soundButtonDocRef(buttonId), {
      kind: 'audio_url',
      source: cleanSource,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch {
    // Non-fatal background upgrade
  }
}

export async function deleteSoundButton(buttonId: string): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/soundButtons/${buttonId}`;
  try {
    await deleteDoc(soundButtonDocRef(buttonId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addChecklistItemsToSection(
  sectionId: string,
  texts: string[],
  startingOrder: number,
  email: string,
): Promise<number> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/checklistItems`;
  try {
    const ops: Array<(batch: WriteBatch) => void> = [];
    let addedCount = 0;

    texts.forEach((rawText, idx) => {
      const cleaned = cleanSingleChecklistLine(rawText);
      if (!cleaned) return;
      const itemId = createUniqueId(`chk_${idx}`);
      const safeOrder = Math.min(500, Math.max(0, Math.floor(startingOrder + addedCount)));
      addedCount++;
      ops.push((batch) => {
        batch.set(checklistItemDocRef(sectionId, itemId), {
          id: itemId,
          text: cleaned,
          completed: false,
          order: safeOrder,
          updatedAt: serverTimestamp(),
          updatedByEmail: email,
        });
      });
    });

    if (ops.length > 0) {
      await commitInChunks(ops);
    }
    return addedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleChecklistItem(
  sectionId: string,
  itemId: string,
  completed: boolean,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/checklistItems/${itemId}`;
  try {
    await updateDoc(checklistItemDocRef(sectionId, itemId), {
      completed,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateChecklistItemText(
  sectionId: string,
  itemId: string,
  text: string,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/checklistItems/${itemId}`;
  const cleaned = cleanSingleChecklistLine(text);
  if (!cleaned) return;
  try {
    await updateDoc(checklistItemDocRef(sectionId, itemId), {
      text: cleaned,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function swapChecklistItemOrder(
  sectionId: string,
  firstItem: ChecklistItem,
  secondItem: ChecklistItem,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/checklistItems`;
  try {
    const firstOrder = Math.min(500, Math.max(0, Math.floor(firstItem.order)));
    let secondOrder = Math.min(500, Math.max(0, Math.floor(secondItem.order)));
    if (firstOrder === secondOrder) {
      secondOrder = firstOrder < 500 ? firstOrder + 1 : firstOrder - 1;
    }

    const batch = writeBatch(db);
    batch.update(checklistItemDocRef(sectionId, firstItem.id), {
      order: secondOrder,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
    batch.update(checklistItemDocRef(sectionId, secondItem.id), {
      order: firstOrder,
      updatedAt: serverTimestamp(),
      updatedByEmail: email,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChecklistItem(sectionId: string, itemId: string): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/checklistItems/${itemId}`;
  try {
    await deleteDoc(checklistItemDocRef(sectionId, itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setAllChecklistItemsCompleted(
  sectionId: string,
  items: ChecklistItem[],
  completed: boolean,
  email: string,
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/checklistItems`;
  try {
    const ops: Array<(batch: WriteBatch) => void> = items
      .filter((item) => item.completed !== completed)
      .map((item) => (batch) => {
        batch.update(checklistItemDocRef(sectionId, item.id), {
          completed,
          updatedAt: serverTimestamp(),
          updatedByEmail: email,
        });
      });

    if (ops.length > 0) {
      await commitInChunks(ops);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChecklistItems(
  sectionId: string,
  items: ChecklistItem[],
): Promise<void> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/checklistItems`;
  try {
    const ops: Array<(batch: WriteBatch) => void> = items.map((item) => (batch) => {
      batch.delete(checklistItemDocRef(sectionId, item.id));
    });
    if (ops.length > 0) {
      await commitInChunks(ops);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getSectionChecklistItems(sectionId: string): Promise<ChecklistItem[]> {
  const path = `classrooms/${CLASSROOM_ID}/sections/${sectionId}/checklistItems`;
  try {
    const snap = await getDocs(query(checklistItemsColRef(sectionId), limit(150)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          text: String(data.text || ''),
          completed: Boolean(data.completed),
          order: Number(data.order ?? 0),
          updatedByEmail: String(data.updatedByEmail || ''),
        };
      })
      .sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function copyChecklistToSections(
  targetSectionIds: string[],
  items: ChecklistItem[],
  options: { replaceExisting: boolean; resetCompleted: boolean; iCanStatementToCopy?: string },
  email: string,
): Promise<number> {
  const path = `classrooms/${CLASSROOM_ID}/sections`;
  if (targetSectionIds.length === 0 || items.length === 0) return 0;

  try {
    const ops: Array<(batch: WriteBatch) => void> = [];
    const cleanedICan =
      typeof options.iCanStatementToCopy === 'string'
        ? options.iCanStatementToCopy.trim().slice(0, 600)
        : undefined;

    for (const targetSectionId of targetSectionIds) {
      const existingSnap = await getDocs(query(checklistItemsColRef(targetSectionId), limit(500)));
      let baseOrder = 0;

      if (options.replaceExisting) {
        existingSnap.docs.forEach((docSnap) => {
          ops.push((batch) => batch.delete(docSnap.ref));
        });
      } else {
        const maxOrder = existingSnap.docs.reduce((max, docSnap) => {
          const ord = Number(docSnap.data().order ?? 0);
          return Math.max(max, Number.isFinite(ord) ? ord : 0);
        }, -1);
        baseOrder = maxOrder + 1;
      }

      if (cleanedICan) {
        ops.push((batch) => {
          batch.update(sectionDocRef(targetSectionId), {
            iCanStatement: cleanedICan,
            updatedAt: serverTimestamp(),
            updatedByEmail: email,
          });
        });
      }

      items.forEach((item, idx) => {
        const cleanText = cleanSingleChecklistLine(item.text);
        if (!cleanText) return;
        const newId = createUniqueId(`chk_${idx}`);
        const safeOrder = Math.min(500, Math.max(0, Math.floor(baseOrder + idx)));
        ops.push((batch) => {
          batch.set(checklistItemDocRef(targetSectionId, newId), {
            id: newId,
            text: cleanText,
            completed: options.resetCompleted ? false : Boolean(item.completed),
            order: safeOrder,
            updatedAt: serverTimestamp(),
            updatedByEmail: email,
          });
        });
      });
    }

    if (ops.length > 0) {
      await commitInChunks(ops);
    }
    return targetSectionIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
