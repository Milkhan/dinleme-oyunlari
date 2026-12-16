import { GAME_CATALOG } from '@/data/activities';
import type { GameId, HomeProgram } from '@/types/game';

/**
 * Sunucusuz Terapist Ev Programı kodlama/çözme.
 * URL hash (#program=...) üzerinden $0 maliyetle paylaşılır; sunucu gerektirmez.
 */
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
  if (!parsed || !parsed.title || !Array.isArray(parsed.items) || parsed.items.length === 0) {
    throw new Error('Ev programı kodu geçersiz.');
  }
  const validItems = parsed.items.filter(
    (it) => it && typeof it.gameId === 'string' && GAME_CATALOG[it.gameId as GameId]
  );
  if (validItems.length === 0) {
    throw new Error('Ev programında geçerli etkinlik bulunamadı.');
  }
  return {
    id: parsed.id || `hp_${Date.now()}`,
    title: parsed.title.slice(0, 60),
    therapistName: parsed.therapistName?.slice(0, 40),
    createdAt: parsed.createdAt || new Date().toISOString(),
    ageGroup: parsed.ageGroup === '0-3' ? '0-3' : '3-6',
    weeklyMinutesGoal: Math.max(5, Math.min(300, Number(parsed.weeklyMinutesGoal) || 30)),
    items: validItems.map((it) => ({
      gameId: it.gameId as GameId,
      level: Math.max(1, Math.min(GAME_CATALOG[it.gameId as GameId].maxLevel, Number(it.level) || 1)),
      targetRounds: Math.max(1, Math.min(20, Number(it.targetRounds) || 4)),
      note: it.note?.slice(0, 80),
    })),
  };
}

export function buildHomeProgramShareUrl(baseUrl: string, program: HomeProgram): string {
  const cleanBase = baseUrl.split('#')[0];
  return `${cleanBase}#program=${encodeHomeProgram(program)}`;
}
