import type { GameId } from '@/types/game';

/**
 * Aktif Terapist Ev Programı için tur ilerlemesi.
 * Profil şemasını değiştirmemek için ayrı bir localStorage anahtarında tutulur:
 * dbo_program_progress_<profilId>_<programId> -> { [gameId]: tamamlanan tur }
 */
function key(profileId: string, programId: string): string {
  return `dbo_program_progress_${profileId}_${programId}`;
}

export type ProgramProgress = Partial<Record<GameId, number>>;

export function loadProgramProgress(profileId: string, programId: string): ProgramProgress {
  try {
    const raw = localStorage.getItem(key(profileId, programId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ProgramProgress;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function bumpProgramProgress(profileId: string, programId: string, gameId: GameId): ProgramProgress {
  const cur = loadProgramProgress(profileId, programId);
  const next: ProgramProgress = { ...cur, [gameId]: (cur[gameId] ?? 0) + 1 };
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
