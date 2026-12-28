import { BABY_ANIMALS, BABY_EVERYDAY, EASY_WORDS } from '@/data/phonology';
import { pickN, shuffle, type Rng } from '@/engine/random';

export interface MemoryItem {
  id: string;
  label: string;
  emoji: string;
  iconKey: string;
}

export interface MemoryRound {
  level: number;
  sequence: MemoryItem[];
  tray: MemoryItem[];
  prompt: string;
}

/**
 * v2.0: 3 ayrı mod kaldırıldı, tek karışık havuz.
 * Kanonik kimlik üzerinden tekilleştirilir (kedi, kuş, araba tekrar etmez -> 30 benzersiz öğe).
 */
export function getUnifiedMemoryPool(): MemoryItem[] {
  const seen = new Set<string>();
  const raw: MemoryItem[] = [
    ...BABY_ANIMALS.map((a) => ({ id: a.name, label: a.name, emoji: a.emoji, iconKey: a.iconKey })),
    ...BABY_EVERYDAY.map((e) => ({ id: e.name, label: e.name, emoji: e.emoji, iconKey: e.iconKey })),
    ...EASY_WORDS.map((w) => ({ id: w.word, label: w.word, emoji: w.emoji, iconKey: w.iconKey })),
  ];
  const unique: MemoryItem[] = [];
  for (const item of raw) {
    const key = item.id.toLocaleLowerCase('tr').trim();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

/**
 * İşitsel bellek (v2.0: 1–3 seviye, karışık tek havuz).
 * Dizi uzunluğu = seviye; tepsi = dizi + 2 farklı öğe.
 */
export function generateMemoryRound(level: number, rng: Rng = Math.random): MemoryRound {
  const clamped = Math.max(1, Math.min(3, level));
  const pool = getUnifiedMemoryPool();
  const picked = pickN(pool, clamped + 2, rng);
  const sequence = picked.slice(0, clamped);
  const tray = shuffle(picked, rng);

  return {
    level: clamped,
    sequence,
    tray,
    prompt: clamped === 1 ? 'Dinle, sonra dokun' : 'Sırayla dinle, aynı sırayla dokun',
  };
}
