import { describe, expect, it, vi } from 'vitest';
import { generateSingleChoiceRound } from '@/engine/singleChoice';
import { generateMemoryRound } from '@/engine/memory';
import { composeInstruction, generateDinleRound } from '@/engine/dinleVeYap';
import { syllabifyTurkish } from '@/engine/syllabify';
import { TimerRegistry } from '@/engine/timers';
import { createSeededRng } from '@/engine/random';
import {
  applyHomeProgramToProfile,
  createProfile,
  exportProfilesJson,
  importProfilesJson,
  recordRoundOutcome,
} from '@/engine/storage';
import { decodeHomeProgram, encodeHomeProgram } from '@/engine/homeProgram';
import { buildStudioWordGroups } from '@/data/studioWords';
import { RG_GROUPS } from '@/data/phonology';

describe('Davranış & Klinik Doğrulama Testleri', () => {
  it('Doğru seçeneğin konumu 1000 turda dengeli dağılır (görsel ipucu sızıntısı yok)', () => {
    const rng = createSeededRng(42);
    const posCounts = [0, 0, 0, 0];
    for (let i = 0; i < 1000; i++) {
      const r = generateSingleChoiceRound({ gameId: 'hangisi', level: 7, rng });
      const idx = r.options.findIndex((o) => o.value === r.answer);
      expect(idx).toBeGreaterThanOrEqual(0);
      posCounts[idx]++;
    }
    // Her konum yaklaşık %25 (%18 - %32 bandı içinde)
    for (const c of posCounts) {
      expect(c).toBeGreaterThan(180);
      expect(c).toBeLessThan(320);
    }
  });

  it('Bir turda aynı öğe iki kez gelmez (tüm tek-seçimli oyunlar)', () => {
    const rng = createSeededRng(101);
    const games = ['hangisi', 'gurultu', 'ses', 'ktg', 'kimin', 'nesesi'] as const;
    for (const gameId of games) {
      for (let lvl = 1; lvl <= 3; lvl++) {
        for (let t = 0; t < 20; t++) {
          const r = generateSingleChoiceRound({ gameId, level: lvl, rng });
          const values = r.options.map((o) => o.value);
          expect(new Set(values).size).toBe(values.length);
          expect(values).toContain(r.answer);
        }
      }
    }
  });

  it('Hangisini duydun Seviye 7 her zaman 4 elemanlı kafiye grubundan (RG) gelir', () => {
    const rng = createSeededRng(7);
    const fourLetterRgSets = RG_GROUPS.filter((g) => g.length >= 4).map(
      (g) => new Set(g.map((w) => w.word))
    );
    for (let i = 0; i < 50; i++) {
      const r = generateSingleChoiceRound({ gameId: 'hangisi', level: 7, rng });
      expect(r.options.length).toBe(4);
      const optWords = r.options.map((o) => o.value);
      const matchesOneGroup = fourLetterRgSets.some((set) => optWords.every((w) => set.has(w)));
      expect(matchesOneGroup).toBe(true);
    }
  });

  it('İşitsel bellek: dizi uzunluğu = seviye, tepsi = dizi + 2 benzersiz öğe', () => {
    const rng = createSeededRng(99);
    for (const mode of ['hayvan', 'gunluk', 'kelime'] as const) {
      for (let lvl = 1; lvl <= 4; lvl++) {
        const r = generateMemoryRound(lvl, mode, rng);
        expect(r.sequence.length).toBe(lvl);
        expect(r.tray.length).toBe(lvl + 2);
        const ids = r.tray.map((x) => x.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const seqItem of r.sequence) {
          expect(ids).toContain(seqItem.id);
        }
      }
    }
  });

  it('Dinle ve yap: Koy yalnızca kırmızı/mavi kutu, Kategori hedef başına tam 1 resim, Sahne tekrarsız nesne', () => {
    const rng = createSeededRng(2026);

    // Koy seviye 5 -> 4'e sabitlenir
    const koy = generateDinleRound(5, 'koy', rng);
    expect(koy.level).toBe(4);
    expect(koy.containers?.map((c) => c.id)).toEqual(['kirmizi-kutu', 'mavi-kutu']);
    expect(koy.steps.length).toBe(3);

    // Kategori: her hedef kategoriden tepside tam 1 resim
    for (let lvl = 1; lvl <= 4; lvl++) {
      const kat = generateDinleRound(lvl, 'kat', rng);
      for (const st of kat.steps) {
        const matching = kat.tray.filter((t) => t.category === st.targetCategory);
        expect(matching.length).toBe(1);
      }
    }

    // Sahne: aynı nesne bir yönergede iki kez geçmez
    for (let i = 0; i < 30; i++) {
      const sah = generateDinleRound(5, 'sah', rng);
      const used = new Set<string>();
      for (const act of sah.sceneActions ?? []) {
        expect(used.has(act.sourceId)).toBe(false);
        used.add(act.sourceId);
        if (act.targetId) {
          expect(used.has(act.targetId)).toBe(false);
          used.add(act.targetId);
        }
      }
    }
  });

  it('Yönerge cümlesi Türkçe kurallarına göre kurulur', () => {
    expect(composeInstruction(['arabayı bul'])).toBe('Arabayı bul.');
    expect(composeInstruction(['arabayı bul', 'topa dokun'])).toBe('Önce arabayı bul, sonra topa dokun.');
    expect(composeInstruction(['elmayı bul', 'kediyi seç', 'kuşa dokun'])).toBe(
      'Önce elmayı bul, sonra kediyi seç, en son kuşa dokun.'
    );
  });

  it('Türkçe heceleme şartname 4.3 örneklerini birebir verir', () => {
    expect(syllabifyTurkish('kapı')).toBe('ka pı');
    expect(syllabifyTurkish('balık')).toBe('ba lık');
    expect(syllabifyTurkish('tavşan')).toBe('tav şan');
    expect(syllabifyTurkish('bisiklet')).toBe('bi sik let');
    expect(syllabifyTurkish('kırmızı kalp')).toBe('kırmızı kalp');
  });

  it('TimerRegistry ekran kapanınca bekleyen tüm zamanlayıcıları iptal eder', () => {
    vi.useFakeTimers();
    const reg = new TimerRegistry();
    const spy = vi.fn();
    reg.schedule(spy, 500);
    reg.schedule(spy, 1200);
    expect(reg.activeCount).toBe(2);
    reg.clearAll();
    expect(reg.activeCount).toBe(0);
    vi.advanceTimersByTime(2000);
    expect(spy).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('İlk deneme doğrusu ve tekrarlar ayrı kaydedilir; 4 doğruda otomatik seviye atlar', () => {
    let p = createProfile({ name: 'A.K.', avatar: '🧒', ageGroup: '3-6' });
    for (let i = 0; i < 3; i++) {
      const res = recordRoundOutcome(p, 'hangisi', { hadMistakeThisRound: false, repeatCount: 0 });
      p = res.updated;
      expect(res.leveledUp).toBe(false);
    }
    // 4. turda hata yapıp sonra doğru bulsa bile yıldız tamamlanır ama firstTryFail artar
    const res4 = recordRoundOutcome(p, 'hangisi', { hadMistakeThisRound: true, repeatCount: 2 });
    p = res4.updated;
    expect(res4.leveledUp).toBe(true);
    expect(p.levels.hangisi).toBe(2);
    expect(p.stats.hangisi.firstTryOk).toBe(3);
    expect(p.stats.hangisi.firstTryFail).toBe(1);
    expect(p.stats.hangisi.totalRepeats).toBe(2);
  });

  it('JSON yedekleme dışa ve içe aktarılınca veri birebir korunur', () => {
    const p1 = createProfile({ name: 'Z.Y.', avatar: '👧🏼', ageGroup: '0-3', deviceType: 'cochlear-implant' });
    const p2 = createProfile({ name: 'M.T.', avatar: '👦🏽', ageGroup: '3-6', deviceType: 'hearing-aid' });
    const json = exportProfilesJson([p1, p2]);
    const restored = importProfilesJson(json);
    expect(restored.length).toBe(2);
    expect(restored[0].name).toBe('Z.Y.');
    expect(restored[0].deviceType).toBe('cochlear-implant');
    expect(restored[1].ageGroup).toBe('3-6');
  });

  it('Sunucusuz Terapist Ev Programı Türkçe karakterlerle kayıpsız kodlanır ve profile uygulanır', () => {
    const prog = {
      id: 'hp_test',
      title: '1. Hafta: Ötümlülük ve Yönerge',
      therapistName: 'Ody. Ayşe Yılmaz',
      createdAt: '2026-12-16T12:00:00Z',
      ageGroup: '3-6' as const,
      weeklyMinutesGoal: 45,
      items: [
        { gameId: 'ses' as const, level: 2, targetRounds: 6, note: 'p-b ve t-d çalışalım' },
        { gameId: 'dinle' as const, level: 3, targetRounds: 4 },
      ],
    };
    const code = encodeHomeProgram(prog);
    const decoded = decodeHomeProgram(code);
    expect(decoded.title).toBe(prog.title);
    expect(decoded.therapistName).toBe(prog.therapistName);
    expect(decoded.items).toEqual(prog.items);

    const p = createProfile({ name: 'E.B.', avatar: '🧒', ageGroup: '0-3' });
    const applied = applyHomeProgramToProfile(p, decoded);
    expect(applied.ageGroup).toBe('3-6');
    expect(applied.levels.ses).toBe(2);
    expect(applied.levels.dinle).toBe(3);
    expect(applied.activeProgram?.id).toBe('hp_test');
  });

  it('Kayıt Stüdyosu sözcük listesinde hiçbir sözcük iki kez geçmez', () => {
    const groups = buildStudioWordGroups();
    const all = groups.flatMap((g) => g.words);
    expect(all.length).toBeGreaterThan(100);
    expect(new Set(all).size).toBe(all.length);
  });
});
