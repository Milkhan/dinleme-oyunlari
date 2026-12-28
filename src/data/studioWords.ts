import {
  BABY_ANIMALS,
  BABY_EVERYDAY,
  CONFUSABLE_INITIAL_WORDS,
  CONFUSABLE_PAIRS,
  EASY_WORDS,
  GL_GROUPS,
  GS_GROUPS,
  RG_GROUPS,
  SIM_PAIRS,
} from '@/data/phonology';
import { CATEGORIES, DY_CONTAINERS, DY_OBJECTS, SCENES } from '@/data/activities';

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
 * Tek doğruluk kaynağı (Single Source of Truth):
 * Hem Kayıt Stüdyosu listesi hem statik Türkçe ses paketi (public/audio/tr-v2)
 * bu fonksiyondan türetilir.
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

  const bahceScene = SCENES.find((s) => s.id === 'bahce');
  const koyClauses = DY_OBJECTS.flatMap((o) =>
    DY_CONTAINERS.map((c) => `${o.acc} ${c.dat} koy`)
  );
  const ktgQuestions = Object.keys(CATEGORIES).flatMap((cat) => [
    `hangisi bir ${cat}`,
    `hangisi ${cat} değil`,
  ]);

  const groups: StudioWordGroup[] = [
    {
      id: 'yonerge-baglac',
      title: 'Yönerge bağlaçları',
      words: addUnique(['önce', 'sonra', 'en son']),
    },
    {
      id: 'koy-yonergeleri',
      title: 'Kutuya koy yönergeleri',
      words: addUnique(koyClauses),
    },
    {
      id: 'bahce-yonergeleri',
      title: 'Bahçe yönergeleri',
      words: addUnique(
        bahceScene
          ? [...bahceScene.tapActions.map((a) => a.text), ...bahceScene.moveActions.map((a) => a.text)]
          : []
      ),
    },
    {
      id: 'kategoriler',
      title: 'Kategoriler',
      words: addUnique([
        ...Object.keys(CATEGORIES),
        ...Object.values(CATEGORIES).map((c) => c.plural),
        ...Object.values(CATEGORIES).flatMap((c) => c.items.map((i) => i.name)),
        ...ktgQuestions,
      ]),
    },
    {
      id: 'hayvan-gunluk',
      title: 'Hayvan ve günlük nesne adları',
      words: addUnique([
        ...BABY_ANIMALS.map((a) => a.name),
        ...BABY_EVERYDAY.map((e) => e.name),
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
      id: 'ses-ciftleri',
      title: 'Ses çiftleri',
      words: addUnique(
        CONFUSABLE_PAIRS.flatMap((g) => g.pairs.flatMap(([a, b]) => [a.word, b.word]))
      ),
    },
    {
      id: 'ilk-ses-kelimeleri',
      title: 'İlk ses bulma kelimeleri (Seviye 4)',
      words: addUnique(
        Object.values(CONFUSABLE_INITIAL_WORDS).flatMap((g) => g.words.map((w) => w.word))
      ),
    },
  ];

  return groups.filter((g) => g.words.length > 0);
}

/** Tüm statik Türkçe ses paketi için tam metin listesi */
export function buildAllStaticSpeechKeys(): string[] {
  return buildStudioWordGroups().flatMap((g) => g.words);
}
