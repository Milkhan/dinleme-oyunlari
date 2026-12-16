import type { ConfusablePairGroup, WordItem } from '@/types/game';

const FRICATIVE_CHARS = new Set(['s', 'ş', 'f', 'h', 'v', 'z', 'j']);

function hasFricativeEdge(word: string): boolean {
  const clean = word.toLocaleLowerCase('tr').trim();
  if (!clean) return false;
  return FRICATIVE_CHARS.has(clean[0]) || FRICATIVE_CHARS.has(clean[clean.length - 1]);
}

function w(word: string, emoji: string, iconKey: string): WordItem {
  return {
    id: word.toLocaleLowerCase('tr'),
    word,
    emoji,
    iconKey,
    hasFricativeEdge: hasFricativeEdge(word),
  };
}

/** 8.1 Hangisini duydun? — Temel kolay havuz (16 sözcük) */
export const EASY_WORDS: WordItem[] = [
  w('kedi', '🐱', 'cat'),
  w('araba', '🚗', 'car'),
  w('elma', '🍎', 'apple'),
  w('kuş', '🐦', 'bird'),
  w('balık', '🐟', 'fish'),
  w('ev', '🏠', 'house'),
  w('top', '⚽', 'ball'),
  w('ay', '🌙', 'moon'),
  w('güneş', '☀️', 'sun'),
  w('çiçek', '🌸', 'flower'),
  w('şemsiye', '☂️', 'umbrella'),
  w('ayakkabı', '👟', 'shoe'),
  w('kitap', '📖', 'book'),
  w('bisiklet', '🚲', 'bicycle'),
  w('uçak', '✈️', 'airplane'),
  w('ağaç', '🌳', 'tree'),
];

/** Seviye 2: Aynı sesle başlayan 6 çift */
export const SIM_PAIRS: Array<[WordItem, WordItem]> = [
  [w('kedi', '🐱', 'cat'), w('keçi', '🐐', 'goat')],
  [w('kuş', '🐦', 'bird'), w('kış', '⛄', 'winter')],
  [w('tavuk', '🐔', 'chicken'), w('tavşan', '🐰', 'rabbit')],
  [w('balon', '🎈', 'balloon'), w('balık', '🐟', 'fish')],
  [w('pasta', '🍰', 'cake'), w('patates', '🥔', 'potato')],
  [w('kapı', '🚪', 'door'), w('kalem', '✏️', 'pencil')],
];

/** Tek sesle ayrışan gruplar (GS) */
export const GS_GROUPS: WordItem[][] = [
  [w('kız', '👧', 'girl'), w('kaz', '🦆', 'duck'), w('kar', '❄️', 'snow'), w('kuş', '🐦', 'bird')],
  [w('gül', '🌹', 'rose'), w('göl', '🏞️', 'lake'), w('göz', '👁️', 'eye'), w('gök', '☁️', 'cloud')],
  [w('dal', '🌿', 'branch'), w('dil', '👅', 'tongue'), w('diş', '🦷', 'tooth'), w('dağ', '⛰️', 'mountain')],
  [w('ev', '🏠', 'house'), w('el', '✋', 'hand'), w('et', '🥩', 'meat')],
];

/** Uzun ve aynı sesle başlayan gruplar (GL) */
export const GL_GROUPS: WordItem[][] = [
  [w('tavuk', '🐔', 'chicken'), w('tavşan', '🐰', 'rabbit'), w('taş', '🪨', 'rock'), w('tabak', '🍽️', 'plate')],
  [w('bal', '🍯', 'honey'), w('balon', '🎈', 'balloon'), w('balık', '🐟', 'fish'), w('balta', '🪓', 'axe')],
  [w('kapı', '🚪', 'door'), w('kaşık', '🥄', 'spoon'), w('kalem', '✏️', 'pencil'), w('kazak', '🧥', 'sweater')],
  [w('pasta', '🍰', 'cake'), w('patates', '🥔', 'potato'), w('papatya', '🌼', 'daisy'), w('para', '💰', 'money')],
];

/** Aynı sesle biten, ilk ünsüzü değişen kafiyeli gruplar (RG) */
export const RG_GROUPS: WordItem[][] = [
  [w('kaş', '🤨', 'eyebrow'), w('taş', '🪨', 'rock'), w('baş', '🙂', 'head'), w('yaş', '🎂', 'birthday')],
  [w('kaz', '🦆', 'duck'), w('saz', '🎸', 'guitar'), w('yaz', '🌞', 'summer')],
  [w('dil', '👅', 'tongue'), w('fil', '🐘', 'elephant'), w('pil', '🔋', 'battery')],
  [w('dağ', '⛰️', 'mountain'), w('bağ', '🍇', 'grapes'), w('yağ', '🧈', 'butter'), w('ağ', '🕸️', 'web')],
  [w('kol', '💪', 'arm'), w('yol', '🛣️', 'road'), w('gol', '⚽', 'goal'), w('sol', '⬅️', 'left')],
  [w('ay', '🌙', 'moon'), w('yay', '🏹', 'bow'), w('tay', '🐴', 'foal'), w('çay', '🍵', 'tea')],
  [w('kuş', '🐦', 'bird'), w('duş', '🚿', 'shower')],
  [w('bal', '🍯', 'honey'), w('dal', '🌿', 'branch'), w('sal', '🛶', 'raft'), w('al', '🔴', 'red')],
];

/** 8.2 Gürültüde dinle seviyeleri (kalibre klinik SNR değildir; ev egzersizi basamakları) */
export interface NoiseLevelConfig {
  level: 1 | 2 | 3;
  noiseGain: number;
  snrLabel: string;
  pairs: Array<[WordItem, WordItem]>;
}

export const NOISE_LEVELS: NoiseLevelConfig[] = [
  {
    level: 1,
    noiseGain: 0.03,
    snrLabel: 'Hafif gürültü (Başlangıç)',
    pairs: [
      [w('kedi', '🐱', 'cat'), w('araba', '🚗', 'car')],
      [w('elma', '🍎', 'apple'), w('kuş', '🐦', 'bird')],
      [w('balık', '🐟', 'fish'), w('ev', '🏠', 'house')],
    ],
  },
  {
    level: 2,
    noiseGain: 0.07,
    snrLabel: 'Orta gürültü',
    pairs: [
      [w('kedi', '🐱', 'cat'), w('keçi', '🐐', 'goat')],
      [w('kuş', '🐦', 'bird'), w('kış', '⛄', 'winter')],
      [w('balon', '🎈', 'balloon'), w('balık', '🐟', 'fish')],
    ],
  },
  {
    level: 3,
    noiseGain: 0.12,
    snrLabel: 'Yüksek gürültü (İleri)',
    pairs: [
      [w('kız', '👧', 'girl'), w('kaz', '🦆', 'duck')],
      [w('gül', '🌹', 'rose'), w('göl', '🏞️', 'lake')],
      [w('dal', '🌿', 'branch'), w('dil', '👅', 'tongue')],
    ],
  },
];

/**
 * 8.3 Sık karışan sesler — Fonolojik zorluk sırasına göre sıralı:
 * 1: Ötümlülük ayrımı (p-b, t-d, k-g, f-v, s-z)
 * 2: Akıcı / Genizsil (r-l, n-m)
 * 3: Çıkış yeri & yüksek frekans sürtünmeli (k-t, ç-ş, s-ş)
 */
export const CONFUSABLE_PAIRS: ConfusablePairGroup[] = [
  {
    key: 'p-b',
    label: 'p – b',
    difficulty: 1,
    featureNote: 'Çift dudak patlamalı · Ötümlülük ayrımı',
    pairs: [
      [w('pil', '🔋', 'battery'), w('bil', '💡', 'idea')],
      [w('pul', '📮', 'stamp'), w('bul', '🔍', 'search')],
      [w('pak', '✨', 'clean'), w('bak', '👀', 'look')],
    ],
  },
  {
    key: 't-d',
    label: 't – d',
    difficulty: 1,
    featureNote: 'Dişyuvasıl patlamalı · Ötümlülük ayrımı',
    pairs: [
      [w('dost', '🤝', 'friend'), w('tost', '🥪', 'toast')],
      [w('dava', '⚖️', 'scale'), w('tava', '🍳', 'pan')],
      [w('diz', '🦵', 'knee'), w('tiz', '🎵', 'music')],
      [w('toz', '💨', 'dust'), w('doz', '💊', 'pill')],
      [w('dam', '🏠', 'roof'), w('tam', '✅', 'check')],
    ],
  },
  {
    key: 'k-g',
    label: 'k – g',
    difficulty: 1,
    featureNote: 'Art damak patlamalı · Ötümlülük ayrımı',
    pairs: [
      [w('kol', '💪', 'arm'), w('gol', '⚽', 'goal')],
      [w('kar', '❄️', 'snow'), w('gar', '🚉', 'station')],
      [w('kök', '🌱', 'root'), w('gök', '☁️', 'cloud')],
      [w('kaz', '🦆', 'duck'), w('gaz', '⛽', 'gas')],
    ],
  },
  {
    key: 's-z',
    label: 's – z',
    difficulty: 2,
    featureNote: 'Dişyuvasıl sürtünmeli · Ötümlülük ayrımı',
    pairs: [
      [w('kas', '💪', 'arm'), w('kaz', '🦆', 'duck')],
      [w('sis', '🌫️', 'fog'), w('siz', '👥', 'people')],
      [w('bas', '👇', 'press'), w('baz', '🧱', 'base')],
    ],
  },
  {
    key: 'r-l',
    label: 'r – l',
    difficulty: 2,
    featureNote: 'Akıcı ünsüzler · Çarpma vs. yan daralmalı',
    pairs: [
      [w('sarı', '🟡', 'yellow'), w('salı', '📅', 'calendar')],
      [w('bar', '🍸', 'glass'), w('bal', '🍯', 'honey')],
      [w('dar', '🤏', 'narrow'), w('dal', '🌿', 'branch')],
    ],
  },
  {
    key: 'n-m',
    label: 'n – m',
    difficulty: 2,
    featureNote: 'Genizsil ünsüzler · Çıkış yeri ayrımı',
    pairs: [
      [w('can', '❤️', 'heart'), w('cam', '🪟', 'window')],
      [w('dana', '🐮', 'cow'), w('dama', '♟️', 'chess')],
      [w('yan', '↔️', 'side'), w('yam', '🧵', 'patch')],
    ],
  },
  {
    key: 'k-t',
    label: 'k – t',
    difficulty: 3,
    featureNote: 'Ötümsüz patlamalı · Çıkış yeri ayrımı',
    pairs: [
      [w('kaş', '🤨', 'eyebrow'), w('taş', '🪨', 'rock')],
      [w('kaç', '🏃', 'run'), w('taç', '👑', 'crown')],
      [w('kaban', '🧥', 'coat'), w('taban', '🦶', 'foot')],
      [w('kuş', '🐦', 'bird'), w('tuş', '🔘', 'button')],
    ],
  },
  {
    key: 'ç-ş',
    label: 'ç – ş',
    difficulty: 3,
    featureNote: 'Patlamalı-sürtünmeli vs. sürtünmeli ayrımı',
    pairs: [
      [w('taç', '👑', 'crown'), w('taş', '🪨', 'rock')],
      [w('koç', '🐏', 'ram'), w('koş', '🏃', 'run')],
      [w('kaç', '🏃', 'run'), w('kaş', '🤨', 'eyebrow')],
    ],
  },
  {
    key: 's-ş',
    label: 's – ş',
    difficulty: 3,
    featureNote: 'Yüksek frekans sürtünmeli · Çıkış yeri ayrımı',
    pairs: [
      [w('sal', '🛶', 'raft'), w('şal', '🧣', 'scarf')],
      [w('masa', '🪑', 'table'), w('maşa', '🥢', 'tongs')],
      [w('sis', '🌫️', 'fog'), w('şiş', '🍢', 'skewer')],
      [w('tas', '🥣', 'bowl'), w('taş', '🪨', 'rock')],
      [w('kas', '💪', 'arm'), w('kaş', '🤨', 'eyebrow')],
    ],
  },
];

/** 8.4 0–3 Yaş Hayvanlar ve Günlük Nesneler */
export interface BabySoundItem {
  id: string;
  emoji: string;
  iconKey: string;
  name: string;
  onomatopoeia: string;
  effectDelayMs?: number;
}

export const BABY_ANIMALS: BabySoundItem[] = [
  { id: 'köpek', emoji: '🐶', iconKey: 'dog', name: 'köpek', onomatopoeia: 'hav hav' },
  { id: 'kedi', emoji: '🐱', iconKey: 'cat', name: 'kedi', onomatopoeia: 'miyav' },
  { id: 'inek', emoji: '🐮', iconKey: 'cow', name: 'inek', onomatopoeia: 'möö' },
  { id: 'koyun', emoji: '🐑', iconKey: 'sheep', name: 'koyun', onomatopoeia: 'mee mee' },
  { id: 'kuş', emoji: '🐦', iconKey: 'bird', name: 'kuş', onomatopoeia: 'cik cik' },
  { id: 'ördek', emoji: '🦆', iconKey: 'duck', name: 'ördek', onomatopoeia: 'vak vak' },
  { id: 'tavuk', emoji: '🐔', iconKey: 'chicken', name: 'tavuk', onomatopoeia: 'gıdak gıdak' },
  { id: 'at', emoji: '🐴', iconKey: 'horse', name: 'at', onomatopoeia: 'ihihi' },
  { id: 'kurbağa', emoji: '🐸', iconKey: 'frog', name: 'kurbağa', onomatopoeia: 'vrak vrak' },
  { id: 'aslan', emoji: '🦁', iconKey: 'lion', name: 'aslan', onomatopoeia: 'grrr' },
];

export const BABY_EVERYDAY: BabySoundItem[] = [
  { id: 'kapı', emoji: '🚪', iconKey: 'door', name: 'kapı', onomatopoeia: 'tık tık', effectDelayMs: 900 },
  { id: 'araba', emoji: '🚗', iconKey: 'car', name: 'araba', onomatopoeia: 'bip bip', effectDelayMs: 800 },
  { id: 'saat', emoji: '⏰', iconKey: 'clock', name: 'saat', onomatopoeia: 'tik tak', effectDelayMs: 1300 },
  { id: 'su', emoji: '💧', iconKey: 'water', name: 'su', onomatopoeia: 'şıp şıp', effectDelayMs: 900 },
  { id: 'tren', emoji: '🚂', iconKey: 'train', name: 'tren', onomatopoeia: 'çuf çuf', effectDelayMs: 1100 },
  { id: 'davul', emoji: '🥁', iconKey: 'drum', name: 'davul', onomatopoeia: 'bum bum', effectDelayMs: 1000 },
  { id: 'zil', emoji: '🔔', iconKey: 'bell', name: 'zil', onomatopoeia: 'ding dong', effectDelayMs: 1400 },
];

/** Ling-6 Canlı Ses Kontrol Listesi (Ebeveyn kendi sesiyle uygular, tablet ses çalmaz) */
export interface Ling6Spec {
  sound: 'm' | 'u' | 'a' | 'i' | 'ş' | 's';
  display: string;
  pronunciationTip: string;
  freqBand: string;
}

export const LING6_SPECS: Ling6Spec[] = [
  { sound: 'm', display: '/m/', pronunciationTip: 'Dudaklar kapalı, "mmmm" şeklinde 2 sn uzatın.', freqBand: 'Alçak frekans (~250 Hz)' },
  { sound: 'u', display: '/u/', pronunciationTip: 'Dudaklar yuvarlak, "uuuu" şeklinde 2 sn söyleyin.', freqBand: 'Alçak frekans (~300–400 Hz)' },
  { sound: 'a', display: '/a/', pronunciationTip: 'Doğal tonda "aaaa" şeklinde 2 sn söyleyin.', freqBand: 'Orta frekans (~700–1100 Hz)' },
  { sound: 'i', display: '/i/', pronunciationTip: 'Gülümser gibi "iiii" şeklinde 2 sn söyleyin.', freqBand: 'Alçak + yüksek frekans (~300 & 2500 Hz)' },
  { sound: 'ş', display: '/ş/', pronunciationTip: '"Şşşş" (sessiz ol gibi) 2 sn söyleyin.', freqBand: 'Orta–yüksek frekans (~2000–4000 Hz)' },
  { sound: 's', display: '/s/', pronunciationTip: '"Ssss" (yılan sesi gibi) 2 sn söyleyin.', freqBand: 'Yüksek frekans (~4000–8000 Hz)' },
];
