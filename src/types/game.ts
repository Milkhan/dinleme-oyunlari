export type AgeGroup = '0-3' | '3-6';

export type ErberStage =
  | 'detection'      // Algılama
  | 'discrimination' // Ayırt Etme
  | 'identification' // Tanıma
  | 'comprehension'; // Anlama

export type StimulusCondition = 'audio-only' | 'audio-visual';

export type DeviceType = 'none' | 'hearing-aid' | 'cochlear-implant' | 'bimodal' | 'other';
export type DeviceSide = 'bilateral' | 'left' | 'right' | 'unspecified';

export type GameId =
  // 0-3 yaş
  | 'kesfet'
  | 'kimin'
  | 'nesesi'
  // 3-6 yaş
  | 'kalin'
  | 'kackere'
  | 'yon'
  | 'hangisi'
  | 'gurultu'
  | 'ses'
  | 'bellek'
  | 'dinle'
  | 'ktgt'
  | 'ktg';

export type MemoryMode = 'hayvan' | 'gunluk' | 'kelime';
export type DinleMode = 'bul' | 'koy' | 'kat' | 'sah' | 'mix';
export type KategoriGameMode = 'hangi' | 'degil' | 'ayir';
export type CategoryKey = 'hayvan' | 'yiyecek' | 'taşıt' | 'giyecek';

export interface GameStat {
  firstTryOk: number;
  firstTryFail: number;
  totalRepeats: number;
  totalSessions: number;
}

export interface ConfusionRecord {
  pairKey: string;
  target: string;
  chosen: string;
  correct: boolean;
  timestamp: string;
}

export interface Ling6Entry {
  sound: 'm' | 'u' | 'a' | 'i' | 'ş' | 's' | 'sessiz';
  detected: boolean;
  /** Sessiz denemede çocuğun yanlışlıkla "duydum" demesi (false positive) */
  isCatchTrial: boolean;
}

export interface Ling6Session {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string;
  distanceMeters: number;
  condition: 'free-field' | 'left' | 'right';
  notes: string;
  entries: Ling6Entry[];
}

export interface Profile {
  id: string;
  name: string;
  avatar: string;
  ageGroup: AgeGroup;
  deviceType: DeviceType;
  deviceSide: DeviceSide;
  /** Ses Nerede (stereo) etkinliği varsayılan olarak açık bilgilendirme ile açılır */
  stereoEnabled: boolean;
  createdAt: string;
  lastPlayedAt: string | null;
  levels: Record<GameId, number>;
  stars: Record<GameId, number>;
  stats: Record<GameId, GameStat>;
  autoLevelUp: boolean;
  /** Oyun bazlı tercihler */
  prefs: {
    confusablePair: string; // 'k-t' | ... | 'mix'
    memoryMode: MemoryMode;
    dinleMode: DinleMode;
    kategoriGameMode: KategoriGameMode;
    kategoriFilter: CategoryKey | 'hepsi';
    kategoriExplore: CategoryKey;
  };
  /** Son 200 ses çifti denemesi (uzman hata matrisi için) */
  confusionLog: ConfusionRecord[];
  /** Günlük Ling-6 kontrol geçmişi */
  ling6History: Ling6Session[];
  /** Terapistin QR/kod ile yüklediği haftalık ev programı */
  activeProgram?: HomeProgram | null;
}

export interface HomeProgramItem {
  gameId: GameId;
  level: number;
  targetRounds: number;
  note?: string;
}

export interface HomeProgram {
  id: string;
  title: string;
  therapistName?: string;
  createdAt: string;
  ageGroup: AgeGroup;
  weeklyMinutesGoal: number;
  items: HomeProgramItem[];
}

export interface WordItem {
  id: string;
  word: string;
  emoji: string;
  iconKey: string;
  /** Sürtünmeli başlangıç/bitiş bayrağı (sessizlik kırpmada koruma için) */
  hasFricativeEdge?: boolean;
}

export interface ConfusablePairGroup {
  key: string;
  label: string;
  /** Fonolojik zorluk düzeyi: 1 (ötümlülük - kolay) -> 3 (çıkış yeri / sürtünmeli - zor) */
  difficulty: 1 | 2 | 3;
  featureNote: string;
  pairs: Array<[WordItem, WordItem]>;
}

export interface GameOption {
  value: string;
  label: string;
  emoji?: string;
  iconKey?: string;
  /** Renk körlüğü desteği için opsiyonel ek şekil/renk etiketi */
  colorHex?: string;
  patternHint?: string;
}

export interface SingleChoiceRound {
  gameId: GameId;
  level: number;
  erberStage: ErberStage;
  optionCount: number;
  condition: StimulusCondition;
  prompt: string;
  /** Seslendirilmesi veya çalınması gereken uyaran tanımı */
  stimulus:
    | { kind: 'word'; text: string }
    | { kind: 'tone'; freq: number; duration: number; wave: OscillatorType; pan?: number; repeatCount?: number; gapSec?: number }
    | { kind: 'noise-word'; text: string; noiseGain: number; snrLabel: string };
  answer: string;
  options: GameOption[];
  tip: string;
  /** Sık karışan sesler için çift anahtarı */
  pairKey?: string;
  /** Görsel başlık (Hangi grup? gibi) */
  heroItem?: { emoji: string; iconKey?: string; label: string };
}

export interface GameMeta {
  id: GameId;
  title: string;
  shortDesc: string;
  emoji: string;
  iconKey: string;
  ageGroups: AgeGroup[];
  maxLevel: number;
  erberStages: ErberStage[];
  scored: boolean;
  therapistTip: string;
}
