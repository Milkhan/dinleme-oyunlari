export type Rng = () => number;

export function pickOne<T>(arr: readonly T[], rng: Rng = Math.random): T {
  if (arr.length === 0) {
    throw new Error('pickOne: boş dizi');
  }
  return arr[Math.floor(rng() * arr.length)];
}

export function shuffle<T>(arr: readonly T[], rng: Rng = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickN<T>(arr: readonly T[], n: number, rng: Rng = Math.random): T[] {
  if (n >= arr.length) return shuffle(arr, rng);
  return shuffle(arr, rng).slice(0, n);
}

/** Testlerde tekrarlanabilir deterministik PRNG (Mulberry32) */
export function createSeededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
