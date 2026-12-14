# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Verified Teacher Allowlist**: Only authenticated users with `email_verified == true` and an email matching `ky_baker@chuh.org` or `j_kravitz@chuh.org` (case-insensitive) may read or write any classroom, section, student, pass log, or soundboard button document.
2. **Classroom Singleton Containment**: Only the canonical classroom ID `chuh-tigers` is writable/readable.
3. **Master Gate Relational Integrity**: Sections and soundButtons cannot exist without `/classrooms/{classroomId}`, students cannot exist without their parent `/sections/{sectionId}`, and passLogs cannot exist without both their parent section and referenced student.
4. **Identity Integrity**: Every `updatedByEmail` and `recordedBy` field must strictly match the authenticated teacher's verified email (`request.auth.token.email`).
5. **Temporal Integrity**: `updatedAt` and `createdAt` must equal `request.time` on writes.
6. **Immutable Pass Logs**: `passLogs` entries are append-only audit logs (except deletion when resetting/clearing a section); `createdAt`, `studentId`, and `recordedBy` cannot be altered after creation.
7. **Volumetric & Type Bounds**: All IDs match `^[a-zA-Z0-9_\-]+$` (`<= 64` chars), names `<= 80–100` chars, checklist item text `<= 200` chars (`order` `0..500`), soundboard URLs require `https://` (`<= 500` chars), `generatedGroups <= 12`, and `q[1-4]Used` is bounded between `0` and `q[1-4]Total` (`<= 20`).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read/Write**: Request with `auth: null` reading `/classrooms/chuh-tigers`. -> **PERMISSION_DENIED**.
2. **Unauthorized Email**: Authenticated user `random_student@chuh.org` with `email_verified: true` attempting to read or write a student pass. -> **PERMISSION_DENIED**.
3. **Unverified Email Spoof**: User with `email: 'ky_baker@chuh.org'` and `email_verified: false` attempting any read/write. -> **PERMISSION_DENIED**.
4. **Shadow Field Injection on Classroom**: Authorized teacher sending `{ ..., isAdminOverride: true }` on `/classrooms/chuh-tigers`. -> **PERMISSION_DENIED** (`hasOnly` rejection).
5. **Shadow Field Injection on Student Update**: Authorized teacher updating `present` while injecting `ghostField: "hack"` in `update`. -> **PERMISSION_DENIED** (`affectedKeys().hasOnly(...)` rejection).
6. **Email Audit Spoofing**: `ky_baker@chuh.org` trying to write `updatedByEmail: "j_kravitz@chuh.org"`. -> **PERMISSION_DENIED**.
7. **Client-Forged Timestamp**: Authorized teacher sending `updatedAt: new Date(2020, 0, 1)` instead of `serverTimestamp()` (`request.time`). -> **PERMISSION_DENIED**.
8. **ID Poisoning**: Creating a student or checklist item with ID `invalid/id/../../root` or a 200-char string. -> **PERMISSION_DENIED** (`isValidId`).
9. **Pass Counter Overflow / Negative Value**: Setting `q1Used: -1` or `q1Used: 999` exceeding `q1Total`. -> **PERMISSION_DENIED**.
10. **Orphaned Subcollection Creation**: Creating a student or checklist item under a non-existent `sectionId`. -> **PERMISSION_DENIED** (`exists()` Master Gate).
11. **Unbounded Group Array DoS**: Updating `generatedGroups` with 50 groups (`> 12`). -> **PERMISSION_DENIED**.
12. **PassLog Tampering**: Attempting to update an existing `passLogs/{logId}` document to falsify `action` or `createdAt`. -> **PERMISSION_DENIED** (`allow update: if false`).
13. **Checklist Text Overflow / Shadow Field**: Creating or updating a `checklistItems/{itemId}` doc with >200 chars or unapproved keys. -> **PERMISSION_DENIED**.
14. **Section I Can Statement Overflow**: Updating `iCanStatement` on `sections/{sectionId}` with >600 chars or non-string value. -> **PERMISSION_DENIED** (`isValidSection`).
15. **Section Assignment Doc URL Scheme Injection**: Updating `assignmentDocUrl` on `sections/{sectionId}` with `javascript:...`, `http://...`, non-Google URL, or >500 chars. -> **PERMISSION_DENIED** (`isValidSection`).

