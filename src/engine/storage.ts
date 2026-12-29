import { GAME_CATALOG } from '@/data/activities';
import { CONFUSABLE_PAIRS } from '@/data/phonology';
import { DINLE_MAX_LEVEL, DINLE_STARS_PER_LEVEL } from '@/engine/dinleVeYap';
import {
  exportAllProgramProgress,
  importAllProgramProgress,
  type ProgramProgress,
} from '@/state/programProgress';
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

export const STORAGE_KEY = 'dbo_profiles_v1';
export const CURRENT_PROFILE_SCHEMA_VERSION = 3;
const LAST_BACKUP_KEY = 'dbo_last_backup_at';
const ALL_GAME_IDS = Object.keys(GAME_CATALOG) as GameId[];
const VALID_PAIR_KEYS = new Set<string>([...CONFUSABLE_PAIRS.map((g) => g.key), 'mix']);
const VALID_DEVICE_TYPES = new Set<DeviceType>(['none', 'hearing-aid', 'cochlear-implant', 'bimodal', 'other']);
const VALID_DEVICE_SIDES = new Set<DeviceSide>(['bilateral', 'left', 'right', 'unspecified']);
const VALID_LING6_SOUNDS = new Set<string>(['m', 'u', 'a', 'i', 'ş', 's', 'sessiz']);
const VALID_LING6_CONDITIONS = new Set<Ling6Session['condition']>(['free-field', 'left', 'right']);

function getSafeStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function isOwnGameId(val: unknown): val is GameId {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(GAME_CATALOG, val);
}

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
    schemaVersion: CURRENT_PROFILE_SCHEMA_VERSION,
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

export type ProfilesLoadStatus = 'ok' | 'missing' | 'corrupt' | 'unavailable';

export interface ProfilesLoadResult {
  status: ProfilesLoadStatus;
  profiles: Profile[];
  corruptBackupKey?: string;
}

export type ProfileEditablePatch = Partial<
  Pick<Profile, 'name' | 'avatar' | 'ageGroup' | 'deviceType' | 'deviceSide'>
>;

/**
 * Deterministik tekilleştirme: aynı (veya trim sonrası aynı) kimliğe sahip ikinci kayda
 * her okumada aynı sabit kimlik atanır (rastgele id üretip seçili profili kaybetmez).
 */
export function dedupeProfileIds(profiles: Profile[]): Profile[] {
  const seen = new Set<string>();
  return profiles.map((p) => {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      return p;
    }
    let n = 2;
    let nextId = `${p.id}__dup_${n}`;
    while (seen.has(nextId)) {
      n += 1;
      nextId = `${p.id}__dup_${n}`;
    }
    seen.add(nextId);
    return { ...p, id: nextId };
  });
}

/**
 * Ayrıştırılmış profil okuma: ok | missing | corrupt | unavailable.
 * Bozuk JSON durumunda ham metin yedek anahtara kopyalanır, üzerine yazılmaz.
 */
export function loadProfilesResult(storage?: Storage): ProfilesLoadResult {
  const store = getSafeStorage(storage);
  if (!store) return { status: 'unavailable', profiles: [] };

  let raw: string | null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return { status: 'unavailable', profiles: [] };
  }
  if (raw === null) return { status: 'missing', profiles: [] };

  try {
    const parsed = JSON.parse(raw) as Partial<ProfileStore>;
    if (!parsed || !Array.isArray(parsed.profiles)) {
      const backupKey = `dbo_profiles_corrupt_backup_${Date.now()}`;
      try {
        store.setItem(backupKey, raw);
      } catch {
        // ignore
      }
      return { status: 'corrupt', profiles: [], corruptBackupKey: backupKey };
    }
    const valid: Profile[] = [];
    for (let i = 0; i < parsed.profiles.length; i++) {
      const item = parsed.profiles[i];
      if (!item || typeof item !== 'object') continue;
      try {
        valid.push(migrateProfile(item as Partial<Profile>, `p_missing_${i}`));
      } catch {
        // Bozuk tekil kayıt diğer profilleri bozmaz
      }
    }
    return { status: 'ok', profiles: dedupeProfileIds(valid) };
  } catch {
    const backupKey = `dbo_profiles_corrupt_backup_${Date.now()}`;
    try {
      store.setItem(backupKey, raw);
    } catch {
      // ignore
    }
    return { status: 'corrupt', profiles: [], corruptBackupKey: backupKey };
  }
}

export function loadProfiles(storage?: Storage): Profile[] {
  return loadProfilesResult(storage).profiles;
}

export function saveProfiles(profiles: Profile[], storage?: Storage): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  const payload: ProfileStore = { version: CURRENT_PROFILE_SCHEMA_VERSION, profiles: dedupeProfileIds(profiles) };
  store.setItem(STORAGE_KEY, JSON.stringify(payload));
}

export interface MutateProfilesResult {
  status: ProfilesLoadStatus;
  profiles: Profile[];
  saved: boolean;
  saveError?: 'corrupt' | 'quota';
}

/**
 * Kanonik çoklu-sekme güvenli profil mutasyonu:
 * - status === 'corrupt': bozuk depoyu asla ezmez.
 * - status === 'unavailable': bellek içi fallbackList üzerinden güvenli çalışır ([A] -> [A, B]).
 * - status === 'ok' | 'missing': taze depodan okur; boş [] gerçek silme olarak korunur (diriltme yok).
 */
export function mutateProfilesInStorage(
  updater: (current: Profile[]) => Profile[],
  fallbackList: Profile[],
  storage?: Storage
): MutateProfilesResult {
  const loaded = loadProfilesResult(storage);
  if (loaded.status === 'corrupt') {
    return { status: 'corrupt', profiles: fallbackList, saved: false, saveError: 'corrupt' };
  }
  const base = loaded.status === 'unavailable' ? fallbackList : loaded.profiles;
  const next = dedupeProfileIds(updater(base));
  if (loaded.status === 'unavailable') {
    return { status: 'unavailable', profiles: next, saved: false };
  }
  try {
    saveProfiles(next, storage);
    return { status: loaded.status, profiles: next, saved: true };
  } catch {
    // Kota hatasında diske yazılamayan yarım durumu kabul etme; disk gerçeğini (base) koru
    // ve updater'ı ikinci kez çalıştırma.
    return { status: loaded.status, profiles: base, saved: false, saveError: 'quota' };
  }
}

/** Profil düzenlemede yalnız izinli ve değişen alanları uygular; yıldız/tur/Ling-6'ya dokunmaz */
export function applyProfilePatch(profile: Profile, patch: ProfileEditablePatch): Profile {
  const next = { ...profile };
  if (typeof patch.name === 'string' && patch.name.trim()) {
    next.name = patch.name.trim().slice(0, 20);
  }
  if (typeof patch.avatar === 'string' && patch.avatar.trim()) {
    next.avatar = patch.avatar.trim().slice(0, 8);
  }
  if (patch.ageGroup === '0-3' || patch.ageGroup === '3-6') {
    next.ageGroup = patch.ageGroup;
  }
  if (typeof patch.deviceType === 'string' && VALID_DEVICE_TYPES.has(patch.deviceType)) {
    next.deviceType = patch.deviceType;
  }
  if (typeof patch.deviceSide === 'string' && VALID_DEVICE_SIDES.has(patch.deviceSide)) {
    next.deviceSide = patch.deviceSide;
  }
  return next;
}

function normalizeDinleMode(raw: unknown): DinleMode {
  if (raw === 'bahce' || raw === 'sah') return 'bahce';
  return 'koy';
}

function normalizeKategoriMode(raw: unknown): KategoriGameMode {
  return raw === 'degil' ? 'degil' : 'hangi';
}

/** Katı tamsayı sıkıştırma: yalnız sonlu number kabul eder (null/""/[]/{toString:null} reddedilir) */
function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  const n = Math.floor(val);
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
  if (!program || typeof program !== 'object' || !Array.isArray(program.items)) return null;
  const seenIds = new Set<string>();
  let seq = 1;
  const items = program.items
    .filter((it) => {
      if (!it || typeof it !== 'object' || !isOwnGameId(it.gameId)) return false;
      if (it.gameId === 'ses' && it.pairKey !== undefined) {
        if (typeof it.pairKey !== 'string' || !VALID_PAIR_KEYS.has(it.pairKey)) return false;
      }
      return true;
    })
    .map((it, idx) => {
      let mode = typeof it.mode === 'string' ? it.mode : undefined;
      let maxLvl = GAME_CATALOG[it.gameId].maxLevel;
      if (it.gameId === 'dinle') {
        mode = normalizeDinleMode(it.mode);
        maxLvl = DINLE_MAX_LEVEL[mode as DinleMode];
      }
      const pairKey =
        it.gameId === 'ses' && typeof it.pairKey === 'string' && VALID_PAIR_KEYS.has(it.pairKey)
          ? it.pairKey
          : undefined;
      let itemId = typeof it.itemId === 'string' && it.itemId.trim() ? it.itemId.trim().slice(0, 40) : `task-${idx + 1}`;
      while (seenIds.has(itemId)) {
        itemId = `task-${seq++}`;
      }
      seenIds.add(itemId);
      return {
        itemId,
        gameId: it.gameId,
        mode,
        pairKey,
        level: clampInt(it.level, 1, maxLvl, 1),
        targetRounds: clampInt(it.targetRounds, 1, 20, 4),
        note: typeof it.note === 'string' && it.note.trim() ? it.note.trim().slice(0, 80) : undefined,
      };
    });
  if (items.length === 0) return null;
  return {
    id: typeof program.id === 'string' && program.id.trim() ? program.id.trim().slice(0, 60) : `hp_${Date.now()}`,
    title: typeof program.title === 'string' && program.title.trim() ? program.title.trim().slice(0, 60) : 'Ev programı',
    therapistName:
      typeof program.therapistName === 'string' && program.therapistName.trim()
        ? program.therapistName.trim().slice(0, 40)
        : undefined,
    createdAt: typeof program.createdAt === 'string' ? program.createdAt : new Date().toISOString(),
    ageGroup: program.ageGroup === '0-3' ? '0-3' : '3-6',
    weeklyMinutesGoal: clampInt(program.weeklyMinutesGoal, 5, 300, 30),
    items,
  };
}

export function migrateProfile(p: Partial<Profile>, fallbackId?: string): Profile {
  const safeName = typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 20) : 'Kişi 1';
  const safeAvatar = typeof p.avatar === 'string' && p.avatar.trim() ? p.avatar.trim().slice(0, 8) : '🧒';
  const safeDeviceType: DeviceType =
    typeof p.deviceType === 'string' && VALID_DEVICE_TYPES.has(p.deviceType as DeviceType)
      ? (p.deviceType as DeviceType)
      : 'none';
  const safeDeviceSide: DeviceSide =
    typeof p.deviceSide === 'string' && VALID_DEVICE_SIDES.has(p.deviceSide as DeviceSide)
      ? (p.deviceSide as DeviceSide)
      : 'unspecified';

  const base = createProfile({
    name: safeName,
    avatar: safeAvatar,
    ageGroup: p.ageGroup === '0-3' ? '0-3' : '3-6',
    deviceType: safeDeviceType,
    deviceSide: safeDeviceSide,
  });

  const rawLevels = (p.levels && typeof p.levels === 'object' ? p.levels : {}) as Record<string, unknown>;
  const rawStars = (p.stars && typeof p.stars === 'object' ? p.stars : {}) as Record<string, unknown>;
  const rawStats = (p.stats && typeof p.stats === 'object' ? p.stats : {}) as Record<string, unknown>;

  const mergedLevels = createInitialLevels();
  const mergedStars = createInitialStars();
  const mergedStats = createInitialStats();

  for (const id of ALL_GAME_IDS) {
    const maxL = GAME_CATALOG[id].maxLevel;
    mergedLevels[id] = clampInt(rawLevels[id], 1, maxL, 1);
    mergedStars[id] = clampInt(rawStars[id], 0, 100000, 0);
    const st = rawStats[id];
    if (st && typeof st === 'object') {
      const s = st as Partial<GameStat>;
      mergedStats[id] = {
        firstTryOk: clampInt(s.firstTryOk, 0, 1000000, 0),
        firstTryFail: clampInt(s.firstTryFail, 0, 1000000, 0),
        totalRepeats: clampInt(s.totalRepeats, 0, 1000000, 0),
        totalSessions: clampInt(s.totalSessions, 0, 1000000, 0),
      };
    }
  }

  const rawPrefs = (p.prefs && typeof p.prefs === 'object' ? p.prefs : {}) as Record<string, unknown>;
  const dinleMode = normalizeDinleMode(rawPrefs.dinleMode);
  const kategoriGameMode = normalizeKategoriMode(rawPrefs.kategoriGameMode);

  const prevSchema = typeof p.schemaVersion === 'number' && Number.isFinite(p.schemaVersion) ? p.schemaVersion : 0;

  // Tek seferlik v1 -> v2.0 -> v2.0.3 kurtarma (schemaVersion < 3):
  // - v2.0'da dinleProgress {level:1, totalStars:0} yazılıp stars.dinle>0 VEYA elle seçilmiş levels.dinle>1
  //   kaldıysa kurtarılır; schemaVersion >= 3 profillerde bir daha tetiklenmez (elle L1 seçimi korunur).
  const rawDinle = p.dinleProgress;
  const legacyDinleStars = mergedStars.dinle;
  const legacyDinleLevel = clampInt(rawLevels.dinle, 1, 5, 1);

  const hasValidRawDinle = Boolean(
    rawDinle &&
      typeof rawDinle === 'object' &&
      rawDinle.koy &&
      typeof rawDinle.koy === 'object' &&
      rawDinle.bahce &&
      typeof rawDinle.bahce === 'object'
  );
  const rawDinleSum = hasValidRawDinle
    ? clampInt(rawDinle!.koy.totalStars, 0, 100000, 0) + clampInt(rawDinle!.bahce.totalStars, 0, 100000, 0)
    : 0;
  const rawDinleMaxLevel = hasValidRawDinle
    ? Math.max(clampInt(rawDinle!.koy.level, 1, DINLE_MAX_LEVEL.koy, 1), clampInt(rawDinle!.bahce.level, 1, DINLE_MAX_LEVEL.bahce, 1))
    : 1;

  const needsLegacyDinleRecovery =
    !hasValidRawDinle ||
    (prevSchema < CURRENT_PROFILE_SCHEMA_VERSION &&
      rawDinleSum === 0 &&
      (legacyDinleStars > 0 || (rawDinleMaxLevel === 1 && legacyDinleLevel > 1)));

  let dinleProgress: DinleProgress;
  if (!needsLegacyDinleRecovery && hasValidRawDinle) {
    dinleProgress = {
      koy: {
        level: clampInt(rawDinle!.koy.level, 1, DINLE_MAX_LEVEL.koy, 1),
        starsInLevel: clampInt(rawDinle!.koy.starsInLevel, 0, DINLE_STARS_PER_LEVEL.koy - 1, 0),
        totalStars: clampInt(rawDinle!.koy.totalStars, 0, 100000, 0),
      },
      bahce: {
        level: clampInt(rawDinle!.bahce.level, 1, DINLE_MAX_LEVEL.bahce, 1),
        starsInLevel: clampInt(rawDinle!.bahce.starsInLevel, 0, DINLE_STARS_PER_LEVEL.bahce - 1, 0),
        totalStars: clampInt(rawDinle!.bahce.totalStars, 0, 100000, 0),
      },
    };
  } else {
    const isBahce = dinleMode === 'bahce';
    const koyStars = isBahce ? 0 : legacyDinleStars;
    const bahceStars = isBahce ? legacyDinleStars : 0;
    const existingKoyLevel = hasValidRawDinle ? clampInt(rawDinle!.koy.level, 1, DINLE_MAX_LEVEL.koy, 1) : 1;
    const existingBahceLevel = hasValidRawDinle ? clampInt(rawDinle!.bahce.level, 1, DINLE_MAX_LEVEL.bahce, 1) : 1;
    const inferFromStars = hasValidRawDinle && rawDinleSum === 0 && legacyDinleLevel === 1 && legacyDinleStars > 0;
    const inferredKoyLevel =
      existingKoyLevel > 1
        ? existingKoyLevel
        : inferFromStars
          ? Math.min(DINLE_MAX_LEVEL.koy, Math.floor(koyStars / DINLE_STARS_PER_LEVEL.koy) + 1)
          : legacyDinleLevel;
    const inferredBahceLevel =
      existingBahceLevel > 1
        ? existingBahceLevel
        : inferFromStars
          ? Math.min(DINLE_MAX_LEVEL.bahce, Math.floor(bahceStars / DINLE_STARS_PER_LEVEL.bahce) + 1)
          : legacyDinleLevel;
    dinleProgress = {
      koy: {
        level: isBahce ? existingKoyLevel : clampInt(inferredKoyLevel, 1, DINLE_MAX_LEVEL.koy, 1),
        starsInLevel: koyStars % DINLE_STARS_PER_LEVEL.koy,
        totalStars: koyStars,
      },
      bahce: {
        level: isBahce ? clampInt(inferredBahceLevel, 1, DINLE_MAX_LEVEL.bahce, 1) : existingBahceLevel,
        starsInLevel: bahceStars % DINLE_STARS_PER_LEVEL.bahce,
        totalStars: bahceStars,
      },
    };
  }
  mergedLevels.dinle = dinleProgress[dinleMode].level;
  mergedStars.dinle = dinleProgress.koy.totalStars + dinleProgress.bahce.totalStars;

  const confusionLog: ConfusionRecord[] = Array.isArray(p.confusionLog)
    ? p.confusionLog
        .filter(
          (rec): rec is ConfusionRecord =>
            Boolean(
              rec &&
                typeof rec === 'object' &&
                typeof rec.pairKey === 'string' &&
                typeof rec.target === 'string' &&
                typeof rec.chosen === 'string'
            )
        )
        .slice(-200)
        .map((rec) => ({
          pairKey: rec.pairKey,
          target: rec.target,
          chosen: rec.chosen,
          correct: Boolean(rec.correct),
          timestamp: typeof rec.timestamp === 'string' ? rec.timestamp : new Date().toISOString(),
          taskType: rec.taskType === 'word' || rec.taskType === 'initial-sound' || rec.taskType === 'legacy' ? rec.taskType : 'legacy',
          stimulusText: typeof rec.stimulusText === 'string' ? rec.stimulusText : undefined,
          level: typeof rec.level === 'number' && Number.isFinite(rec.level) ? Math.floor(rec.level) : undefined,
        }))
    : [];

  // Katı Ling-6 oturum doğrulaması: bozuk/null giriş içeren oturum kırpılıp uydurulmaz, elenir
  const ling6History: Ling6Session[] = Array.isArray(p.ling6History)
    ? p.ling6History
        .filter((s): s is Ling6Session => {
          if (!s || typeof s !== 'object') return false;
          if (typeof s.id !== 'string' || !s.id.trim()) return false;
          if (typeof s.date !== 'string' || !s.date.trim()) return false;
          if (typeof s.distanceMeters !== 'number' || !Number.isFinite(s.distanceMeters) || s.distanceMeters <= 0 || s.distanceMeters > 10) {
            return false;
          }
          if (!Array.isArray(s.entries) || s.entries.length === 0) return false;
          return s.entries.every(
            (e) =>
              Boolean(
                e &&
                  typeof e === 'object' &&
                  typeof e.sound === 'string' &&
                  VALID_LING6_SOUNDS.has(e.sound) &&
                  typeof e.detected === 'boolean' &&
                  typeof e.isCatchTrial === 'boolean'
              )
          );
        })
        .slice(0, 100)
        .map((s) => ({
          id: s.id,
          date: s.date,
          timestamp: typeof s.timestamp === 'string' ? s.timestamp : new Date().toISOString(),
          distanceMeters: s.distanceMeters,
          condition: VALID_LING6_CONDITIONS.has(s.condition) ? s.condition : 'free-field',
          notes: typeof s.notes === 'string' ? s.notes.slice(0, 200) : '',
          entries: s.entries.map((e) => ({
            sound: e.sound,
            detected: e.detected,
            isCatchTrial: e.isCatchTrial,
          })),
        }))
    : [];

  const safeConfusablePair =
    typeof rawPrefs.confusablePair === 'string' && VALID_PAIR_KEYS.has(rawPrefs.confusablePair)
      ? rawPrefs.confusablePair
      : base.prefs.confusablePair;

  return {
    id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : (fallbackId ?? base.id),
    schemaVersion: CURRENT_PROFILE_SCHEMA_VERSION,
    name: safeName,
    avatar: safeAvatar,
    ageGroup: base.ageGroup,
    deviceType: safeDeviceType,
    deviceSide: safeDeviceSide,
    stereoEnabled: typeof p.stereoEnabled === 'boolean' ? p.stereoEnabled : false,
    createdAt: typeof p.createdAt === 'string' ? p.createdAt : base.createdAt,
    lastPlayedAt: typeof p.lastPlayedAt === 'string' ? p.lastPlayedAt : null,
    levels: mergedLevels,
    stars: mergedStars,
    stats: mergedStats,
    dinleProgress,
    autoLevelUp: typeof p.autoLevelUp === 'boolean' ? p.autoLevelUp : true,
    prefs: {
      confusablePair: safeConfusablePair,
      dinleMode,
      kategoriGameMode,
      kategoriFilter:
        typeof rawPrefs.kategoriFilter === 'string' &&
        ['hepsi', 'hayvan', 'yiyecek', 'taşıt', 'giyecek'].includes(rawPrefs.kategoriFilter)
          ? (rawPrefs.kategoriFilter as Profile['prefs']['kategoriFilter'])
          : base.prefs.kategoriFilter,
      kategoriExplore:
        typeof rawPrefs.kategoriExplore === 'string' &&
        ['hayvan', 'yiyecek', 'taşıt', 'giyecek'].includes(rawPrefs.kategoriExplore)
          ? (rawPrefs.kategoriExplore as Profile['prefs']['kategoriExplore'])
          : base.prefs.kategoriExplore,
    },
    confusionLog,
    ling6History,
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
  outcome: { hadMistakeThisRound: boolean; repeatCount: number },
  opts?: { suppressAutoLevelUp?: boolean }
): { updated: Profile; leveledUp: boolean } {
  const maxAutoLvl = gameId === 'ses' ? 3 : GAME_CATALOG[gameId].maxLevel;
  const nextStars = (profile.stars[gameId] ?? 0) + 1;
  const curLvl = profile.levels[gameId] ?? 1;
  const leveledUp = !opts?.suppressAutoLevelUp && profile.autoLevelUp && nextStars % 4 === 0 && curLvl < maxAutoLvl;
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
  outcome: { hadMistakeThisRound: boolean; repeatCount: number },
  opts?: { suppressAutoLevelUp?: boolean }
): { updated: Profile; leveledUp: boolean } {
  const cur = profile.dinleProgress[mode];
  const threshold = DINLE_STARS_PER_LEVEL[mode]; // koy: 4, bahce: 5
  const maxLvl = DINLE_MAX_LEVEL[mode]; // koy: 4, bahce: 2

  const nextTotal = cur.totalStars + 1;
  const nextInLevel = cur.starsInLevel + 1;
  const leveledUp = !opts?.suppressAutoLevelUp && profile.autoLevelUp && nextInLevel >= threshold && cur.level < maxLvl;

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
  programProgress?: Record<string, ProgramProgress>;
}

export function exportProfilesJson(profiles: Profile[]): string {
  const programProgress = exportAllProgramProgress(profiles);
  const env: BackupEnvelope = {
    schema: 'dinleme-oyunlari-backup',
    version: 2,
    exportedAt: new Date().toISOString(),
    profiles,
    ...(Object.keys(programProgress).length > 0 ? { programProgress } : {}),
  };
  return JSON.stringify(env, null, 2);
}

export function importProfilesJson(raw: string): Profile[] {
  const parsed = JSON.parse(raw) as Partial<BackupEnvelope>;
  if (parsed.schema !== 'dinleme-oyunlari-backup' || !Array.isArray(parsed.profiles)) {
    throw new Error('Geçersiz yedek dosyası biçimi.');
  }
  const out: Profile[] = [];
  for (let i = 0; i < parsed.profiles.length; i++) {
    const item = parsed.profiles[i];
    if (!item || typeof item !== 'object') continue;
    out.push(migrateProfile(item as Partial<Profile>, `p_import_${i}`));
  }
  if (parsed.programProgress) {
    importAllProgramProgress(parsed.programProgress);
  }
  return dedupeProfileIds(out);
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

export function shouldRemindBackup(storage?: Storage): boolean {
  try {
    const store = getSafeStorage(storage);
    if (!store) return false;
    const profiles = loadProfiles(store);
    if (profiles.length === 0) return false;
    const raw = store.getItem(LAST_BACKUP_KEY);
    const refTime = raw
      ? new Date(raw).getTime()
      : Math.min(...profiles.map((p) => new Date(p.createdAt).getTime()));
    const diffDays = (Date.now() - refTime) / (1000 * 60 * 60 * 24);
    return diffDays >= 7;
  } catch {
    return false;
  }
}

export function markBackupCompleted(storage?: Storage): void {
  try {
    const store = getSafeStorage(storage);
    if (!store) return;
    store.setItem(LAST_BACKUP_KEY, new Date().toISOString());
  } catch {
    // ignore
  }
}
