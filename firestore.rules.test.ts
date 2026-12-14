/**
 * Payload-First Security TDD Spec for CHUH Tiger Classroom Assistant.
 * Verifies the "Dirty Dozen" attack vectors against the Firestore security rules invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string | null; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read',
    targetPath: '/classrooms/chuh-tigers',
    operation: 'get',
    auth: null,
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isAllowedTeacher() requires request.auth != null',
  },
  {
    id: 2,
    name: 'Unauthorized Email Domain User',
    targetPath: '/classrooms/chuh-tigers/sections/sec_p2/students/p2_1',
    operation: 'update',
    auth: { uid: 'u_student', email: 'student@chuh.org', email_verified: true },
    payload: { isCurrentlyOut: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: "email.lower() in ['ky_baker@chuh.org', 'j_kravitz@chuh.org']",
  },
  {
    id: 3,
    name: 'Unverified Email Spoof',
    targetPath: '/classrooms/chuh-tigers',
    operation: 'get',
    auth: { uid: 'u_spoof', email: 'ky_baker@chuh.org', email_verified: false },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Classroom Create',
    targetPath: '/classrooms/chuh-tigers',
    operation: 'create',
    auth: { uid: 'u_baker', email: 'ky_baker@chuh.org', email_verified: true },
    payload: {
      title: 'CHUH',
      activeQuarter: 'Q1',
      targetGroupSize: 4,
      targetGroupCount: 4,
      remainderStrategy: 'distribute',
      forceExactGroupCount: true,
      seeded: true,
      updatedByEmail: 'ky_baker@chuh.org',
      isAdminOverride: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidClassroom() keys().hasOnly([...])',
  },
  {
    id: 5,
    name: 'Shadow Field Injection on Student Update',
    targetPath: '/classrooms/chuh-tigers/sections/sec_p2/students/p2_1',
    operation: 'update',
    auth: { uid: 'u_kravitz', email: 'j_kravitz@chuh.org', email_verified: true },
    payload: { present: false, ghostField: 'hack' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'affectedKeys().hasOnly([...]) + isValidStudent()',
  },
  {
    id: 6,
    name: 'Email Audit Spoofing',
    targetPath: '/classrooms/chuh-tigers/sections/sec_p2/students/p2_1',
    operation: 'update',
    auth: { uid: 'u_baker', email: 'ky_baker@chuh.org', email_verified: true },
    payload: { present: false, updatedByEmail: 'j_kravitz@chuh.org' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'data.updatedByEmail.lower() == request.auth.token.email.lower()',
  },
  {
    id: 7,
    name: 'Client-Forged Timestamp',
    targetPath: '/classrooms/chuh-tigers',
    operation: 'update',
    auth: { uid: 'u_baker', email: 'ky_baker@chuh.org', email_verified: true },
    payload: { activeQuarter: 'Q2', updatedAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().updatedAt == request.time',
  },
  {
    id: 8,
    name: 'ID Poisoning on Student Path',
    targetPath: '/classrooms/chuh-tigers/sections/sec_p2/students/' + 'x'.repeat(200),
    operation: 'create',
    auth: { uid: 'u_baker', email: 'ky_baker@chuh.org', email_verified: true },
    payload: { name: 'Test' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: "isValidId(studentId) checks size <= 64 and ^[a-zA-Z0-9_\\-]+$",
  },
  {
    id: 9,
    name: 'Pass Counter Overflow',
    targetPath: '/classrooms/chuh-tigers/sections/sec_p2/students/p2_1',
    operation: 'update',
    auth: { uid: 'u_kravitz', email: 'j_kravitz@chuh.org', email_verified: true },
    payload: { q1Used: 999 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'data.q1Used >= 0 && data.q1Used <= data.q1Total',
  },
  {
    id: 10,
    name: 'Orphaned Student Creation',
    targetPath: '/classrooms/chuh-tigers/sections/missing_sec/students/st_99',
    operation: 'create',
    auth: { uid: 'u_baker', email: 'ky_baker@chuh.org', email_verified: true },
    payload: { id: 'st_99', name: 'Jordan' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'sectionExists(classroomId, sectionId)',
  },
  {
    id: 11,
    name: 'Unbounded Group Array DoS',
    targetPath: '/classrooms/chuh-tigers/sections/sec_p2',
    operation: 'update',
    auth: { uid: 'u_baker', email: 'ky_baker@chuh.org', email_verified: true },
    payload: { generatedGroups: new Array(50).fill({ id: 'g', name: 'Red', colorKey: 'red', studentIds: [] }) },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'data.generatedGroups.size() <= 12',
  },
  {
    id: 12,
    name: 'Immutable PassLog Tampering',
    targetPath: '/classrooms/chuh-tigers/sections/sec_p2/passLogs/log_1',
    operation: 'update',
    auth: { uid: 'u_baker', email: 'ky_baker@chuh.org', email_verified: true },
    payload: { action: 'Refunded (+1 Pass)' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'allow update: if false on passLogs',
  },
  {
    id: 13,
    name: 'Checklist Text Overflow & Orphan Guard',
    targetPath: '/classrooms/chuh-tigers/sections/missing_sec/checklistItems/chk_1',
    operation: 'create',
    auth: { uid: 'u_baker', email: 'ky_baker@chuh.org', email_verified: true },
    payload: {
      id: 'chk_1',
      text: 'x'.repeat(250),
      completed: false,
      order: 0,
      updatedByEmail: 'ky_baker@chuh.org',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidChecklistItem() enforces text.size() <= 200 and sectionExists()',
  },
  {
    id: 14,
    name: 'Section I Can Statement Overflow',
    targetPath: '/classrooms/chuh-tigers/sections/sec_p2',
    operation: 'update',
    auth: { uid: 'u_baker', email: 'ky_baker@chuh.org', email_verified: true },
    payload: {
      iCanStatement: 'x'.repeat(650),
      updatedByEmail: 'ky_baker@chuh.org',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidSection() enforces iCanStatement.size() <= 600',
  },
  {
    id: 15,
    name: 'Section Assignment Doc URL Injection',
    targetPath: '/classrooms/chuh-tigers/sections/sec_p2',
    operation: 'update',
    auth: { uid: 'u_baker', email: 'ky_baker@chuh.org', email_verified: true },
    payload: {
      assignmentDocUrl: 'https://evil.example.com/phish',
      updatedByEmail: 'ky_baker@chuh.org',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedByRule:
      'isValidSection() restricts assignmentDocUrl to empty or https://docs.google.com/... / https://drive.google.com/... (<= 500 chars)',
  },
];
