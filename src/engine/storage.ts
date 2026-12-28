import { GAME_CATALOG } from '@/data/activities';
import { DINLE_MAX_LEVEL, DINLE_STARS_PER_LEVEL } from '@/engine/dinleVeYap';
import type {
  AgeGroup,
  ConfusionRecord,
  DeviceSide,
  DeviceType,
  DinleMode,
  DinleProgress,
  GameId,
  GameStat,
  HomeProgram,
  KategoriGameMode,
  Ling6Session,
  Profile,
} from '@/types/game';

const STORAGE_KEY = 'dbo_profiles_v1';
const LAST_BACKUP_KEY = 'dbo_last_backup_at';
const ALL_GAME_IDS = Object.keys(GAME_CATALOG) as GameId[];

function createInitialLevels(): Record<GameId, number> {
  const out = {} as Record<GameId, number>;
  for (const id of ALL_GAME_IDS) out[id] = 1;
  return out;
}

function createInitialStars(): Record<GameId, number> {
  const out = {} as Record<GameId, number>;
  for (const id of ALL_GAME_IDS) out[id] = 0;
  return out;
}

function createInitialStats(): Record<GameId, GameStat> {
  const out = {} as Record<GameId, GameStat>;
  for (const id of ALL_GAME_IDS) {
    out[id] = { firstTryOk: 0, firstTryFail: 0, totalRepeats: 0, totalSessions: 0 };
  }
  return out;
}

function createInitialDinleProgress(): DinleProgress {
  return {
    koy: { level: 1, starsInLevel: 0, totalStars: 0 },
    bahce: { level: 1, starsInLevel: 0, totalStars: 0 },
  };
}

export function createProfile(input: {
  name: string;
  avatar: string;
  ageGroup: AgeGroup;
  deviceType?: DeviceType;
  deviceSide?: DeviceSide;
  existingCount?: number;
}): Profile {
  const cleanName = input.name.trim().slice(0, 20) || `Kişi ${(input.existingCount ?? 0) + 1}`;
  return {
    id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    avatar: input.avatar || '🧒',
    ageGroup: input.ageGroup,
    deviceType: input.deviceType ?? 'none',
    deviceSide: input.deviceSide ?? 'unspecified',
    stereoEnabled: false,
    createdAt: new Date().toISOString(),
    lastPlayedAt: null,
    levels: createInitialLevels(),
    stars: createInitialStars(),
    stats: createInitialStats(),
    dinleProgress: createInitialDinleProgress(),
    autoLevelUp: true,
    prefs: {
      confusablePair: 'k-t',
      dinleMode: 'koy',
      kategoriGameMode: 'hangi',
      kategoriFilter: 'hepsi',
      kategoriExplore: 'hayvan',
    },
    confusionLog: [],
    ling6History: [],
    activeProgram: null,
  };
}

export interface ProfileStore {
  version: number;
  profiles: Profile[];
}

/**
 * Astra P0 düzeltmesi (1.1 & 1.2):
 * - Kayıt bazlı doğrulama: tek bozuk profil tüm listeyi [] yapmaz, atlanır.
 * - İdempotent v1 -> v2 migrasyon: kaldırılan modlar (bul/kat/mix/sah/ayir) ve
 *   düşürülen üst sınırlar (bellek 4->3) güvenle dönüştürülür.
 */
export function loadProfiles(storage: Storage = localStorage): Profile[] {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<ProfileStore>;
    if (!parsed || !Array.isArray(parsed.profiles)) return [];
    const valid: Profile[] = [];
    for (const item of parsed.profiles) {
      if (!item || typeof item !== 'object') continue;
      try {
        valid.push(migrateProfile(item as Partial<Profile>));
      } catch {
        // Bozuk tekil kayıt diğer profilleri bozmaz
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveProfiles(profiles: Profile[], storage: Storage = localStorage): void {
  const payload: ProfileStore = { version: 2, profiles };
  storage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function normalizeDinleMode(raw: unknown): DinleMode {
  if (raw === 'bahce' || raw === 'sah') return 'bahce';
  return 'koy';
}

function normalizeKategoriMode(raw: unknown): KategoriGameMode {
  return raw === 'degil' ? 'degil' : 'hangi';
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function computeGameCups(profile: Profile, gameId: GameId): number {
  if (gameId === 'dinle') {
    const k = profile.dinleProgress?.koy?.totalStars ?? 0;
    const b = profile.dinleProgress?.bahce?.totalStars ?? 0;
    return Math.floor(k / DINLE_STARS_PER_LEVEL.koy) + Math.floor(b / DINLE_STARS_PER_LEVEL.bahce);
  }
  return Math.floor((profile.stars[gameId] ?? 0) / 4);
}

export function normalizeHomeProgram(program: HomeProgram | null | undefined): HomeProgram | null {
  if (!program || !Array.isArray(program.items)) return null;
  const items = program.items
    .filter((it) => it && GAME_CATALOG[it.gameId])
    .map((it, idx) => {
      let mode = it.mode;
      let maxLvl = GAME_CATALOG[it.gameId].maxLevel;
      if (it.gameId === 'dinle') {
        mode = normalizeDinleMode(it.mode);
        maxLvl = DINLE_MAX_LEVEL[mode as DinleMode];
      }
      return {
        ...it,
        itemId: it.itemId || `task-${idx + 1}`,
        mode,
        level: clampInt(it.level, 1, maxLvl, 1),
        targetRounds: clampInt(it.targetRounds, 1, 20, 4),
      };
    });
  if (items.length === 0) return null;
  return { ...program, items };
}

export function migrateProfile(p: Partial<Profile>): Profile {
  const base = createProfile({
    name: typeof p.name === 'string' ? p.name : 'Kişi 1',
    avatar: typeof p.avatar === 'string' ? p.avatar : '🧒',
    ageGroup: p.ageGroup === '0-3' ? '0-3' : '3-6',
    deviceType: p.deviceType,
    deviceSide: p.deviceSide,
  });

  const mergedLevels = { ...base.levels, ...(p.levels ?? {}) };
  for (const id of ALL_GAME_IDS) {
    const maxL = GAME_CATALOG[id].maxLevel;
    mergedLevels[id] = clampInt(mergedLevels[id], 1, maxL, 1);
  }

  const rawPrefs = (p.prefs ?? {}) as Record<string, unknown>;
  const dinleMode = normalizeDinleMode(rawPrefs.dinleMode);
  const kategoriGameMode = normalizeKategoriMode(rawPrefs.kategoriGameMode);

  // Astra P0 #1 düzeltmesi: v1 profilinde dinleProgress yoksa eski levels.dinle & stars.dinle kayıpsız aktarılır
  const rawDinle = p.dinleProgress;
  const legacyDinleStars = clampInt(p.stars?.dinle, 0, 100000, 0);
  const legacyDinleLevel = clampInt(p.levels?.dinle, 1, 5, 1);

  let dinleProgress: DinleProgress;
  if (rawDinle && rawDinle.koy && rawDinle.bahce) {
    dinleProgress = {
      koy: {
        level: clampInt(rawDinle.koy.level, 1, DINLE_MAX_LEVEL.koy, 1),
        starsInLevel: clampInt(rawDinle.koy.starsInLevel, 0, DINLE_STARS_PER_LEVEL.koy - 1, 0),
        totalStars: clampInt(rawDinle.koy.totalStars, 0, 100000, 0),
      },
      bahce: {
        level: clampInt(rawDinle.bahce.level, 1, DINLE_MAX_LEVEL.bahce, 1),
        starsInLevel: clampInt(rawDinle.bahce.starsInLevel, 0, DINLE_STARS_PER_LEVEL.bahce - 1, 0),
        totalStars: clampInt(rawDinle.bahce.totalStars, 0, 100000, 0),
      },
    };
  } else {
    const isBahce = dinleMode === 'bahce';
    const koyStars = isBahce ? 0 : legacyDinleStars;
    const bahceStars = isBahce ? legacyDinleStars : 0;
    dinleProgress = {
      koy: {
        level: isBahce ? 1 : clampInt(legacyDinleLevel, 1, DINLE_MAX_LEVEL.koy, 1),
        starsInLevel: koyStars % DINLE_STARS_PER_LEVEL.koy,
        totalStars: koyStars,
      },
      bahce: {
        level: isBahce ? clampInt(legacyDinleLevel, 1, DINLE_MAX_LEVEL.bahce, 1) : 1,
        starsInLevel: bahceStars % DINLE_STARS_PER_LEVEL.bahce,
        totalStars: bahceStars,
      },
    };
  }
  mergedLevels.dinle = dinleProgress[dinleMode].level;

  const confusionLog: ConfusionRecord[] = Array.isArray(p.confusionLog)
    ? p.confusionLog.slice(-200).map((rec) => ({
        ...rec,
        taskType: rec.taskType ?? 'legacy',
      }))
    : [];

  return {
    ...base,
    ...p,
    levels: mergedLevels,
    stars: { ...base.stars, ...(p.stars ?? {}) },
    stats: { ...base.stats, ...(p.stats ?? {}) },
    dinleProgress,
    prefs: {
      confusablePair:
        typeof rawPrefs.confusablePair === 'string' ? rawPrefs.confusablePair : base.prefs.confusablePair,
      dinleMode,
      kategoriGameMode,
      kategoriFilter:
        typeof rawPrefs.kategoriFilter === 'string'
          ? (rawPrefs.kategoriFilter as Profile['prefs']['kategoriFilter'])
          : base.prefs.kategoriFilter,
      kategoriExplore:
        typeof rawPrefs.kategoriExplore === 'string'
          ? (rawPrefs.kategoriExplore as Profile['prefs']['kategoriExplore'])
          : base.prefs.kategoriExplore,
    },
    confusionLog,
    ling6History: Array.isArray(p.ling6History) ? p.ling6History.slice(-100) : [],
    activeProgram: normalizeHomeProgram(p.activeProgram),
  };
}

/**
 * Genel tek-seçimli & bellek oyunları için tur kaydı.
 * Not: Sık karışan sesler (ses) L3->L4 otomatik atlamaz (L4 harf-ses eşleştirme yetişkinle seçilir).
 */
export function recordRoundOutcome(
  profile: Profile,
  gameId: GameId,
  outcome: { hadMistakeThisRound: boolean; repeatCount: number }
): { updated: Profile; leveledUp: boolean } {
  const maxAutoLvl = gameId === 'ses' ? 3 : GAME_CATALOG[gameId].maxLevel;
  const nextStars = (profile.stars[gameId] ?? 0) + 1;
  const curLvl = profile.levels[gameId] ?? 1;
  const leveledUp = profile.autoLevelUp && nextStars % 4 === 0 && curLvl < maxAutoLvl;
  const nextLvl = leveledUp ? curLvl + 1 : curLvl;
  const prevStat = profile.stats[gameId] ?? {
    firstTryOk: 0,
    firstTryFail: 0,
    totalRepeats: 0,
    totalSessions: 0,
  };

  const updated: Profile = {
    ...profile,
    lastPlayedAt: new Date().toISOString(),
    stars: { ...profile.stars, [gameId]: nextStars },
    levels: { ...profile.levels, [gameId]: nextLvl },
    stats: {
      ...profile.stats,
      [gameId]: {
        firstTryOk: prevStat.firstTryOk + (outcome.hadMistakeThisRound ? 0 : 1),
        firstTryFail: prevStat.firstTryFail + (outcome.hadMistakeThisRound ? 1 : 0),
        totalRepeats: prevStat.totalRepeats + outcome.repeatCount,
        totalSessions: prevStat.totalSessions + 1,
      },
    },
  };
  return { updated, leveledUp };
}

/**
 * Astra P0 düzeltmesi (1.3): Dinle ve yap için Koy (4 yıldız) ve Bahçe (5 yıldız) ayrı ilerleme.
 */
export function recordDinleOutcome(
  profile: Profile,
  mode: DinleMode,
  outcome: { hadMistakeThisRound: boolean; repeatCount: number }
): { updated: Profile; leveledUp: boolean } {
  const cur = profile.dinleProgress[mode];
  const threshold = DINLE_STARS_PER_LEVEL[mode]; // koy: 4, bahce: 5
  const maxLvl = DINLE_MAX_LEVEL[mode]; // koy: 4, bahce: 2

  const nextTotal = cur.totalStars + 1;
  const nextInLevel = cur.starsInLevel + 1;
  const leveledUp = profile.autoLevelUp && nextInLevel >= threshold && cur.level < maxLvl;

  const nextModeProgress = {
    level: leveledUp ? cur.level + 1 : cur.level,
    starsInLevel: leveledUp ? 0 : nextInLevel % threshold,
    totalStars: nextTotal,
  };

  const prevStat = profile.stats.dinle ?? {
    firstTryOk: 0,
    firstTryFail: 0,
    totalRepeats: 0,
    totalSessions: 0,
  };

  const nextDinleProgress: DinleProgress = {
    ...profile.dinleProgress,
    [mode]: nextModeProgress,
  };

  const updated: Profile = {
    ...profile,
    lastPlayedAt: new Date().toISOString(),
    dinleProgress: nextDinleProgress,
    levels: { ...profile.levels, dinle: nextModeProgress.level },
    stars: {
      ...profile.stars,
      dinle: nextDinleProgress.koy.totalStars + nextDinleProgress.bahce.totalStars,
    },
    stats: {
      ...profile.stats,
      dinle: {
        firstTryOk: prevStat.firstTryOk + (outcome.hadMistakeThisRound ? 0 : 1),
        firstTryFail: prevStat.firstTryFail + (outcome.hadMistakeThisRound ? 1 : 0),
        totalRepeats: prevStat.totalRepeats + outcome.repeatCount,
        totalSessions: prevStat.totalSessions + 1,
      },
    },
  };
  return { updated, leveledUp };
}

export function appendConfusionRecord(profile: Profile, rec: ConfusionRecord): Profile {
  return {
    ...profile,
    confusionLog: [...profile.confusionLog, rec].slice(-200),
  };
}

export function appendLing6Session(profile: Profile, session: Ling6Session): Profile {
  return {
    ...profile,
    lastPlayedAt: session.timestamp,
    ling6History: [session, ...profile.ling6History].slice(0, 100),
  };
}

export function applyHomeProgramToProfile(profile: Profile, program: HomeProgram): Profile {
  const normalized = normalizeHomeProgram(program);
  if (!normalized) return profile;

  const nextLevels = { ...profile.levels };
  const nextDinleProgress: DinleProgress = {
    koy: { ...profile.dinleProgress.koy },
    bahce: { ...profile.dinleProgress.bahce },
  };
  const nextPrefs = { ...profile.prefs };

  for (const item of normalized.items) {
    if (!GAME_CATALOG[item.gameId]) continue;
    if (item.gameId === 'dinle') {
      const m = normalizeDinleMode(item.mode);
      nextDinleProgress[m].level = Math.max(1, Math.min(DINLE_MAX_LEVEL[m], item.level));
      nextPrefs.dinleMode = m;
      nextLevels.dinle = nextDinleProgress[m].level;
    } else {
      nextLevels[item.gameId] = Math.max(1, Math.min(GAME_CATALOG[item.gameId].maxLevel, item.level));
      if (item.gameId === 'ses' && item.pairKey) {
        nextPrefs.confusablePair = item.pairKey;
      }
    }
  }
  return {
    ...profile,
    ageGroup: normalized.ageGroup,
    levels: nextLevels,
    dinleProgress: nextDinleProgress,
    prefs: nextPrefs,
    activeProgram: normalized,
  };
}

export interface BackupEnvelope {
  schema: 'dinleme-oyunlari-backup';
  version: 2;
  exportedAt: string;
  profiles: Profile[];
}

export function exportProfilesJson(profiles: Profile[]): string {
  const env: BackupEnvelope = {
    schema: 'dinleme-oyunlari-backup',
    version: 2,
    exportedAt: new Date().toISOString(),
    profiles,
  };
  return JSON.stringify(env, null, 2);
}

export function importProfilesJson(raw: string): Profile[] {
  const parsed = JSON.parse(raw) as Partial<BackupEnvelope>;
  if (parsed.schema !== 'dinleme-oyunlari-backup' || !Array.isArray(parsed.profiles)) {
    throw new Error('Geçersiz yedek dosyası biçimi.');
  }
  const out: Profile[] = [];
  for (const item of parsed.profiles) {
    if (!item || typeof item !== 'object') continue;
    out.push(migrateProfile(item as Partial<Profile>));
  }
  return out;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // ignore
  }
  return false;
}

export function shouldRemindBackup(storage: Storage = localStorage): boolean {
  try {
    const profiles = loadProfiles(storage);
    if (profiles.length === 0) return false;
    const raw = storage.getItem(LAST_BACKUP_KEY);
    const refTime = raw
      ? new Date(raw).getTime()
      : Math.min(...profiles.map((p) => new Date(p.createdAt).getTime()));
    const diffDays = (Date.now() - refTime) / (1000 * 60 * 60 * 24);
    return diffDays >= 7;
  } catch {
    return false;
  }
}

export function markBackupCompleted(storage: Storage = localStorage): void {
  try {
    storage.setItem(LAST_BACKUP_KEY, new Date().toISOString());
  } catch {
    // ignore
  }
}
