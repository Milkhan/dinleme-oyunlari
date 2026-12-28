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

export type DinleMode = 'koy' | 'bahce';
export type KategoriGameMode = 'hangi' | 'degil';
export type CategoryKey = 'hayvan' | 'yiyecek' | 'taşıt' | 'giyecek';

export interface GameStat {
  firstTryOk: number;
  firstTryFail: number;
  totalRepeats: number;
  totalSessions: number;
}

export interface ModeProgress {
  level: number;
  starsInLevel: number;
  totalStars: number;
}

export interface DinleProgress {
  koy: ModeProgress;
  bahce: ModeProgress;
}

export interface ConfusionRecord {
  pairKey: string;
  target: string;
  chosen: string;
  correct: boolean;
  timestamp: string;
  /** L1-3 sözcük ayırt etme ile L4 ilk-ses/harf eşleştirmeyi raporda ayırmak için */
  taskType?: 'word' | 'initial-sound' | 'legacy';
  stimulusText?: string;
  level?: number;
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
  schemaVersion?: number;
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
  /** Dinle ve yap: Koy (4 yıldız/seviye) ve Bahçe (5 yıldız/seviye) ayrı ilerleme */
  dinleProgress: DinleProgress;
  autoLevelUp: boolean;
  /** Oyun bazlı tercihler */
  prefs: {
    confusablePair: string; // 'k-t' | ... | 'mix'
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
  itemId?: string;
  gameId: GameId;
  level: number;
  targetRounds: number;
  /** Görev bazlı ayrım (ör. dinle için 'koy'|'bahce', ses için 'p-b'|'k-t') */
  mode?: string;
  pairKey?: string;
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
  /** L4 ilk-ses harf kartları için büyük/küçük harf gösterimi */
  letterBadge?: string;
  emoji?: string;
  iconKey?: string;
  colorHex?: string;
  patternHint?: string;
}

export type RoundStimulus =
  | { kind: 'word'; text: string }
  | { kind: 'sfx'; id: string; fallbackText: string }
  | { kind: 'tone'; freq: number; duration: number; wave: OscillatorType; pan?: number; repeatCount?: number; gapSec?: number }
  | { kind: 'noise-word'; text: string; noiseGain: number; snrLabel: string };

export interface SingleChoiceRound {
  gameId: GameId;
  level: number;
  erberStage: ErberStage;
  optionCount: number;
  condition: StimulusCondition;
  prompt: string;
  stimulus: RoundStimulus;
  answer: string;
  options: GameOption[];
  tip: string;
  /** Sık karışan sesler için çift anahtarı ve görev türü */
  pairKey?: string;
  taskType?: 'word' | 'initial-sound';
  stimulusText?: string;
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
