import { GAME_CATALOG } from '@/data/activities';
import { CONFUSABLE_PAIRS } from '@/data/phonology';
import { DINLE_MAX_LEVEL } from '@/engine/dinleVeYap';
import type { DinleMode, GameId, HomeProgram } from '@/types/game';

const VALID_PAIR_KEYS = new Set<string>([...CONFUSABLE_PAIRS.map((g) => g.key), 'mix']);

function isOwnGameId(val: unknown): val is GameId {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(GAME_CATALOG, val);
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeHomeProgram(program: HomeProgram): string {
  return toBase64Url(JSON.stringify(program));
}

export function decodeHomeProgram(code: string): HomeProgram {
  const clean = code.trim().replace(/^#?program=/, '');
  const parsed = JSON.parse(fromBase64Url(clean)) as Partial<HomeProgram>;
  if (!parsed || typeof parsed.title !== 'string' || !parsed.title.trim() || !Array.isArray(parsed.items) || parsed.items.length === 0) {
    throw new Error('Ev programı kodu geçersiz.');
  }
  const validItems = parsed.items.filter(
    (it) => it && typeof it === 'object' && isOwnGameId(it.gameId)
  );
  if (validItems.length === 0) {
    throw new Error('Ev programında geçerli etkinlik bulunamadı.');
  }
  const items = validItems.map((it, idx) => {
    const gid = it.gameId as GameId;
    let mode = typeof it.mode === 'string' ? it.mode : undefined;
    let maxL = GAME_CATALOG[gid].maxLevel;
    if (gid === 'dinle') {
      const m: DinleMode = it.mode === 'bahce' || it.mode === 'sah' ? 'bahce' : 'koy';
      mode = m;
      maxL = DINLE_MAX_LEVEL[m];
    }
    if (gid === 'ses' && it.pairKey !== undefined) {
      if (typeof it.pairKey !== 'string' || !VALID_PAIR_KEYS.has(it.pairKey)) {
        throw new Error('Ev programında geçersiz ses çifti bulundu.');
      }
    }
    const pairKey = gid === 'ses' && typeof it.pairKey === 'string' ? it.pairKey : undefined;
    return {
      rawItemId: typeof it.itemId === 'string' && it.itemId.trim() ? it.itemId.trim().slice(0, 40) : `task-${idx + 1}`,
      gameId: gid,
      mode,
      pairKey,
      level: Math.max(1, Math.min(maxL, typeof it.level === 'number' && Number.isFinite(it.level) ? Math.floor(it.level) : 1)),
      targetRounds: Math.max(1, Math.min(20, typeof it.targetRounds === 'number' && Number.isFinite(it.targetRounds) ? Math.floor(it.targetRounds) : 4)),
      note: typeof it.note === 'string' && it.note.trim() ? it.note.trim().slice(0, 80) : undefined,
    };
  });

  const seenIds = new Set<string>();
  let seq = 1;
  const dedupedItems = items.map(({ rawItemId, ...rest }) => {
    let itemId = rawItemId;
    while (seenIds.has(itemId)) {
      itemId = `task-${seq++}`;
    }
    seenIds.add(itemId);
    return { itemId, ...rest };
  });

  return {
    id: typeof parsed.id === 'string' && parsed.id.trim() ? parsed.id.trim().slice(0, 60) : `hp_${Date.now()}`,
    title: parsed.title.trim().slice(0, 60),
    therapistName: typeof parsed.therapistName === 'string' && parsed.therapistName.trim() ? parsed.therapistName.trim().slice(0, 40) : undefined,
    createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
    ageGroup: parsed.ageGroup === '0-3' ? '0-3' : '3-6',
    weeklyMinutesGoal: Math.max(5, Math.min(300, typeof parsed.weeklyMinutesGoal === 'number' && Number.isFinite(parsed.weeklyMinutesGoal) ? Math.floor(parsed.weeklyMinutesGoal) : 30)),
    items: dedupedItems,
  };
}

export function buildHomeProgramShareUrl(baseUrl: string, program: HomeProgram): string {
  const cleanBase = baseUrl.split('#')[0];
  return `${cleanBase}#program=${encodeHomeProgram(program)}`;
}
