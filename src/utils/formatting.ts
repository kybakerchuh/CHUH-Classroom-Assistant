import { ALLOWED_TEACHER_EMAILS } from '../constants';
import { Quarter, StudentRecord } from '../types';

export function isAllowedTeacherEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return ALLOWED_TEACHER_EMAILS.some((allowed) => allowed.toLowerCase() === normalized);
}

export function formatElapsedDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationFromSeconds(totalSec: number | null): string {
  if (totalSec === null || totalSec < 0) return '00:00';
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDateTimeShort(ms: number | null): string {
  if (!ms) return '';
  return new Date(ms).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTimeShort(ms: number | null): string {
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function parseImportedStudentName(rawLine: string, firstNameOnly: boolean): string {
  let line = rawLine.trim();
  if (!line) return '';
  line = line.replace(/\d{1,2}\/\d{1,2}\/\d{2,4}\s*-?/g, '').trim();
  if (!firstNameOnly) return line.slice(0, 80);

  if (line.includes(',')) {
    const afterComma = line.split(',').slice(1).join(',').trim();
    const tokens = afterComma.split(/\s+/).filter(Boolean);
    return (tokens[0] || line).slice(0, 80);
  }
  const tokens = line.split(/\s+/).filter(Boolean);
  return (tokens[0] || line).slice(0, 80);
}

export function getQuarterPassStats(
  student: StudentRecord,
  quarter: Quarter,
): { total: number; used: number; remaining: number } {
  switch (quarter) {
    case 'Q1':
      return {
        total: student.q1Total,
        used: student.q1Used,
        remaining: Math.max(0, student.q1Total - student.q1Used),
      };
    case 'Q2':
      return {
        total: student.q2Total,
        used: student.q2Used,
        remaining: Math.max(0, student.q2Total - student.q2Used),
      };
    case 'Q3':
      return {
        total: student.q3Total,
        used: student.q3Used,
        remaining: Math.max(0, student.q3Total - student.q3Used),
      };
    case 'Q4':
      return {
        total: student.q4Total,
        used: student.q4Used,
        remaining: Math.max(0, student.q4Total - student.q4Used),
      };
  }
}

export function getQuarterUsedField(
  quarter: Quarter,
): 'q1Used' | 'q2Used' | 'q3Used' | 'q4Used' {
  switch (quarter) {
    case 'Q1':
      return 'q1Used';
    case 'Q2':
      return 'q2Used';
    case 'Q3':
      return 'q3Used';
    case 'Q4':
      return 'q4Used';
  }
}

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 64);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}
