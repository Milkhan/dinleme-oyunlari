import { shuffle, type Rng } from '@/engine/random';

/**
 * Dengeli torba (Shuffle Bag):
 * - Her öğe torba bitmeden tekrar gelmez (homojen dağılım).
 * - Torba yenilenirken bir önceki turun son öğesi ilk sıraya denk gelirse kaydırılır.
 * - Saf sınıftır; React StrictMode çift çalışmasından etkilenmemesi için
 *   tur ekranda gösterildiğinde tüketilecek şekilde kontrol edilebilir.
 */
export class ShuffleBag<T> {
  private queue: T[] = [];
  private lastKey: string | null = null;
  private readonly items: readonly T[];
  private readonly keyOf: (item: T) => string;

  constructor(items: readonly T[], keyOf: (item: T) => string) {
    this.items = [...items];
    this.keyOf = keyOf;
  }

  private refill(rng: Rng): void {
    const next = shuffle(this.items, rng);
    if (next.length > 1 && this.lastKey !== null && this.keyOf(next[0]) === this.lastKey) {
      const swapIdx = next.findIndex((x) => this.keyOf(x) !== this.lastKey);
      if (swapIdx > 0) {
        [next[0], next[swapIdx]] = [next[swapIdx], next[0]];
      }
    }
    this.queue = next;
  }

  next(rng: Rng = Math.random): T {
    if (this.items.length === 0) {
      throw new Error('ShuffleBag: boş havuz');
    }
    if (this.queue.length === 0) {
      this.refill(rng);
    }
    const item = this.queue.shift()!;
    this.lastKey = this.keyOf(item);
    return item;
  }

  reset(): void {
    this.queue = [];
    this.lastKey = null;
  }
}

/** Oturum boyu anahtar bazlı torba deposu */
const bagRegistry = new Map<string, ShuffleBag<unknown>>();

export function drawFromBag<T>(
  bagKey: string,
  items: readonly T[],
  keyOf: (item: T) => string,
  rng: Rng = Math.random
): T {
  const sig = `${bagKey}::${items.map(keyOf).join('|')}`;
  let bag = bagRegistry.get(sig) as ShuffleBag<T> | undefined;
  if (!bag) {
    bag = new ShuffleBag<T>(items, keyOf);
    bagRegistry.set(sig, bag as ShuffleBag<unknown>);
  }
  return bag.next(rng);
}

export function clearAllBags(): void {
  bagRegistry.clear();
}
