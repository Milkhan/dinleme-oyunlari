import {
  BABY_ANIMALS,
  BABY_EVERYDAY,
  CONFUSABLE_PAIRS,
  EASY_WORDS,
  GL_GROUPS,
  GS_GROUPS,
  NOISE_LEVELS,
  RG_GROUPS,
  SIM_PAIRS,
} from '@/data/phonology';
import { CATEGORIES } from '@/data/activities';
import type {
  CategoryKey,
  GameId,
  GameOption,
  KategoriGameMode,
  SingleChoiceRound,
  WordItem,
} from '@/types/game';
import { pickN, pickOne, shuffle, type Rng } from '@/engine/random';

export interface SingleChoiceParams {
  gameId: Exclude<GameId, 'kesfet' | 'bellek' | 'dinle' | 'ktgt'>;
  level: number;
  confusablePair?: string;
  kategoriMode?: KategoriGameMode;
  kategoriFilter?: CategoryKey | 'hepsi';
  rng?: Rng;
}

function wordOpt(w: WordItem): GameOption {
  return { value: w.word, label: w.word, emoji: w.emoji, iconKey: w.iconKey };
}

export function generateSingleChoiceRound(params: SingleChoiceParams): SingleChoiceRound {
  const rng = params.rng ?? Math.random;
  const l = Math.max(1, params.level);

  switch (params.gameId) {
    case 'kalin': {
      const pairs: Array<[number, number]> = [
        [200, 900],
        [280, 720],
        [360, 560],
      ];
      const [lowFreq, highFreq] = pairs[Math.min(l, 3) - 1];
      const isLow = rng() < 0.5;
      return {
        gameId: 'kalin',
        level: Math.min(l, 3),
        erberStage: 'discrimination',
        optionCount: 2,
        condition: 'audio-only',
        prompt: 'Ses nasıldı?',
        stimulus: {
          kind: 'tone',
          freq: isLow ? lowFreq : highFreq,
          duration: 1.2,
          wave: 'triangle',
        },
        answer: isLow ? 'kalin' : 'ince',
        options: [
          { value: 'kalin', label: 'Kalın', emoji: '🐻', iconKey: 'bear' },
          { value: 'ince', label: 'İnce', emoji: '🐦', iconKey: 'bird' },
        ],
        tip: 'Ayı kalın ses çıkarır, kuş ince ses çıkarır.',
      };
    }

    case 'kackere': {
      const cfg = [
        { max: 2, gap: 0.8 },
        { max: 3, gap: 0.65 },
        { max: 4, gap: 0.5 },
      ][Math.min(l, 3) - 1];
      const count = Math.floor(rng() * cfg.max) + 1;
      const options: GameOption[] = Array.from({ length: cfg.max }, (_, idx) => ({
        value: String(idx + 1),
        label: String(idx + 1),
      }));
      return {
        gameId: 'kackere',
        level: Math.min(l, 3),
        erberStage: 'detection',
        optionCount: cfg.max,
        condition: 'audio-only',
        prompt: 'Kaç kere duydun?',
        stimulus: {
          kind: 'tone',
          freq: 660,
          duration: 0.28,
          wave: 'sine',
          repeatCount: count,
          gapSec: cfg.gap,
        },
        answer: String(count),
        options,
        tip: 'Her vuruşu parmakla sayarak birlikte takip edebilirsiniz.',
      };
    }

    case 'yon': {
      const clamped = Math.min(l, 3);
      const specs: Array<{ val: string; label: string; emoji: string; pan: number }> =
        clamped === 1
          ? [
              { val: 'sol', label: 'Sol', emoji: '⬅️', pan: -1.0 },
              { val: 'sag', label: 'Sağ', emoji: '➡️', pan: 1.0 },
            ]
          : clamped === 2
            ? [
                { val: 'sol', label: 'Sol', emoji: '⬅️', pan: -0.8 },
                { val: 'sag', label: 'Sağ', emoji: '➡️', pan: 0.8 },
              ]
            : [
                { val: 'sol', label: 'Sol', emoji: '⬅️', pan: -0.9 },
                { val: 'orta', label: 'Orta', emoji: '⏺️', pan: 0 },
                { val: 'sag', label: 'Sağ', emoji: '➡️', pan: 0.9 },
              ];
      const chosen = pickOne(specs, rng);
      return {
        gameId: 'yon',
        level: clamped,
        erberStage: 'discrimination',
        optionCount: specs.length,
        condition: 'audio-only',
        prompt: 'Ses nereden geldi?',
        stimulus: {
          kind: 'tone',
          freq: 520,
          duration: 0.25,
          wave: 'square',
          pan: chosen.pan,
          repeatCount: 2,
          gapSec: 0.45,
        },
        answer: chosen.val,
        options: specs.map((s) => ({ value: s.val, label: s.label, emoji: s.emoji })),
        tip: 'İki hoparlör veya kulaklık gerektirir; kulak arkası cihazlarda ötme olmamasına dikkat edin.',
      };
    }

    case 'hangisi': {
      const clamped = Math.min(l, 7);
      let pool: WordItem[] = [];
      if (clamped === 1) {
        pool = pickN(EASY_WORDS, 2, rng);
      } else if (clamped === 2) {
        pool = shuffle(pickOne(SIM_PAIRS, rng), rng);
      } else if (clamped === 3) {
        const g = pickOne([...GS_GROUPS, ...RG_GROUPS], rng);
        pool = pickN(g, 2, rng);
      } else if (clamped === 4) {
        pool = pickN(EASY_WORDS, 3, rng);
      } else if (clamped === 5) {
        const g = pickOne([...GS_GROUPS, ...RG_GROUPS].filter((x) => x.length >= 3), rng);
        pool = pickN(g, 3, rng);
      } else if (clamped === 6) {
        const g = pickOne([...GS_GROUPS, ...GL_GROUPS].filter((x) => x.length >= 4), rng);
        pool = pickN(g, 4, rng);
      } else {
        const g = pickOne(RG_GROUPS.filter((x) => x.length >= 4), rng);
        pool = shuffle(g.slice(0, 4), rng);
      }
      const target = pickOne(pool, rng);
      return {
        gameId: 'hangisi',
        level: clamped,
        erberStage: 'identification',
        optionCount: pool.length,
        condition: 'audio-only',
        prompt: 'Hangisini duydun?',
        stimulus: { kind: 'word', text: target.word },
        answer: target.word,
        options: pool.map(wordOpt),
        tip:
          clamped === 7
            ? 'Seviye 7: Aynı sesle biten kafiyeli dörtlü çeldiriciler.'
            : 'Sözcüğü dinleyin, çocuğun duyduğu resme dokunmasını bekleyin.',
      };
    }

    case 'gurultu': {
      const cfg = NOISE_LEVELS[Math.min(l, 3) - 1];
      const pair = shuffle(pickOne(cfg.pairs, rng), rng);
      const target = pickOne(pair, rng);
      return {
        gameId: 'gurultu',
        level: cfg.level,
        erberStage: 'identification',
        optionCount: 2,
        condition: 'audio-only',
        prompt: 'Gürültüde ne duydun?',
        stimulus: {
          kind: 'noise-word',
          text: target.word,
          noiseGain: cfg.noiseGain,
          snrLabel: cfg.snrLabel,
        },
        answer: target.word,
        options: pair.map(wordOpt),
        tip: `${cfg.snrLabel} · Ev alıştırmasıdır, kalibre klinik SNR ölçümü değildir.`,
      };
    }

    case 'ses': {
      const clamped = Math.min(l, 3);
      const pref = params.confusablePair ?? 'k-t';
      const group =
        pref === 'mix'
          ? pickOne(CONFUSABLE_PAIRS, rng)
          : CONFUSABLE_PAIRS.find((g) => g.key === pref) ?? CONFUSABLE_PAIRS[0];
      const primaryPair = pickOne(group.pairs, rng);
      const otherPairs = group.pairs.filter((p) => p !== primaryPair);
      let chosenWords: WordItem[] = [...primaryPair];

      if (clamped === 2) {
        const fallbackPool = otherPairs.length > 0 ? otherPairs.flat() : EASY_WORDS;
        const extra = pickOne(
          fallbackPool.filter((w) => !chosenWords.some((c) => c.word === w.word)),
          rng
        );
        chosenWords.push(extra);
      } else if (clamped === 3) {
        const secondPair =
          otherPairs.length > 0
            ? pickOne(otherPairs, rng)
            : pickN(
                EASY_WORDS.filter((w) => !chosenWords.some((c) => c.word === w.word)),
                2,
                rng
              );
        for (const item of secondPair) {
          if (!chosenWords.some((c) => c.word === item.word) && chosenWords.length < 4) {
            chosenWords.push(item);
          }
        }
      }

      chosenWords = shuffle(chosenWords, rng);
      const target = pickOne(primaryPair, rng);
      return {
        gameId: 'ses',
        level: clamped,
        erberStage: 'identification',
        optionCount: chosenWords.length,
        condition: 'audio-only',
        prompt: 'Hangisini duydun?',
        stimulus: { kind: 'word', text: target.word },
        answer: target.word,
        options: chosenWords.map(wordOpt),
        tip: `Çalışılan ses çifti: ${group.label} (${group.featureNote})`,
        pairKey: group.key,
      };
    }

    case 'ktg': {
      const clamped = Math.min(l, 3);
      const mode: KategoriGameMode = params.kategoriMode ?? 'hangi';
      const filter = params.kategoriFilter ?? 'hepsi';
      const keys = Object.keys(CATEGORIES) as CategoryKey[];
      const cat: CategoryKey = filter === 'hepsi' ? pickOne(keys, rng) : filter;
      const others = keys.filter((k) => k !== cat);

      if (mode === 'hangi') {
        const n = [3, 4, 5][clamped - 1];
        const target = pickOne(CATEGORIES[cat].items, rng);
        const otherPool = others.flatMap((k) => CATEGORIES[k].items);
        const opts = shuffle([target, ...pickN(otherPool, n - 1, rng)], rng);
        const prompt = `Hangisi bir ${cat}?`;
        return {
          gameId: 'ktg',
          level: clamped,
          erberStage: 'comprehension',
          optionCount: n,
          condition: 'audio-only',
          prompt,
          stimulus: { kind: 'word', text: prompt },
          answer: target.name,
          options: opts.map((o) => ({ value: o.name, label: o.name, emoji: o.emoji, iconKey: o.iconKey })),
          tip: 'Hedef kategoriye ait olan resmi seçin.',
        };
      }

      if (mode === 'degil') {
        const n = [3, 4, 5][clamped - 1];
        const ins = pickN(CATEGORIES[cat].items, n - 1, rng);
        const outCat = pickOne(others, rng);
        const outItem = pickOne(CATEGORIES[outCat].items, rng);
        const opts = shuffle([...ins, outItem], rng);
        const prompt = `Hangisi ${cat} değil?`;
        return {
          gameId: 'ktg',
          level: clamped,
          erberStage: 'comprehension',
          optionCount: n,
          condition: 'audio-only',
          prompt,
          stimulus: { kind: 'word', text: prompt },
          answer: outItem.name,
          options: opts.map((o) => ({ value: o.name, label: o.name, emoji: o.emoji, iconKey: o.iconKey })),
          tip: 'Bu gruba uymayan farklı resmi bulun.',
        };
      }

      // 'ayir' -> Hangi grup?
      const n = [2, 3, 4][clamped - 1];
      const item = pickOne(CATEGORIES[cat].items, rng);
      const cats = shuffle([cat, ...pickN(others, n - 1, rng)], rng);
      const say = `${item.name} hangi grupta?`;
      return {
        gameId: 'ktg',
        level: clamped,
        erberStage: 'comprehension',
        optionCount: n,
        condition: 'audio-visual',
        prompt: say,
        heroItem: { emoji: item.emoji, iconKey: item.iconKey, label: item.name },
        stimulus: { kind: 'word', text: say },
        answer: cat,
        options: cats.map((k) => ({
          value: k,
          label: k,
          emoji: CATEGORIES[k].emoji,
          iconKey: CATEGORIES[k].iconKey,
        })),
        tip: 'Gösterilen nesnenin hangi kategoriye ait olduğunu seçin.',
      };
    }

    case 'kimin': {
      const clamped = Math.min(l, 3);
      const n = clamped + 1; // 2, 3, 4
      const opts = pickN(BABY_ANIMALS, n, rng);
      const target = pickOne(opts, rng);
      return {
        gameId: 'kimin',
        level: clamped,
        erberStage: 'identification',
        optionCount: n,
        condition: 'audio-only',
        prompt: 'Bu ses kimin?',
        stimulus: { kind: 'word', text: target.onomatopoeia },
        answer: target.name,
        options: opts.map((a) => ({ value: a.name, label: a.name, emoji: a.emoji, iconKey: a.iconKey })),
        tip: 'Hayvanın yansıma sesini dinleyin ve birlikte eşleştirin.',
      };
    }

    case 'nesesi': {
      const clamped = Math.min(l, 3);
      const n = clamped + 1; // 2, 3, 4
      const opts = pickN(BABY_EVERYDAY, n, rng);
      const target = pickOne(opts, rng);
      return {
        gameId: 'nesesi',
        level: clamped,
        erberStage: 'identification',
        optionCount: n,
        condition: 'audio-only',
        prompt: 'Ne sesi bu?',
        stimulus: { kind: 'word', text: target.onomatopoeia },
        answer: target.name,
        options: opts.map((e) => ({ value: e.name, label: e.name, emoji: e.emoji, iconKey: e.iconKey })),
        tip: 'Yalnızca yansıma sözcüğü okunur (sentetik sinyal yoktur).',
      };
    }
  }
}
