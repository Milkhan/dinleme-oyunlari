const VOWELS = new Set(['a', 'e', 'ı', 'i', 'o', 'ö', 'u', 'ü', 'â', 'î', 'û']);

/**
 * Şartname 4.3: Türkçe heceleme algoritması.
 * Boşluk içeren metinler değiştirilmez.
 * Ardışık iki ünlü arasındaki ünsüz sayısı c için:
 *   c = 0 -> ünlüler arasından
 *   c = 1 -> ünsüzden önce
 *   c >= 2 -> ilk ünsüzden sonra bölünür.
 */
export function syllabifyTurkish(word: string): string {
  const trimmed = word.trim();
  if (!trimmed || /\s/.test(trimmed)) return word;

  const lower = trimmed.toLocaleLowerCase('tr');
  const chars = Array.from(trimmed);
  const lowerChars = Array.from(lower);

  const vowelIdx: number[] = [];
  for (let i = 0; i < lowerChars.length; i++) {
    if (VOWELS.has(lowerChars[i])) {
      vowelIdx.push(i);
    }
  }
  if (vowelIdx.length <= 1) return trimmed;

  const cuts: number[] = [];
  for (let k = 0; k < vowelIdx.length - 1; k++) {
    const v1 = vowelIdx[k];
    const v2 = vowelIdx[k + 1];
    const consonants = v2 - v1 - 1;
    if (consonants === 0) {
      cuts.push(v2);
    } else if (consonants === 1) {
      cuts.push(v1 + 1);
    } else {
      cuts.push(v1 + 2);
    }
  }

  const syllables: string[] = [];
  let start = 0;
  for (const cut of cuts) {
    syllables.push(chars.slice(start, cut).join(''));
    start = cut;
  }
  syllables.push(chars.slice(start).join(''));
  return syllables.join(' ');
}
