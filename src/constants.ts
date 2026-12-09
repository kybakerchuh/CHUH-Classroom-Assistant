import {
  BuiltinSoundPreset,
  ColorDefinition,
  ColorKey,
  PassLightStatus,
  Quarter,
} from './types';

export const CLASSROOM_ID = 'chuh-tigers';

export const ALLOWED_TEACHER_EMAILS = [
  'ky_baker@chuh.org',
  'j_kravitz@chuh.org',
] as const;

export const QUARTERS: Quarter[] = ['Q1', 'Q2', 'Q3', 'Q4'];

export interface PassLightMeta {
  status: PassLightStatus;
  label: string;
  shortLabel: string;
  description: string;
}

export const PASS_LIGHT_ORDER: PassLightStatus[] = ['green', 'yellow', 'red'];

export const PASS_LIGHT_META: Record<PassLightStatus, PassLightMeta> = {
  green: {
    status: 'green',
    label: 'Green Light',
    shortLabel: 'Green',
    description: 'Anyone can ask for a pass',
  },
  yellow: {
    status: 'yellow',
    label: 'Yellow Light',
    shortLabel: 'Yellow',
    description: 'Only if work is done',
  },
  red: {
    status: 'red',
    label: 'Red Light',
    shortLabel: 'Red',
    description: 'No passes right now',
  },
};

export const COLOR_PALETTE_ORDER: ColorKey[] = [
  'red',
  'orange',
  'blue',
  'yellow',
  'green',
  'purple',
];

export const COLOR_DEFINITIONS: Record<ColorKey, ColorDefinition> = {
  red: {
    key: 'red',
    name: 'Red',
    dot: '🔴',
    badgeBg: 'bg-rose-500',
    cardBorder: 'border-rose-500',
    headerText: 'text-rose-400',
  },
  orange: {
    key: 'orange',
    name: 'Orange',
    dot: '🟠',
    badgeBg: 'bg-orange-500',
    cardBorder: 'border-orange-500',
    headerText: 'text-orange-400',
  },
  blue: {
    key: 'blue',
    name: 'Blue',
    dot: '🔵',
    badgeBg: 'bg-blue-500',
    cardBorder: 'border-blue-500',
    headerText: 'text-blue-400',
  },
  yellow: {
    key: 'yellow',
    name: 'Yellow',
    dot: '🟡',
    badgeBg: 'bg-amber-400',
    cardBorder: 'border-amber-400',
    headerText: 'text-amber-300',
  },
  green: {
    key: 'green',
    name: 'Green',
    dot: '🟢',
    badgeBg: 'bg-emerald-500',
    cardBorder: 'border-emerald-500',
    headerText: 'text-emerald-400',
  },
  purple: {
    key: 'purple',
    name: 'Purple',
    dot: '🟣',
    badgeBg: 'bg-purple-500',
    cardBorder: 'border-purple-500',
    headerText: 'text-purple-400',
  },
};

export interface SoundPresetMeta {
  key: BuiltinSoundPreset;
  label: string;
  emoji: string;
  colorKey: ColorKey;
  description: string;
}

export const SOUND_PRESETS: SoundPresetMeta[] = [
  {
    key: 'bell',
    label: 'Class Bell',
    emoji: '🔔',
    colorKey: 'yellow',
    description: 'Clear two-tone attention chime',
  },
  {
    key: 'ding',
    label: 'Correct Ding',
    emoji: '✅',
    colorKey: 'green',
    description: 'Bright answer chime',
  },
  {
    key: 'buzzer',
    label: 'Wrong Buzzer',
    emoji: '❌',
    colorKey: 'red',
    description: 'Game-show buzzer',
  },
  {
    key: 'drumroll',
    label: 'Drumroll',
    emoji: '🥁',
    colorKey: 'orange',
    description: 'Snare drum buildup',
  },
  {
    key: 'tada',
    label: 'Ta-Da!',
    emoji: '🎉',
    colorKey: 'blue',
    description: 'Victory fanfare chord',
  },
  {
    key: 'applause',
    label: 'Applause',
    emoji: '👏',
    colorKey: 'purple',
    description: 'Crowd clap burst',
  },
  {
    key: 'airhorn',
    label: 'Airhorn',
    emoji: '📣',
    colorKey: 'red',
    description: 'Celebration horn',
  },
  {
    key: 'trombone',
    label: 'Sad Trombone',
    emoji: '🎺',
    colorKey: 'blue',
    description: 'Wah-wah-wah-waaaah',
  },
];

export const SOUND_EMOJIS = ['🔊', '🔔', '🎉', '🥁', '👏', '📣', '✅', '❌', '😂', '🔥', '🏆', '🎺'];

export interface SeedSectionPreset {
  id: string;
  name: string;
  order: number;
  students: { id: string; name: string }[];
}

export const DEFAULT_TEACHER_SECTIONS: SeedSectionPreset[] = [
  {
    id: 'sec_p2',
    name: 'Period 2 - Algebra Plus',
    order: 0,
    students: [
      { id: 'p2_1', name: "La'trelle" },
      { id: 'p2_2', name: 'Olivia' },
      { id: 'p2_3', name: 'Payten' },
      { id: 'p2_4', name: 'Justice' },
      { id: 'p2_5', name: 'Niveyah' },
      { id: 'p2_6', name: 'Mya' },
      { id: 'p2_7', name: 'Aubrey' },
      { id: 'p2_8', name: 'Arrean' },
      { id: 'p2_9', name: 'Reigna' },
      { id: 'p2_10', name: 'Taylor' },
      { id: 'p2_11', name: 'Makai' },
      { id: 'p2_12', name: 'Jeremy' },
      { id: 'p2_13', name: 'Mari' },
    ],
  },
  {
    id: 'sec_p3',
    name: 'Period 3 - Algebra 1',
    order: 1,
    students: [
      { id: 'p3_1', name: 'Juhvon' },
      { id: 'p3_2', name: "La'trelle" },
      { id: 'p3_3', name: 'Olivia' },
      { id: 'p3_4', name: 'Jace' },
      { id: 'p3_5', name: 'Payten' },
      { id: 'p3_6', name: "Von'nell" },
      { id: 'p3_7', name: 'Justice' },
      { id: 'p3_8', name: 'Niveyah' },
      { id: 'p3_9', name: 'Mya' },
      { id: 'p3_10', name: 'Beberlin' },
      { id: 'p3_11', name: 'Carson' },
      { id: 'p3_12', name: 'Marshall' },
      { id: 'p3_13', name: 'Arrean' },
      { id: 'p3_14', name: 'Reigna' },
      { id: 'p3_15', name: 'Zyion' },
      { id: 'p3_16', name: 'Taylor' },
      { id: 'p3_17', name: 'Makai' },
      { id: 'p3_18', name: 'Jeremy' },
      { id: 'p3_19', name: 'Avion' },
      { id: 'p3_20', name: 'Aubrey' },
      { id: 'p3_21', name: 'Mari' },
      { id: 'p3_22', name: 'Ayden' },
    ],
  },
  {
    id: 'sec_p5',
    name: 'Period 5 - Algebra Plus',
    order: 2,
    students: [
      { id: 'p5_1', name: 'Jaylen' },
      { id: 'p5_2', name: 'Karina' },
      { id: 'p5_3', name: "D'Mariyon" },
      { id: 'p5_4', name: 'Cash' },
      { id: 'p5_5', name: "Ny'lah" },
      { id: 'p5_6', name: 'Masyn' },
      { id: 'p5_7', name: 'Damien' },
      { id: 'p5_8', name: 'Jada' },
      { id: 'p5_9', name: 'Jakaelin' },
      { id: 'p5_10', name: 'Naraya' },
      { id: 'p5_11', name: 'Imani' },
    ],
  },
  {
    id: 'sec_p6',
    name: 'Period 6 - Algebra 1',
    order: 3,
    students: [
      { id: 'p6_1', name: 'Karina' },
      { id: 'p6_2', name: "D'Mariyon" },
      { id: 'p6_3', name: 'Cash' },
      { id: 'p6_4', name: "Ny'lah" },
      { id: 'p6_5', name: 'Masyn' },
      { id: 'p6_6', name: 'Jaleel' },
      { id: 'p6_7', name: 'Justin' },
      { id: 'p6_8', name: 'Rhiann' },
      { id: 'p6_9', name: 'Francesca' },
      { id: 'p6_10', name: 'Damien' },
      { id: 'p6_11', name: 'Russel' },
      { id: 'p6_12', name: 'Jada' },
      { id: 'p6_13', name: 'Shyairah' },
      { id: 'p6_14', name: 'Jakaelin' },
      { id: 'p6_15', name: 'Naraya' },
      { id: 'p6_16', name: 'Jaylen' },
      { id: 'p6_17', name: "Andre'" },
      { id: 'p6_18', name: "Ja'kari" },
    ],
  },
  {
    id: 'sec_p8',
    name: 'Period 8 - Algebra 1',
    order: 4,
    students: [
      { id: 'p8_1', name: 'Aubrie' },
      { id: 'p8_2', name: 'Arlana' },
      { id: 'p8_3', name: 'Christopher' },
      { id: 'p8_4', name: 'Nayzir' },
      { id: 'p8_5', name: 'Adivah' },
      { id: 'p8_6', name: 'Kayden' },
      { id: 'p8_7', name: 'Aayla' },
      { id: 'p8_8', name: 'Lilliana' },
      { id: 'p8_9', name: 'Shawntez' },
      { id: 'p8_10', name: "E'Lashia" },
    ],
  },
];
