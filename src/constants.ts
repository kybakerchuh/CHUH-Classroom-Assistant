import {
  BuiltinSoundPreset,
  ColorDefinition,
  ColorKey,
  PassLightStatus,
  Quarter,
  SoundButton,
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
    key: 'airhorn',
    label: 'Airhorn',
    emoji: '📣',
    colorKey: 'red',
    description: 'Celebration horn',
  },
  {
    key: 'applause',
    label: 'Applause',
    emoji: '👏',
    colorKey: 'purple',
    description: 'Crowd clap burst',
  },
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
    key: 'drumroll',
    label: 'Drumroll',
    emoji: '🥁',
    colorKey: 'orange',
    description: 'Snare drum buildup',
  },
  {
    key: 'trombone',
    label: 'Sad Trombone',
    emoji: '🎺',
    colorKey: 'blue',
    description: 'Wah-wah-wah-waaaah',
  },
  {
    key: 'tada',
    label: 'Ta-Da!',
    emoji: '🎉',
    colorKey: 'blue',
    description: 'Victory fanfare chord',
  },
  {
    key: 'buzzer',
    label: 'Wrong Buzzer',
    emoji: '❌',
    colorKey: 'red',
    description: 'Game-show buzzer',
  },
];

export const SOUND_EMOJIS = [
  '🔊',
  '🔔',
  '🎉',
  '🥁',
  '👏',
  '📣',
  '✅',
  '❌',
  '😂',
  '🔥',
  '🏆',
  '🎺',
  '💥',
  '😮',
  '🤔',
  '❓',
  '⏳',
  '💪',
  '🤡',
  '🚫',
  '👀',
  '👻',
  '🚨',
  '🎵',
  '🤫',
  '💸',
  '🚀',
  '😴',
  '🐶',
  '🐱',
  '🦆',
  '✨',
  '☝️',
  '👉',
  '🙅',
  '🙄',
  '😤',
  '🥛',
  '🤢',
];

const SOUND_EMOJI_RULES: Array<[RegExp, string]> = [
  [/another one|khaled/i, '☝️'],
  [/get out|tuco|leave|bye/i, '👉'],
  [/not that guy|pal\b/i, '🙅'],
  [/do not care|don'?t care|whatever/i, '🙄'],
  [/huss/i, '😤'],
  [/huh|cat|meow|kitten/i, '🐱'],
  [/nope/i, '🚫'],
  [/clown/i, '🤡'],
  [/airhorn|horn|megaphone|announce/i, '📣'],
  [/siren|police|alert|emergency/i, '🚨'],
  [/bell|undertaker|chime|school/i, '🔔'],
  [/alarm|timer|clock|countdown/i, '⏰'],
  [/hour|later|wait|slow/i, '⏳'],
  [/applause|clap|cheer|ovation/i, '👏'],
  [/drum|snare|rimshot|ba ?dum/i, '🥁'],
  [/trombone|trumpet|sax|brass|sad/i, '🎺'],
  [/tada|ta-da|party|congrat|celebrate|confetti/i, '🎉'],
  [/win|victory|trophy|champ|goat|crown/i, '🏆'],
  [/ding|correct|right|bingo|pass/i, '✅'],
  [/buzzer|wrong|error|windows|fail|denied|stop/i, '❌'],
  [/boom|explod|blast|crash|thunder|slam|vine|bonk|punch|slap/i, '💥'],
  [/fire|lit|burn|roast|hot|sheesh/i, '🔥'],
  [/laugh|haha|lol|funny|giggle|chuckle/i, '😂'],
  [/cry|sob|tear|violin|emotional/i, '😭'],
  [/oof|hurt|ow|damage/i, '🤕'],
  [/bruh|deadpan|awkward|cricket/i, '😐'],
  [/wow|omg|shock|gasp|whoa|surprise/i, '😮'],
  [/suspense|scary|dun ?dun|dramatic|look|sus|among/i, '👀'],
  [/ghost|spooky|boo|haunt|scream/i, '👻'],
  [/what|confus|question/i, '❓'],
  [/jeopardy|think|hmm|brain|quiz/i, '🤔'],
  [/got this|strong|power|flex|muscle|energy/i, '💪'],
  [/quiet|shh|silence|mute|whisper/i, '🤫'],
  [/sleep|snore|yawn|tired|nap/i, '😴'],
  [/money|cash|ching|coin|rich|mario/i, '💸'],
  [/rocket|launch|yeet|zoom|fast|speed|space/i, '🚀'],
  [/music|song|beat|dance|jam|disco|rick/i, '🎵'],
  [/magic|sparkle|wand|shine|star|spongebob/i, '✨'],
  [/dog|bark|woof|puppy/i, '🐶'],
  [/duck|quack/i, '🦆'],
  [/milk|cow|moo/i, '🥛'],
  [/stank|fart|gross|ew|stink/i, '🤢'],
];

export function suggestEmojiForSoundLabel(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '🔊';
  for (const [pattern, matchEmoji] of SOUND_EMOJI_RULES) {
    if (pattern.test(trimmed)) return matchEmoji;
  }
  return '🔊';
}

export const FAVORITE_MYINSTANTS_BUTTONS: SoundButton[] = [
  {
    id: 'fav_bruh',
    label: 'Bruh',
    emoji: '😐',
    colorKey: 'blue',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/movie_1.mp3',
    order: 0,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_we_do_not_care',
    label: 'We do not care',
    emoji: '🙄',
    colorKey: 'purple',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/mike-tomlin-we-do-not-care-trim.mp3',
    order: 1,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_get_out',
    label: 'Get out',
    emoji: '👉',
    colorKey: 'red',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/tuco-get-out.mp3',
    order: 2,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_what',
    label: 'What',
    emoji: '❓',
    colorKey: 'orange',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/liljon_3.mp3',
    order: 3,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_one_hour_later',
    label: 'One hour later',
    emoji: '⏳',
    colorKey: 'yellow',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/one-hour-later-spongebob-time-card-96.mp3',
    order: 4,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_bell',
    label: 'Bell',
    emoji: '🔔',
    colorKey: 'yellow',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/undertakers-bell_2UwFCIe.mp3',
    order: 5,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_nope',
    label: 'Nope',
    emoji: '🚫',
    colorKey: 'red',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/engineer_no01_1.mp3',
    order: 6,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_huss',
    label: 'Huss',
    emoji: '😤',
    colorKey: 'orange',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/huss-huss-huss_LEJDb5h.mp3',
    order: 7,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_huh',
    label: 'HUH',
    emoji: '🐱',
    colorKey: 'blue',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/huh-cat-meme.mp3',
    order: 8,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_another_one',
    label: 'Another one',
    emoji: '☝️',
    colorKey: 'green',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/another-one_dPvHt2Z.mp3',
    order: 9,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_not_that_guy',
    label: 'Not that guy',
    emoji: '🙅',
    colorKey: 'red',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/youre-not-that-guy-full.mp3',
    order: 10,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_clown_horn',
    label: 'Clown horn',
    emoji: '🤡',
    colorKey: 'orange',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/clown-horn-sound-effect_1.mp3',
    order: 11,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_milk',
    label: 'Milk',
    emoji: '🥛',
    colorKey: 'blue',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/he-needs-some-milk-vine.mp3',
    order: 12,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_suspense',
    label: 'Suspense',
    emoji: '👀',
    colorKey: 'purple',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/kai-cenat-suspense.mp3',
    order: 13,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_jeopardy',
    label: 'Jeopardy',
    emoji: '🤔',
    colorKey: 'blue',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/jeopardy-themelq.mp3',
    order: 14,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_ive_got_this',
    label: "I've got this",
    emoji: '💪',
    colorKey: 'green',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/ive-got-this.mp3',
    order: 15,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_wow',
    label: 'Wow',
    emoji: '😮',
    colorKey: 'yellow',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/owen-wilson-wow-10.mp3',
    order: 16,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_stank',
    label: 'Stank',
    emoji: '🤢',
    colorKey: 'green',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/sponge-stank-noise.mp3',
    order: 17,
    updatedByEmail: 'preset',
  },
  {
    id: 'fav_boom',
    label: 'Boom',
    emoji: '💥',
    colorKey: 'purple',
    kind: 'audio_url',
    source: 'https://www.myinstants.com/media/sounds/vine-boom.mp3',
    order: 18,
    updatedByEmail: 'preset',
  },
];

export const FAVORITE_MYINSTANTS_SLUGS: Record<string, string> = {
  bruh: 'fav_bruh',
  'we-do-not-care-34747': 'fav_we_do_not_care',
  'tuco-get-out-30566': 'fav_get_out',
  'what-little-jon-57355': 'fav_what',
  'spongebob-one-hour-later-46392': 'fav_one_hour_later',
  'the-undertaker-bell-30938': 'fav_bell',
  nope: 'fav_nope',
  'huss-huss-huss-534': 'fav_huss',
  'huh-cat-meme-88154': 'fav_huh',
  'another-one-dj-khaled-91253': 'fav_another_one',
  'youre-not-that-guy-pal-62542': 'fav_not_that_guy',
  'clown-horn': 'fav_clown_horn',
  'he-needs-some-milk': 'fav_milk',
  'kai-cenat-suspense-70059': 'fav_suspense',
  'jeopardy-theme-song-88152': 'fav_jeopardy',
  'ive-got-this-75817': 'fav_ive_got_this',
  'owen-wilson-wow-10-87417': 'fav_wow',
  'sponge-stank-noise-17565': 'fav_stank',
  'vine-boom-sound-70972': 'fav_boom',
};

export function extractMyInstantsSlug(source: string): string | null {
  const m = source.match(/myinstants\.com\/(?:[a-z]{2}\/)?instant\/([a-zA-Z0-9_-]+)/i);
  return m && m[1] ? m[1].toLowerCase() : null;
}

const LABEL_ALIAS_MAP: Record<string, string> = {
  heneedssomemilk: 'milk',
  tucogetout: 'getout',
  vineboom: 'boom',
  theundertakerbell: 'bell',
  undertakerbell: 'bell',
  undertakersbell: 'bell',
  huhcat: 'huh',
  husshusshuss: 'huss',
  yourenotthatguypal: 'notthatguy',
  yourenotthatguy: 'notthatguy',
  kaicenatsuspense: 'suspense',
  jeopardythemesong: 'jeopardy',
  jeopardytheme: 'jeopardy',
  owenwilsonwow: 'wow',
  owenwilsonwow10: 'wow',
  spongestanknoise: 'stank',
  spongestank: 'stank',
  spongebobonehourlater: 'onehourlater',
  anotheronedjkhaled: 'anotherone',
  whatlittlejon: 'what',
  whatliljon: 'what',
};

function normalizeSoundLabelKey(label: string): string {
  const cleaned = label
    .toLowerCase()
    .replace(/\b(sound|effect|meme|button)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
  return LABEL_ALIAS_MAP[cleaned] || cleaned;
}

export function deduplicateAndSortSoundButtons(
  visibleFavorites: SoundButton[],
  customButtons: SoundButton[],
): SoundButton[] {
  const result: SoundButton[] = [...visibleFavorites];
  const seenSources = new Set<string>(visibleFavorites.map((b) => b.source.toLowerCase()));
  const seenLabels = new Set<string>(
    FAVORITE_MYINSTANTS_BUTTONS.map((b) => normalizeSoundLabelKey(b.label)),
  );

  for (const btn of customButtons) {
    const slug = extractMyInstantsSlug(btn.source);
    if (slug && FAVORITE_MYINSTANTS_SLUGS[slug]) {
      continue;
    }
    const normSource = btn.source.toLowerCase();
    const normLabel = normalizeSoundLabelKey(btn.label);
    if (seenSources.has(normSource)) {
      continue;
    }
    if (normLabel && seenLabels.has(normLabel)) {
      continue;
    }
    seenSources.add(normSource);
    if (normLabel) seenLabels.add(normLabel);
    result.push(btn);
  }

  return result.sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }),
  );
}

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
