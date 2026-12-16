import { BABY_ANIMALS, BABY_EVERYDAY, EASY_WORDS } from '@/data/phonology';
import type { MemoryMode } from '@/types/game';
import { pickN, shuffle, type Rng } from '@/engine/random';

export interface MemoryItem {
  id: string;
  label: string;
  emoji: string;
  iconKey: string;
}

export interface MemoryRound {
  level: number;
  mode: MemoryMode;
  sequence: MemoryItem[];
  tray: MemoryItem[];
  prompt: string;
}

function getPool(mode: MemoryMode): MemoryItem[] {
  if (mode === 'hayvan') {
    return BABY_ANIMALS.map((a) => ({ id: a.name, label: a.name, emoji: a.emoji, iconKey: a.iconKey }));
  }
  if (mode === 'gunluk') {
    return BABY_EVERYDAY.map((e) => ({ id: e.name, label: e.name, emoji: e.emoji, iconKey: e.iconKey }));
  }
  return EASY_WORDS.map((w) => ({ id: w.word, label: w.word, emoji: w.emoji, iconKey: w.iconKey }));
}

/**
 * Şartname 6.7: İşitsel bellek (1–4 seviye).
 * Dizi uzunluğu = seviye; tepsi = dizi + 2 farklı öğe.
 * 3–6 yaş kararı gereği tüm modlarda sözcük okunur (yansıma değil).
 */
export function generateMemoryRound(
  level: number,
  mode: MemoryMode,
  rng: Rng = Math.random
): MemoryRound {
  const clamped = Math.max(1, Math.min(4, level));
  const pool = getPool(mode);
  const picked = pickN(pool, clamped + 2, rng);
  const sequence = picked.slice(0, clamped);
  const tray = shuffle(picked, rng);

  return {
    level: clamped,
    mode,
    sequence,
    tray,
    prompt: clamped === 1 ? 'Dinle, sonra dokun' : 'Sırayla dinle, aynı sırayla dokun',
  };
}
