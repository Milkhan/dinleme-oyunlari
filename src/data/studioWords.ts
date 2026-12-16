import {
  BABY_ANIMALS,
  BABY_EVERYDAY,
  CONFUSABLE_PAIRS,
  EASY_WORDS,
  GL_GROUPS,
  GS_GROUPS,
  RG_GROUPS,
  SIM_PAIRS,
} from '@/data/phonology';
import { CATEGORIES, COLOR_META, DY_COLOR_TYPES, DY_OBJECTS, SCENES } from '@/data/activities';

export interface StudioWordGroup {
  id: string;
  title: string;
  words: string[];
}

export function normalizeSpeechKey(text: string): string {
  return text
    .toLocaleLowerCase('tr')
    .replace(/[.,!?;:"'()–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Şartname 8.7: Kayıt stüdyosu sözcük listesini veri kümelerinden otomatik türetir.
 * Aynı sözcük yalnızca ilk geçtiği grupta yer alır.
 */
export function buildStudioWordGroups(): StudioWordGroup[] {
  const seen = new Set<string>();
  const addUnique = (rawList: string[]): string[] => {
    const out: string[] = [];
    for (const raw of rawList) {
      const k = normalizeSpeechKey(raw);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(k);
    }
    return out;
  };

  const groups: StudioWordGroup[] = [
    {
      id: 'yonerge',
      title: 'Yönerge sözcükleri',
      words: addUnique([
        'önce', 'sonra', 'en', 'son', 'bir', 'bul', 'göster', 'seç', 'dokun', 'koy', 'kutuya', 'sepete',
      ]),
    },
    {
      id: 'renkler',
      title: 'Renkler',
      words: addUnique(Object.keys(COLOR_META)),
    },
    {
      id: 'nesneler',
      title: 'Nesne adları',
      words: addUnique([
        ...DY_OBJECTS.map((o) => o.name),
        ...DY_COLOR_TYPES.map((c) => c.type),
      ]),
    },
    {
      id: 'nesne-belirtme',
      title: 'Nesne ekleri (-ı / -i)',
      words: addUnique([
        ...DY_OBJECTS.map((o) => o.acc),
        ...DY_COLOR_TYPES.map((c) => c.acc),
      ]),
    },
    {
      id: 'nesne-yonelme',
      title: 'Nesne ekleri (-a / -e)',
      words: addUnique([
        ...DY_OBJECTS.map((o) => o.dat),
        ...DY_COLOR_TYPES.map((c) => c.dat),
      ]),
    },
    {
      id: 'kategoriler',
      title: 'Kategoriler',
      words: addUnique([
        ...Object.keys(CATEGORIES),
        ...Object.values(CATEGORIES).map((c) => c.plural),
        ...Object.values(CATEGORIES).flatMap((c) => c.items.map((i) => i.name)),
      ]),
    },
    {
      id: 'hayvan-gunluk',
      title: 'Hayvan ve günlük nesne adları',
      words: addUnique([
        ...BABY_ANIMALS.map((a) => a.name),
        ...BABY_ANIMALS.map((a) => a.onomatopoeia),
        ...BABY_EVERYDAY.map((e) => e.name),
        ...BABY_EVERYDAY.map((e) => e.onomatopoeia),
      ]),
    },
    {
      id: 'kelime-oyunlari',
      title: 'Kelime oyunları',
      words: addUnique([
        ...EASY_WORDS.map((w) => w.word),
        ...SIM_PAIRS.flatMap(([a, b]) => [a.word, b.word]),
        ...GS_GROUPS.flatMap((g) => g.map((w) => w.word)),
        ...RG_GROUPS.flatMap((g) => g.map((w) => w.word)),
        ...GL_GROUPS.flatMap((g) => g.map((w) => w.word)),
      ]),
    },
    {
      id: 'kategori-calisma',
      title: 'Kategori çalışması',
      words: addUnique(['hangisi', 'değil', 'hangi', 'grupta']),
    },
    {
      id: 'sahne-yonergeleri',
      title: 'Sahne yönergeleri',
      words: addUnique(
        SCENES.flatMap((s) => [
          ...s.tapActions.map((a) => a.text),
          ...s.moveActions.map((a) => a.text),
        ])
      ),
    },
    {
      id: 'ses-ciftleri',
      title: 'Ses çiftleri',
      words: addUnique(CONFUSABLE_PAIRS.flatMap((g) => g.pairs.flatMap(([a, b]) => [a.word, b.word]))),
    },
  ];

  return groups.filter((g) => g.words.length > 0);
}
