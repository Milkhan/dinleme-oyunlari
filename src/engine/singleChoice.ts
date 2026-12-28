import {
  BABY_ANIMALS,
  BABY_EVERYDAY,
  CONFUSABLE_INITIAL_WORDS,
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
import { drawFromBag } from '@/engine/shuffleBag';

export interface SingleChoiceParams {
  gameId: Exclude<GameId, 'kesfet' | 'bellek' | 'dinle' | 'ktgt'>;
  level: number;
  confusablePair?: string;
  kategoriMode?: KategoriGameMode;
  kategoriFilter?: CategoryKey | 'hepsi';
  rng?: Rng;
  /** Profil bazlı torba izolasyonu için opsiyonel anahtar */
  bagScope?: string;
}

function wordOpt(w: WordItem): GameOption {
  return { value: w.word, label: w.word, emoji: w.emoji, iconKey: w.iconKey };
}

export function generateSingleChoiceRound(params: SingleChoiceParams): SingleChoiceRound {
  const rng = params.rng ?? Math.random;
  const l = Math.max(1, params.level);
  const scope = params.bagScope ?? 'default';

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
      // L1 ve L2 (2 şık): gerçek rastgelelik (zorunlu sağ-sol-sağ-sol döngüsü yok).
      // L3 (3 şık): çakışmayan 3'lü blok torbası ile sol/orta/sağ dengesi.
      const chosen =
        clamped === 3
          ? drawFromBag(`${scope}:yon:l3`, specs, (s) => s.val, rng)
          : pickOne(specs, rng);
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
        tip: 'İşitme cihazı kullanan çocuklarda kulaklık cihaza çok yakınsa ötme olabilir; kalıbı kontrol edip dikkatli ilerleyin.',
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
        tip: 'Etkinlik sırasında odadaki diğer gürültüleri (TV, konuşma vb.) mümkün olduğunca azaltın.',
      };
    }

    case 'ses': {
      const clamped = Math.min(l, 4);
      const pref = params.confusablePair ?? 'k-t';
      const group =
        pref === 'mix'
          ? drawFromBag(`${scope}:ses:group-mix`, CONFUSABLE_PAIRS, (g) => g.key, rng)
          : CONFUSABLE_PAIRS.find((g) => g.key === pref) ?? CONFUSABLE_PAIRS[0];

      // Seviye 4: İlk Ses / Harf Bulma (2–3 heceli kelimeler, 2 harf seçeneği)
      if (clamped === 4) {
        const l4 = CONFUSABLE_INITIAL_WORDS[group.key] ?? CONFUSABLE_INITIAL_WORDS['p-b'];
        const chosenWord = drawFromBag(
          `${scope}:ses:l4:${group.key}`,
          l4.words,
          (w) => w.word,
          rng
        );
        const letterOpts: GameOption[] = l4.letters.map((ch) => {
          const upper = ch.toLocaleUpperCase('tr');
          return {
            value: ch,
            label: `${upper} ${ch}`,
            letterBadge: upper,
          };
        });
        return {
          gameId: 'ses',
          level: 4,
          erberStage: 'identification',
          optionCount: 2,
          condition: 'audio-only',
          prompt: 'Bu kelime hangi sesle başlıyor?',
          stimulus: { kind: 'word', text: chosenWord.word },
          answer: chosenWord.initialSound,
          options: letterOpts,
          tip: 'Bu seviye 6 yaşından büyük çocuklarla da çalışılabilir.',
          pairKey: group.key,
          taskType: 'initial-sound',
          stimulusText: chosenWord.word,
        };
      }

      // Seviye 1–3: Dengeli torba (her çift ve her iki hedef homojen sırayla gelir)
      interface PairTarget {
        pairIdx: number;
        side: 0 | 1;
        key: string;
      }
      const targets: PairTarget[] = [];
      group.pairs.forEach((p, idx) => {
        targets.push({ pairIdx: idx, side: 0, key: `${idx}:${p[0].word}` });
        targets.push({ pairIdx: idx, side: 1, key: `${idx}:${p[1].word}` });
      });
      const drawn = drawFromBag(`${scope}:ses:pair:${group.key}`, targets, (t) => t.key, rng);
      const primaryPair = group.pairs[drawn.pairIdx];
      const target = primaryPair[drawn.side];
      const otherPairs = group.pairs.filter((_, i) => i !== drawn.pairIdx);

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
        tip: `Çalışılan ses çifti: ${group.label}`,
        pairKey: group.key,
        taskType: 'word',
        stimulusText: target.word,
      };
    }

    case 'ktg': {
      const clamped = Math.min(l, 3);
      const mode: KategoriGameMode = params.kategoriMode === 'degil' ? 'degil' : 'hangi';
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

      const n2 = [3, 4, 5][clamped - 1];
      const ins = pickN(CATEGORIES[cat].items, n2 - 1, rng);
      const outCat = pickOne(others, rng);
      const outItem = pickOne(CATEGORIES[outCat].items, rng);
      const opts = shuffle([...ins, outItem], rng);
      const prompt = `Hangisi ${cat} değil?`;
      return {
        gameId: 'ktg',
        level: clamped,
        erberStage: 'comprehension',
        optionCount: n2,
        condition: 'audio-only',
        prompt,
        stimulus: { kind: 'word', text: prompt },
        answer: outItem.name,
        options: opts.map((o) => ({ value: o.name, label: o.name, emoji: o.emoji, iconKey: o.iconKey })),
        tip: 'Bu gruba uymayan farklı resmi bulun.',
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
        stimulus: { kind: 'sfx', id: target.id, fallbackText: target.onomatopoeia },
        answer: target.name,
        options: opts.map((a) => ({ value: a.name, label: a.name, emoji: a.emoji, iconKey: a.iconKey })),
        tip: 'Gerçek hayvan sesini dinleyin ve birlikte eşleştirin.',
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
        stimulus: { kind: 'sfx', id: target.id, fallbackText: target.onomatopoeia },
        answer: target.name,
        options: opts.map((e) => ({ value: e.name, label: e.name, emoji: e.emoji, iconKey: e.iconKey })),
        tip: 'Gerçek günlük sesi dinleyin ve nesneyi seçin.',
      };
    }
  }
}
