export type Quarter = 'Q1' | 'Q2' | 'Q3' | 'Q4';

export type PassLightStatus = 'green' | 'yellow' | 'red';

export type RemainderStrategy = 'distribute' | 'extra';

export type ColorKey = 'red' | 'orange' | 'blue' | 'yellow' | 'green' | 'purple';

export type PassAction =
  | 'Used Pass'
  | 'Returned'
  | 'Refunded (+1 Pass)'
  | 'Quarter Reset';

export interface ColorDefinition {
  key: ColorKey;
  name: string;
  dot: string;
  badgeBg: string;
  cardBorder: string;
  headerText: string;
}

export interface GroupItem {
  id: string;
  name: string;
  colorKey: ColorKey;
  studentIds: string[];
}

export interface StudentRecord {
  id: string;
  name: string;
  order: number;
  present: boolean;
  isCurrentlyOut: boolean;
  outAtMs: number | null;
  noPass: boolean;
  queuedAtMs: number | null;
  q1Total: number;
  q1Used: number;
  q2Total: number;
  q2Used: number;
  q3Total: number;
  q3Used: number;
  q4Total: number;
  q4Used: number;
  updatedByEmail: string;
}

export interface ClassSection {
  id: string;
  name: string;
  order: number;
  generatedGroups: GroupItem[];
  iCanStatement?: string;
  assignmentDocUrl?: string;
  updatedByEmail: string;
}

export interface ClassroomConfig {
  title: string;
  activeQuarter: Quarter;
  passLightStatus: PassLightStatus;
  targetGroupSize: number;
  targetGroupCount: number;
  remainderStrategy: RemainderStrategy;
  forceExactGroupCount: boolean;
  seeded: boolean;
  updatedByEmail: string;
}

export interface PassLog {
  id: string;
  studentId: string;
  studentName: string;
  quarter: Quarter;
  action: PassAction;
  outAtMs: number | null;
  returnedAtMs: number | null;
  durationSec: number | null;
  recordedBy: string;
  createdAtMs?: number;
}

export type BuiltinSoundPreset =
  | 'bell'
  | 'ding'
  | 'buzzer'
  | 'drumroll'
  | 'tada'
  | 'applause'
  | 'airhorn'
  | 'trombone';

export type SoundButtonKind = 'builtin' | 'myinstants' | 'audio_url' | 'local_file';

export interface SoundButton {
  id: string;
  label: string;
  emoji: string;
  colorKey: ColorKey;
  kind: SoundButtonKind;
  source: string;
  order: number;
  updatedByEmail: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  order: number;
  updatedByEmail: string;
}

export type ActiveTab = 'groups' | 'soundboard' | 'restroom' | 'checklist' | 'roster' | 'settings';

export type RestroomFilter = 'all' | 'out' | 'queued' | 'nopass' | 'low';

export type ProjectorMode = 'groups' | 'restroom' | 'checklist' | 'soundboard';
