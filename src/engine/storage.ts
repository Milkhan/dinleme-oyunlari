import { GAME_CATALOG } from '@/data/activities';
import type {
  AgeGroup,
  ConfusionRecord,
  DeviceSide,
  DeviceType,
  GameId,
  GameStat,
  HomeProgram,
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
    autoLevelUp: true,
    prefs: {
      confusablePair: 'k-t',
      memoryMode: 'hayvan',
      dinleMode: 'bul',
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

export function loadProfiles(storage: Storage = localStorage): Profile[] {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ProfileStore;
    if (!parsed || !Array.isArray(parsed.profiles)) return [];
    return parsed.profiles.map(migrateProfile);
  } catch {
    return [];
  }
}

export function saveProfiles(profiles: Profile[], storage: Storage = localStorage): void {
  const payload: ProfileStore = { version: 1, profiles };
  storage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function migrateProfile(p: Partial<Profile>): Profile {
  const base = createProfile({
    name: p.name ?? 'Kişi 1',
    avatar: p.avatar ?? '🧒',
    ageGroup: p.ageGroup === '0-3' ? '0-3' : '3-6',
    deviceType: p.deviceType,
    deviceSide: p.deviceSide,
  });
  return {
    ...base,
    ...p,
    levels: { ...base.levels, ...(p.levels ?? {}) },
    stars: { ...base.stars, ...(p.stars ?? {}) },
    stats: { ...base.stats, ...(p.stats ?? {}) },
    prefs: { ...base.prefs, ...(p.prefs ?? {}) },
    confusionLog: Array.isArray(p.confusionLog) ? p.confusionLog.slice(-200) : [],
    ling6History: Array.isArray(p.ling6History) ? p.ling6History.slice(-100) : [],
  };
}

/**
 * Opus düzeltmesi (Madde 16): İlk deneme doğrusu ve tekrar sayısı ayrı kaydedilir.
 * Sınırsız tekrar istatistiği şişirmez.
 */
export function recordRoundOutcome(
  profile: Profile,
  gameId: GameId,
  outcome: { hadMistakeThisRound: boolean; repeatCount: number }
): { updated: Profile; leveledUp: boolean } {
  const maxLvl = GAME_CATALOG[gameId].maxLevel;
  const nextStars = (profile.stars[gameId] ?? 0) + 1;
  const curLvl = profile.levels[gameId] ?? 1;
  const leveledUp = profile.autoLevelUp && nextStars % 4 === 0 && curLvl < maxLvl;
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
  const nextLevels = { ...profile.levels };
  for (const item of program.items) {
    if (GAME_CATALOG[item.gameId]) {
      nextLevels[item.gameId] = Math.max(1, Math.min(GAME_CATALOG[item.gameId].maxLevel, item.level));
    }
  }
  return {
    ...profile,
    ageGroup: program.ageGroup,
    levels: nextLevels,
    activeProgram: program,
  };
}

export interface BackupEnvelope {
  schema: 'dinleme-oyunlari-backup';
  version: 1;
  exportedAt: string;
  profiles: Profile[];
}

export function exportProfilesJson(profiles: Profile[]): string {
  const env: BackupEnvelope = {
    schema: 'dinleme-oyunlari-backup',
    version: 1,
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
  return parsed.profiles.map(migrateProfile);
}

/** Safari 7 gün veri silme koruması için kalıcı depolama isteği */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Sessizce yoksay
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
