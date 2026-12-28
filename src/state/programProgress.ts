/**
 * Aktif Terapist Ev Programı için tur ilerlemesi.
 * Profil şemasını değiştirmemek için ayrı bir localStorage anahtarında tutulur:
 * dbo_program_progress_<profilId>_<programId> -> { [gameId]: tamamlanan tur }
 */
function key(profileId: string, programId: string): string {
  return `dbo_program_progress_${profileId}_${programId}`;
}

export type ProgramProgress = Record<string, number>;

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

export function bumpProgramProgress(
  profileId: string,
  programId: string,
  taskKey: string,
  legacyFallbackKey?: string
): ProgramProgress {
  const cur = loadProgramProgress(profileId, programId);
  const baseVal =
    cur[taskKey] !== undefined
      ? cur[taskKey]
      : legacyFallbackKey && cur[legacyFallbackKey] !== undefined
        ? cur[legacyFallbackKey]
        : 0;
  const next: ProgramProgress = { ...cur, [taskKey]: baseVal + 1 };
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
