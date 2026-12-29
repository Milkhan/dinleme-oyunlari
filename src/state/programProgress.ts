import type { HomeProgram, Profile } from '@/types/game';

/**
 * Aktif Terapist Ev Programı için tur ilerlemesi.
 * Profil şemasını değiştirmemek için ayrı bir localStorage anahtarında tutulur:
 * dbo_program_progress_<profilId>_<programId> -> { [itemId]: tamamlanan tur, _migrated?: 1 }
 */
function key(profileId: string, programId: string): string {
  return `dbo_program_progress_${profileId}_${programId}`;
}

export type ProgramProgress = Record<string, number>;

function sanitizeProgress(raw: unknown): ProgramProgress {
  if (!raw || typeof raw !== 'object') return {};
  const out: ProgramProgress = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = Math.floor(v);
    }
  }
  return out;
}

export function loadProgramProgress(profileId: string, programId: string): ProgramProgress {
  try {
    const raw = localStorage.getItem(key(profileId, programId));
    if (!raw) return {};
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return {};
  }
}

/**
 * Tek seferlik eski gameId sayacı -> itemId göçü (P1-03):
 * v2.0.1 artığı `{ ses: 3, "task-1": 1 }` gibi birikimleri ilk eşleşen itemId ile
 * TOPLAYARAK (`3 + 1 = 4`) birleştirir, eski gameId anahtarını siler ve `_migrated: 1` yazar.
 */
export function migrateProgramProgressOnce(profileId: string, program: HomeProgram): ProgramProgress {
  const cur = loadProgramProgress(profileId, program.id);
  if (cur._migrated === 1) return cur;

  const next: ProgramProgress = { ...cur };
  const itemIds = new Set(program.items.map((it, idx) => it.itemId ?? `task-${idx + 1}`));
  const claimedLegacyGames = new Set<string>();
  let changed = false;

  for (let i = 0; i < program.items.length; i++) {
    const it = program.items[i];
    const tid = it.itemId ?? `task-${i + 1}`;
    const legacyKey = it.gameId;
    if (
      legacyKey !== tid &&
      !itemIds.has(legacyKey) &&
      !claimedLegacyGames.has(legacyKey) &&
      typeof next[legacyKey] === 'number' &&
      next[legacyKey] > 0
    ) {
      const existingTaskCount = typeof next[tid] === 'number' ? next[tid] : 0;
      const legacyCount = next[legacyKey];
      // v2.0.2 tohumlamışsa (existing > legacy, ör. {ses:3, task-1:4}) mükerrer toplama yapma;
      // v2.0.1 artığıysa (existing <= legacy, ör. {ses:3, task-1:1} veya {ses:3, task-1:3}) topla.
      next[tid] = existingTaskCount > legacyCount ? existingTaskCount : existingTaskCount + legacyCount;
      delete next[legacyKey];
      claimedLegacyGames.add(legacyKey);
      changed = true;
    }
  }

  next._migrated = 1;
  if (changed || cur._migrated !== 1) {
    try {
      localStorage.setItem(key(profileId, program.id), JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function bumpProgramProgress(
  profileId: string,
  programId: string,
  taskKey: string,
  program?: HomeProgram
): ProgramProgress {
  const cur = program ? migrateProgramProgressOnce(profileId, program) : loadProgramProgress(profileId, programId);
  const baseVal = typeof cur[taskKey] === 'number' && Number.isFinite(cur[taskKey]) ? cur[taskKey] : 0;
  const next: ProgramProgress = { ...cur, [taskKey]: baseVal + 1, _migrated: 1 };
  try {
    localStorage.setItem(key(profileId, programId), JSON.stringify(next));
  } catch {
    // depolama dolu olabilir; sessizce yoksay
  }
  return next;
}

export function clearProgramProgress(profileId: string, programId: string): void {
  try {
    localStorage.removeItem(key(profileId, programId));
  } catch {
    // ignore
  }
}

export function exportAllProgramProgress(profiles: Profile[]): Record<string, ProgramProgress> {
  const out: Record<string, ProgramProgress> = {};
  for (const p of profiles) {
    if (!p.activeProgram) continue;
    const prog = loadProgramProgress(p.id, p.activeProgram.id);
    if (Object.keys(prog).length > 0) {
      out[`${p.id}::${p.activeProgram.id}`] = prog;
    }
  }
  return out;
}

export function importAllProgramProgress(map: Record<string, ProgramProgress> | undefined): void {
  if (!map || typeof map !== 'object') return;
  for (const [compound, val] of Object.entries(map)) {
    const sep = compound.indexOf('::');
    if (sep <= 0 || !val || typeof val !== 'object') continue;
    const profileId = compound.slice(0, sep);
    const programId = compound.slice(sep + 2);
    if (!profileId || !programId) continue;
    const clean = sanitizeProgress(val);
    if (Object.keys(clean).length === 0) continue;
    try {
      localStorage.setItem(key(profileId, programId), JSON.stringify(clean));
    } catch {
      // ignore
    }
  }
}
