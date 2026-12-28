import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateSingleChoiceRound } from '@/engine/singleChoice';
import { generateMemoryRound, getUnifiedMemoryPool } from '@/engine/memory';
import { buildSpeechPlan, composeInstruction, generateDinleRound } from '@/engine/dinleVeYap';
import { syllabifyTurkish } from '@/engine/syllabify';
import { TimerRegistry } from '@/engine/timers';
import { createSeededRng } from '@/engine/random';
import { clearAllBags } from '@/engine/shuffleBag';
import {
  applyHomeProgramToProfile,
  computeGameCups,
  createProfile,
  exportProfilesJson,
  importProfilesJson,
  loadProfiles,
  migrateProfile,
  recordDinleOutcome,
  recordRoundOutcome,
} from '@/engine/storage';
import { decodeHomeProgram, encodeHomeProgram } from '@/engine/homeProgram';
import { bumpProgramProgress, loadProgramProgress } from '@/state/programProgress';
import { buildAllStaticSpeechKeys, buildStudioWordGroups } from '@/data/studioWords';
import { BABY_ANIMALS, BABY_EVERYDAY, CONFUSABLE_INITIAL_WORDS, CONFUSABLE_PAIRS, RG_GROUPS } from '@/data/phonology';

describe('v2.0 Davranış, Migrasyon & Klinik Doğrulama Testleri', () => {
  beforeEach(() => {
    clearAllBags();
  });

  it('Doğru seçeneğin konumu 1000 turda dengeli dağılır (görsel ipucu sızıntısı yok)', () => {
    const rng = createSeededRng(42);
    const posCounts = [0, 0, 0, 0];
    for (let i = 0; i < 1000; i++) {
      const r = generateSingleChoiceRound({ gameId: 'hangisi', level: 7, rng });
      const idx = r.options.findIndex((o) => o.value === r.answer);
      expect(idx).toBeGreaterThanOrEqual(0);
      posCounts[idx]++;
    }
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

  it('Ses nerede Seviye 3 her 3 turda sol, orta ve sağ yönlerini dengeli üretir', () => {
    const rng = createSeededRng(33);
    for (let block = 0; block < 10; block++) {
      const seen = new Set<string>();
      for (let k = 0; k < 3; k++) {
        const r = generateSingleChoiceRound({ gameId: 'yon', level: 3, rng, bagScope: 'test-yon' });
        seen.add(r.answer);
      }
      expect(seen).toEqual(new Set(['sol', 'orta', 'sag']));
    }
  });

  it('Sık karışan sesler shuffle bag ile üst üste aynı kelimeyi tekrar etmez ve tüm kelimeleri homojen döner', () => {
    const rng = createSeededRng(55);
    const targets: string[] = [];
    for (let i = 0; i < 10; i++) {
      const r = generateSingleChoiceRound({
        gameId: 'ses',
        level: 1,
        confusablePair: 't-d',
        rng,
        bagScope: 'test-ses',
      });
      targets.push(r.answer);
    }
    // t-d grubunda 5 çift = 10 benzersiz kelime var; ilk 10 turda hepsi tam 1 kez gelmeli
    expect(new Set(targets).size).toBe(10);
  });

  it('Sık karışan sesler Seviye 4: 9 grup x 10 kelime (5+5 dengeli), 2 harf seçeneği ve doğru başlangıç sesi', () => {
    const rng = createSeededRng(88);
    const keys = Object.keys(CONFUSABLE_INITIAL_WORDS);
    expect(keys.length).toBe(9);
    for (const key of keys) {
      const grp = CONFUSABLE_INITIAL_WORDS[key];
      expect(grp.words.length).toBe(10);
      const c0 = grp.words.filter((w) => w.initialSound === grp.letters[0]).length;
      const c1 = grp.words.filter((w) => w.initialSound === grp.letters[1]).length;
      expect(c0).toBe(5);
      expect(c1).toBe(5);

      const r = generateSingleChoiceRound({ gameId: 'ses', level: 4, confusablePair: key, rng });
      expect(r.taskType).toBe('initial-sound');
      expect(r.options.length).toBe(2);
      expect(r.options.map((o) => o.value)).toEqual(grp.letters);
      expect(r.stimulusText?.toLocaleLowerCase('tr').startsWith(r.answer)).toBe(true);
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
      expect(fourLetterRgSets.some((set) => optWords.every((w) => set.has(w)))).toBe(true);
    }
  });

  it('İşitsel bellek v2: tek karışık havuz 30 benzersiz kimlik, en çok 3 seviye, tepside tekrar yok', () => {
    const pool = getUnifiedMemoryPool();
    expect(pool.length).toBe(30);
    expect(new Set(pool.map((x) => x.id)).size).toBe(30);

    const rng = createSeededRng(99);
    for (let lvl = 1; lvl <= 4; lvl++) {
      const r = generateMemoryRound(lvl, rng);
      const expectedLvl = Math.min(3, lvl);
      expect(r.level).toBe(expectedLvl);
      expect(r.sequence.length).toBe(expectedLvl);
      expect(r.tray.length).toBe(expectedLvl + 2);
      const ids = r.tray.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('Dinle ve yap v2: yalnızca Koy (4 seviye) ve Bahçe (2 seviye, L2 garantili 2 eylem) + yapısal speechPlan', () => {
    const rng = createSeededRng(2026);
    const koy = generateDinleRound(5, 'koy', rng);
    expect(koy.level).toBe(4);
    expect(koy.containers?.map((c) => c.id)).toEqual(['kirmizi-kutu', 'mavi-kutu']);
    expect(koy.steps.length).toBe(3);
    expect(koy.speechPlan.length).toBe(6); // önce, c1, sonra, c2, en son, c3

    for (let i = 0; i < 30; i++) {
      const b1 = generateDinleRound(1, 'bahce', rng);
      expect(b1.level).toBe(1);
      expect(b1.scene?.id).toBe('bahce');
      expect(b1.sceneActions?.length).toBe(1);
      expect(b1.speechPlan.length).toBe(1);

      const b2 = generateDinleRound(2, 'bahce', rng);
      expect(b2.level).toBe(2);
      expect(b2.scene?.id).toBe('bahce');
      expect(b2.sceneActions?.length).toBe(2);
      expect(b2.speechPlan.length).toBe(4); // önce, c1, sonra, c2
      const used = new Set<string>();
      for (const act of b2.sceneActions ?? []) {
        expect(used.has(act.sourceId)).toBe(false);
        used.add(act.sourceId);
        if (act.targetId) {
          expect(used.has(act.targetId)).toBe(false);
          used.add(act.targetId);
        }
      }
    }
  });

  it('Dinle ve yap Koy (4 yıldız) ve Bahçe (5 yıldız) ilerlemeleri birbirinden tamamen bağımsızdır', () => {
    let p = createProfile({ name: 'A.K.', avatar: '🧒', ageGroup: '3-6' });
    // Koy'da 3 tur
    for (let i = 0; i < 3; i++) {
      p = recordDinleOutcome(p, 'koy', { hadMistakeThisRound: false, repeatCount: 0 }).updated;
    }
    expect(p.dinleProgress.koy.level).toBe(1);
    expect(p.dinleProgress.bahce.starsInLevel).toBe(0);

    // Bahçe'de 4 tur yetmez, 5. turda Seviye 2'ye çıkar
    for (let i = 0; i < 4; i++) {
      const r = recordDinleOutcome(p, 'bahce', { hadMistakeThisRound: false, repeatCount: 0 });
      p = r.updated;
      expect(r.leveledUp).toBe(false);
    }
    const r5 = recordDinleOutcome(p, 'bahce', { hadMistakeThisRound: false, repeatCount: 0 });
    p = r5.updated;
    expect(r5.leveledUp).toBe(true);
    expect(p.dinleProgress.bahce.level).toBe(2);
    expect(p.dinleProgress.koy.level).toBe(1);
  });

  it('Sık karışan sesler L3->L4 otomatik seviye atlamaz (L4 yetişkinle seçilir)', () => {
    let p = createProfile({ name: 'A.K.', avatar: '🧒', ageGroup: '3-6' });
    p.levels.ses = 3;
    p.stars.ses = 3;
    const res = recordRoundOutcome(p, 'ses', { hadMistakeThisRound: false, repeatCount: 0 });
    expect(res.leveledUp).toBe(false);
    expect(res.updated.levels.ses).toBe(3);
  });

  it('v1 -> v2 profil migrasyonu kaldırılan modları ve eski seviyeleri idempotent biçimde dönüştürür', () => {
    const legacyRaw = {
      id: 'old_1',
      name: 'Eski Profil',
      avatar: '🧒',
      ageGroup: '3-6' as const,
      levels: { bellek: 4, dinle: 5, ses: 3 },
      prefs: {
        memoryMode: 'hayvan',
        dinleMode: 'sah',
        kategoriGameMode: 'ayir',
        confusablePair: 'k-t',
      },
      confusionLog: [{ pairKey: 'k-t', target: 'kaş', chosen: 'taş', correct: false, timestamp: '2026-12-16T00:00:00Z' }],
    } as unknown as Parameters<typeof migrateProfile>[0];

    const m1 = migrateProfile(legacyRaw);
    expect(m1.levels.bellek).toBe(3);
    expect(m1.prefs.dinleMode).toBe('bahce');
    expect(m1.prefs.kategoriGameMode).toBe('hangi');
    expect(m1.confusionLog[0].taskType).toBe('legacy');

    // İdempotent: ikinci kez çalışınca aynı sonuç
    const m2 = migrateProfile(m1);
    expect(m2).toEqual(m1);
  });

  it('0–3 yaş kimin ve nesesi gerçek SFX uyaranı üretir', () => {
    const rng = createSeededRng(12);
    const r1 = generateSingleChoiceRound({ gameId: 'kimin', level: 2, rng });
    const r2 = generateSingleChoiceRound({ gameId: 'nesesi', level: 2, rng });
    expect(r1.stimulus.kind).toBe('sfx');
    expect(r2.stimulus.kind).toBe('sfx');
  });

  it('Yönerge cümlesi, speechPlan ve Türkçe heceleme (â dahil) kurallara uyar', () => {
    expect(composeInstruction(['arabayı bul'])).toBe('Arabayı bul.');
    expect(buildSpeechPlan(['topu çocuğa ver', 'kediyi eve götür'])).toEqual([
      'önce',
      'topu çocuğa ver',
      'sonra',
      'kediyi eve götür',
    ]);
    expect(syllabifyTurkish('kapı')).toBe('ka pı');
    expect(syllabifyTurkish('rüzgâr')).toBe('rüz gâr');
    expect(syllabifyTurkish('bisiklet')).toBe('bi sik let');
  });

  it('TimerRegistry ekran kapanınca bekleyen tüm zamanlayıcıları iptal eder', () => {
    vi.useFakeTimers();
    const reg = new TimerRegistry();
    const spy = vi.fn();
    reg.schedule(spy, 500);
    reg.clearAll();
    vi.advanceTimersByTime(1000);
    expect(spy).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('JSON yedekleme ve Ev Programı v2 görev bazlı alanlarla kayıpsız çalışır', () => {
    const p1 = createProfile({ name: 'Z.Y.', avatar: '👧🏼', ageGroup: '3-6' });
    const restored = importProfilesJson(exportProfilesJson([p1]));
    expect(restored[0].name).toBe('Z.Y.');

    const prog = {
      id: 'hp_v2',
      title: 'Bahçe & p-b Haftası',
      therapistName: 'Uzm. Ody. Melike Balcı',
      createdAt: '2026-12-28T12:00:00Z',
      ageGroup: '3-6' as const,
      weeklyMinutesGoal: 40,
      items: [
        { itemId: 'task-1', gameId: 'dinle' as const, mode: 'bahce', level: 2, targetRounds: 5 },
        { itemId: 'task-2', gameId: 'ses' as const, pairKey: 'p-b', level: 4, targetRounds: 6 },
      ],
    };
    const decoded = decodeHomeProgram(encodeHomeProgram(prog));
    expect(decoded.items[0].mode).toBe('bahce');
    expect(decoded.items[1].pairKey).toBe('p-b');
    const applied = applyHomeProgramToProfile(p1, decoded);
    expect(applied.dinleProgress.bahce.level).toBe(2);
    expect(applied.prefs.confusablePair).toBe('p-b');
  });

  it('Kayıt Stüdyosu / statik ses envanteri tekrarsızdır ve L4 + Koy + Bahçe cümlelerini kapsar', () => {
    const groups = buildStudioWordGroups();
    const all = buildAllStaticSpeechKeys();
    expect(groups.length).toBeGreaterThanOrEqual(7);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toContain('portakal');
    expect(all).toContain('yama');
    expect(all).toContain('topu kırmızı kutuya koy');
    expect(all).toContain('topu çocuğa ver');
    expect(all).toContain('taşıtlar');
  });

  it('v1 -> v2 migrasyonu eski dinle yıldız ve seviyesini sıfırlamadan korur', () => {
    const legacy = {
      id: 'old_dinle',
      name: 'Y.E.',
      avatar: '🧒',
      ageGroup: '3-6' as const,
      levels: { dinle: 3 },
      stars: { dinle: 12 },
      prefs: { dinleMode: 'koy' },
    } as unknown as Parameters<typeof migrateProfile>[0];

    const m = migrateProfile(legacy);
    expect(m.dinleProgress.koy.level).toBe(3);
    expect(m.dinleProgress.koy.totalStars).toBe(12);
    expect(m.levels.dinle).toBe(3);
  });

  it('Ses nerede L1 ve L2 zorunlu sağ-sol salınımı yapmaz; üst üste aynı yön gelebilir', () => {
    const rng = createSeededRng(77);
    for (const lvl of [1, 2]) {
      let consecutiveSame = 0;
      let prev = '';
      for (let i = 0; i < 100; i++) {
        const r = generateSingleChoiceRound({ gameId: 'yon', level: lvl, rng, bagScope: `test-yon-l${lvl}` });
        if (r.answer === prev) consecutiveSame++;
        prev = r.answer;
      }
      expect(consecutiveSame).toBeGreaterThan(20);
    }
  });

  it('computeGameCups Bahçe için 5 yıldızda 1 kupa, Koy için 4 yıldızda 1 kupa hesaplar', () => {
    let p = createProfile({ name: 'B.C.', avatar: '🧒', ageGroup: '3-6' });
    for (let i = 0; i < 4; i++) {
      p = recordDinleOutcome(p, 'bahce', { hadMistakeThisRound: false, repeatCount: 0 }).updated;
    }
    expect(computeGameCups(p, 'dinle')).toBe(0);
    p = recordDinleOutcome(p, 'bahce', { hadMistakeThisRound: false, repeatCount: 0 }).updated;
    expect(computeGameCups(p, 'dinle')).toBe(1);
    for (let i = 0; i < 4; i++) {
      p = recordDinleOutcome(p, 'koy', { hadMistakeThisRound: false, repeatCount: 0 }).updated;
    }
    expect(computeGameCups(p, 'dinle')).toBe(2);
  });

  it('Kesirli level (1.5) HomeProgram ve profil migrasyonunda tamsayıya yuvarlanır ve patlamaz', () => {
    const rawProg = {
      id: 'hp_frac',
      title: 'Kesirli Test',
      createdAt: '2026-12-28T12:00:00Z',
      ageGroup: '3-6' as const,
      weeklyMinutesGoal: 30,
      items: [{ gameId: 'dinle' as const, mode: 'bahce', level: 1.5, targetRounds: 4.9 }],
    };
    const decoded = decodeHomeProgram(encodeHomeProgram(rawProg));
    expect(decoded.items[0].level).toBe(1);
    expect(decoded.items[0].targetRounds).toBe(4);

    const p = migrateProfile({ levels: { bellek: 2.7, hangisi: 3.9 } } as unknown as Parameters<typeof migrateProfile>[0]);
    expect(p.levels.bellek).toBe(2);
    expect(p.levels.hangisi).toBe(3);
  });

  it('Statik konuşma (tr-v2) ve 0-3 SFX manifestleri tüm anahtarları ve disk dosyalarını eksiksiz kapsar', () => {
    const root = path.resolve(__dirname, '..');
    const speechManifest = JSON.parse(
      fs.readFileSync(path.join(root, 'public/audio/tr-v2/manifest.json'), 'utf-8')
    ) as { version: number; clips: Record<string, string> };
    expect(speechManifest.version).toBeGreaterThanOrEqual(3);

    const expectedSpeechKeys = buildAllStaticSpeechKeys();
    for (const key of expectedSpeechKeys) {
      const rel = speechManifest.clips[key];
      expect(rel, `Eksik konuşma anahtarı: ${key}`).toBeTruthy();
      const abs = path.join(root, 'public', rel.replace(/^\//, ''));
      expect(fs.existsSync(abs), `Diskte eksik MP3: ${rel}`).toBe(true);
    }

    const sfxManifest = JSON.parse(
      fs.readFileSync(path.join(root, 'public/audio/sfx/manifest.json'), 'utf-8')
    ) as {
      version: number;
      clips: Record<string, string>;
      credits: Array<{ id: string; author: string; license: string; sourcePage: string; modifications?: string }>;
    };
    expect(sfxManifest.version).toBeGreaterThanOrEqual(3);
    expect(sfxManifest.credits.length).toBe(17);

    const expectedSfxIds = [...BABY_ANIMALS, ...BABY_EVERYDAY].map((x) => x.id);
    for (const id of expectedSfxIds) {
      const rel = sfxManifest.clips[id];
      expect(rel, `Eksik SFX anahtarı: ${id}`).toBeTruthy();
      const abs = path.join(root, 'public', rel.replace(/^\//, ''));
      expect(fs.existsSync(abs), `Diskte eksik SFX MP3: ${rel}`).toBe(true);
    }
    for (const c of sfxManifest.credits) {
      const lic = c.license.toLowerCase();
      expect(lic).not.toContain('google actions');
      expect(lic).not.toContain('nc');
      expect(lic).not.toContain('nd');
      expect(c.author.trim().length).toBeGreaterThan(0);
      expect(c.sourcePage).toContain('commons.wikimedia.org');
      expect(c.modifications).toBeTruthy();
    }
  });

  it('v1 -> v2.0 -> v2.0.2 ara sürüm geçişinde sıfırlanmış dinleProgress kurtarılır', () => {
    // v2.0'da dinleProgress {0,0} yazılmış ama stars.dinle=12 kalmış profil
    const midV20 = {
      id: 'mid_v20',
      name: 'M.K.',
      avatar: '🧒',
      ageGroup: '3-6' as const,
      levels: { dinle: 1 },
      stars: { dinle: 12 },
      dinleProgress: {
        koy: { level: 1, starsInLevel: 0, totalStars: 0 },
        bahce: { level: 1, starsInLevel: 0, totalStars: 0 },
      },
      prefs: { dinleMode: 'koy' },
    } as unknown as Parameters<typeof migrateProfile>[0];

    const recovered = migrateProfile(midV20);
    expect(recovered.dinleProgress.koy.totalStars).toBe(12);
    expect(recovered.dinleProgress.koy.level).toBe(4);
    const afterPlay = recordDinleOutcome(recovered, 'koy', { hadMistakeThisRound: false, repeatCount: 0 }).updated;
    expect(afterPlay.stars.dinle).toBe(13);
  });

  it('Bozuk alanlar (name obje, stats null, confusionLog null) profili veya yedeği çökertmez', () => {
    const corrupt = {
      id: 'bad_1',
      name: { bad: 1 },
      avatar: ['nope'],
      ageGroup: '3-6',
      stats: { ses: null, hangisi: { firstTryOk: 'NaN' } },
      confusionLog: [null, { pairKey: 'k-t', target: 'kaş', chosen: 'taş', correct: false }],
    } as unknown as Parameters<typeof migrateProfile>[0];

    const m = migrateProfile(corrupt);
    expect(typeof m.name).toBe('string');
    expect(typeof m.avatar).toBe('string');
    expect(m.stats.ses.firstTryOk).toBe(0);
    expect(m.confusionLog.length).toBe(1);
  });

  it('HomeProgram prototype-key (toString) reddedilir, geçersiz pairKey (sayı / f-v) açık hata fırlatır', () => {
    const evilProto = {
      id: 'hp_proto',
      title: 'Kötü Kod',
      createdAt: '2026-12-28T12:00:00Z',
      ageGroup: '3-6' as const,
      weeklyMinutesGoal: 30,
      items: [
        { gameId: 'toString', level: 1, targetRounds: 4 },
        { gameId: 'ses', pairKey: 'k-t', level: 1, targetRounds: 4 },
      ],
    };
    const decoded = decodeHomeProgram(encodeHomeProgram(evilProto as unknown as Parameters<typeof encodeHomeProgram>[0]));
    expect(decoded.items.length).toBe(1);
    expect(decoded.items[0].gameId).toBe('ses');

    const badPairNum = { ...evilProto, items: [{ gameId: 'ses', pairKey: 7, level: 1, targetRounds: 4 }] };
    expect(() => decodeHomeProgram(encodeHomeProgram(badPairNum as unknown as Parameters<typeof encodeHomeProgram>[0]))).toThrow();

    const badPairStr = { ...evilProto, items: [{ gameId: 'ses', pairKey: 'f-v', level: 2, targetRounds: 4 }] };
    expect(() => decodeHomeProgram(encodeHomeProgram(badPairStr as unknown as Parameters<typeof encodeHomeProgram>[0]))).toThrow();
  });

  it('Eski gameId anahtarlı program ilerlemesi (ses:3) yeni task-1 anahtarına geçerken geri düşmez', () => {
    const mem: Record<string, string> = {};
    const orig = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => mem[k] ?? null,
        setItem: (k: string, v: string) => { mem[k] = v; },
        removeItem: (k: string) => { delete mem[k]; },
      },
    });
    try {
      const prog = {
        id: 'hp1',
        title: 'Test',
        createdAt: '2026-12-28T00:00:00Z',
        ageGroup: '3-6' as const,
        weeklyMinutesGoal: 30,
        items: [{ itemId: 'task-1', gameId: 'ses' as const, level: 1, targetRounds: 4 }],
      };
      mem['dbo_program_progress_p1_hp1'] = JSON.stringify({ ses: 3 });
      bumpProgramProgress('p1', 'hp1', 'task-1', prog);
      const cur = loadProgramProgress('p1', 'hp1');
      expect(cur['task-1']).toBe(4);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: orig });
    }
  });

  it('localStorage SecurityError durumunda loadProfiles çökmeden boş dizi döner', () => {
    const throwingStorage = {
      getItem: () => { throw new Error('SecurityError'); },
    } as unknown as Storage;
    expect(loadProfiles(throwingStorage)).toEqual([]);
  });

  it('Ç-ş grubunda koş ve kaç farklı görsel kullanır', () => {
    const cs = CONFUSABLE_PAIRS.find((g) => g.key === 'ç-ş')!;
    const flat = cs.pairs.flat();
    const kos = flat.find((w) => w.word === 'koş')!;
    const kac = flat.find((w) => w.word === 'kaç')!;
    expect(kos.emoji).not.toBe(kac.emoji);
  });
});
