import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  applyProfilePatch,
  createProfile,
  exportProfilesJson,
  importProfilesJson,
  loadProfilesResult,
  migrateProfile,
  mutateProfilesInStorage,
  recordDinleOutcome,
  saveProfiles,
} from '@/engine/storage';
import { decodeHomeProgram, encodeHomeProgram } from '@/engine/homeProgram';
import {
  bumpProgramProgress,
  loadProgramProgress,
  migrateProgramProgressOnce,
} from '@/state/programProgress';

function createMemStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

describe('v2.0.3 Düşmanca & Eşzamanlı Senaryo Testleri (P0 / P1 Kilitleri)', () => {
  it('P0-2: applyProfilePatch yalnız değişen alanları uygular; diğer sekmede kazanılan yıldızı ezmez', () => {
    const p1 = createProfile({ name: 'Ali', avatar: '🧒', ageGroup: '3-6' });
    const withStar = { ...p1, stars: { ...p1.stars, hangisi: 5 } };
    const patched = applyProfilePatch(withStar, { name: 'Ali Can' });
    expect(patched.name).toBe('Ali Can');
    expect(patched.stars.hangisi).toBe(5);
    expect(patched.avatar).toBe('🧒');
  });

  it('P0-3: Son profil silindiğinde (storage=[]) başka sekme eski bellek listesiyle onu diriltemez', () => {
    const store = createMemStorage();
    const p1 = createProfile({ name: 'A', avatar: '🧒', ageGroup: '3-6' });
    saveProfiles([p1], store);

    // Sekme B son profili siler
    const delRes = mutateProfilesInStorage((list) => list.filter((x) => x.id !== p1.id), [p1], store);
    expect(delRes.profiles).toEqual([]);

    // Sekme A elindeki eski [p1] belleğiyle tur yazmaya çalışır -> no-op, diriltmez
    const tabARes = mutateProfilesInStorage(
      (list) => list.map((x) => (x.id === p1.id ? { ...x, stars: { ...x.stars, ses: 9 } } : x)),
      [p1],
      store
    );
    expect(tabARes.profiles).toEqual([]);
    expect(loadProfilesResult(store).profiles).toEqual([]);
  });

  it('P0-3 / Corrupt: Bozuk JSON okunduğunda ham veri yedeklenir ve üzerine yazılmaz', () => {
    const store = createMemStorage();
    store.setItem(STORAGE_KEY, '{BOZUK_JSON');
    const loaded = loadProfilesResult(store);
    expect(loaded.status).toBe('corrupt');
    expect(loaded.corruptBackupKey).toBeTruthy();
    expect(store.getItem(loaded.corruptBackupKey!)).toBe('{BOZUK_JSON');

    const mut = mutateProfilesInStorage((l) => [...l, createProfile({ name: 'X', avatar: '🧒', ageGroup: '3-6' })], [], store);
    expect(mut.saved).toBe(false);
    expect(mut.saveError).toBe('corrupt');
    expect(store.getItem(STORAGE_KEY)).toBe('{BOZUK_JSON');
  });

  it('P0-4: Trim sonrası çakışan "a" ve " a " kimlikleri iki ayrı profil olarak korunur', () => {
    const store = createMemStorage();
    store.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 2,
        profiles: [
          { id: 'a', name: 'Birinci', avatar: '🧒', ageGroup: '3-6' },
          { id: ' a ', name: 'İkinci', avatar: '👧', ageGroup: '3-6' },
        ],
      })
    );
    const loaded = loadProfilesResult(store);
    expect(loaded.profiles.length).toBe(2);
    expect(loaded.profiles[0].id).not.toBe(loaded.profiles[1].id);
    expect(loaded.profiles.map((p) => p.name)).toEqual(['Birinci', 'İkinci']);
  });

  it('P1-01: v1->v2.0 0 yıldızlı elle seçilmiş L3 korunur; schemaVersion=3 sonrası elle L1 sabit kalır', () => {
    const midV20ManualL3 = {
      id: 'man_l3',
      name: 'E.T.',
      avatar: '🧒',
      ageGroup: '3-6' as const,
      levels: { dinle: 3 },
      stars: { dinle: 0 },
      dinleProgress: {
        koy: { level: 1, starsInLevel: 0, totalStars: 0 },
        bahce: { level: 1, starsInLevel: 0, totalStars: 0 },
      },
      prefs: { dinleMode: 'koy' },
    } as unknown as Parameters<typeof migrateProfile>[0];

    const migrated = migrateProfile(midV20ManualL3);
    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.dinleProgress.koy.level).toBe(3);

    // Şimdi terapist elle L1'e düşürsün ve yeniden yüklensin -> L1 kalmalı, L3'e fırlamamalı
    const lowered = {
      ...migrated,
      levels: { ...migrated.levels, dinle: 1 },
      dinleProgress: {
        ...migrated.dinleProgress,
        koy: { ...migrated.dinleProgress.koy, level: 1 },
      },
    };
    const reloaded = migrateProfile(lowered);
    expect(reloaded.dinleProgress.koy.level).toBe(1);
  });

  it('P1-02: ling6History entries:[null] ve toString:null nesnesi çökme yaratmaz, bozuk oturum elenir', () => {
    const hostileObj = Object.create(null);
    hostileObj.toString = null;
    const raw = {
      id: 'h1',
      name: 'Test',
      avatar: '🧒',
      ageGroup: '3-6',
      levels: { ses: hostileObj },
      ling6History: [
        {
          id: 'bad_l6',
          date: '2026-12-28',
          distanceMeters: 1,
          condition: 'left',
          entries: [null],
        },
        {
          id: 'good_l6',
          date: '2026-12-28',
          distanceMeters: 1,
          condition: 'right',
          entries: [{ sound: 'm', detected: true, isCatchTrial: false }],
        },
      ],
    } as unknown as Parameters<typeof migrateProfile>[0];

    const m = migrateProfile(raw);
    expect(m.levels.ses).toBe(1);
    expect(m.ling6History.length).toBe(1);
    expect(m.ling6History[0].id).toBe('good_l6');
    expect(m.ling6History[0].condition).toBe('right');
  });

  it('P1-03: v2.0.1 artığı {ses:3, task-1:1} tek seferlik göçle 4 olur ve tekrar toplanmaz', () => {
    const mem: Record<string, string> = {};
    const orig = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => mem[k] ?? null,
        setItem: (k: string, v: string) => {
          mem[k] = v;
        },
        removeItem: (k: string) => {
          delete mem[k];
        },
      },
    });
    try {
      const prog = {
        id: 'hp_m',
        title: 'Göç Testi',
        createdAt: '2026-12-28T00:00:00Z',
        ageGroup: '3-6' as const,
        weeklyMinutesGoal: 30,
        items: [
          { itemId: 'task-1', gameId: 'ses' as const, level: 1, targetRounds: 5 },
          { itemId: 'task-2', gameId: 'ses' as const, level: 2, targetRounds: 5 },
        ],
      };
      mem['dbo_program_progress_p1_hp_m'] = JSON.stringify({ ses: 3, 'task-1': 1 });
      const once = migrateProgramProgressOnce('p1', prog);
      expect(once['task-1']).toBe(4);
      expect(once['task-2']).toBeUndefined();
      expect(once['ses']).toBeUndefined();

      // İkinci çağrı ve artış -> 5 (tekrar 3 eklemez)
      const twice = migrateProgramProgressOnce('p1', prog);
      expect(twice['task-1']).toBe(4);
      bumpProgramProgress('p1', 'hp_m', 'task-1', prog);
      expect(loadProgramProgress('p1', 'hp_m')['task-1']).toBe(5);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: orig });
    }
  });

  it('P1-04: Aktif Bahçe L1 8 turluk görevde suppressAutoLevelUp ile 8/8 tur L1de tamamlanır', () => {
    let p = createProfile({ name: 'B.H.', avatar: '🧒', ageGroup: '3-6' });
    for (let i = 0; i < 8; i++) {
      const res = recordDinleOutcome(
        p,
        'bahce',
        { hadMistakeThisRound: false, repeatCount: 0 },
        { suppressAutoLevelUp: true }
      );
      p = res.updated;
      expect(res.leveledUp).toBe(false);
      expect(p.dinleProgress.bahce.level).toBe(1);
    }
    expect(p.dinleProgress.bahce.totalStars).toBe(8);
  });

  it('P1-06: Aynı itemId taşıyan iki farklı görev benzersiz kimliklere ayrılır', () => {
    const dup = {
      id: 'hp_dup',
      title: 'Çakışan ID',
      createdAt: '2026-12-28T00:00:00Z',
      ageGroup: '3-6' as const,
      weeklyMinutesGoal: 30,
      items: [
        { itemId: 'same', gameId: 'ses' as const, level: 1, targetRounds: 4 },
        { itemId: 'same', gameId: 'dinle' as const, mode: 'bahce', level: 1, targetRounds: 4 },
      ],
    };
    const decoded = decodeHomeProgram(encodeHomeProgram(dup));
    expect(decoded.items[0].itemId).not.toBe(decoded.items[1].itemId);
  });

  it('P1-10: localStorage erişimi engelliyken ikinci profil oluşturunca ilk profil [A] -> [A, B] korunur', () => {
    const brokenStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
    } as unknown as Storage;

    const a = createProfile({ name: 'A', avatar: '🧒', ageGroup: '3-6' });
    const b = createProfile({ name: 'B', avatar: '👧', ageGroup: '3-6' });
    const r1 = mutateProfilesInStorage((cur) => [...cur, a], [], brokenStorage);
    expect(r1.status).toBe('unavailable');
    expect(r1.profiles.map((x) => x.name)).toEqual(['A']);

    const r2 = mutateProfilesInStorage((cur) => [...cur, b], r1.profiles, brokenStorage);
    expect(r2.profiles.map((x) => x.name)).toEqual(['A', 'B']);
  });

  it('P2-3: JSON yedek dışa/içe aktarımında program ilerlemesi de korunur', () => {
    const mem: Record<string, string> = {};
    const orig = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => mem[k] ?? null,
        setItem: (k: string, v: string) => {
          mem[k] = v;
        },
        removeItem: (k: string) => {
          delete mem[k];
        },
      },
    });
    try {
      const p = createProfile({ name: 'K.Y.', avatar: '🧒', ageGroup: '3-6' });
      p.activeProgram = {
        id: 'hp_bk',
        title: 'Yedek Program',
        createdAt: '2026-12-28T00:00:00Z',
        ageGroup: '3-6',
        weeklyMinutesGoal: 30,
        items: [{ itemId: 'task-1', gameId: 'ses', level: 1, targetRounds: 8 }],
      };
      mem[`dbo_program_progress_${p.id}_hp_bk`] = JSON.stringify({ 'task-1': 7, _migrated: 1 });
      const json = exportProfilesJson([p]);
      delete mem[`dbo_program_progress_${p.id}_hp_bk`];

      importProfilesJson(json);
      expect(loadProgramProgress(p.id, 'hp_bk')['task-1']).toBe(7);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: orig });
    }
  });

  it('v2.0.4: deterministik dedupeProfileIds her okumada aynı kararlı kimliği üretir', () => {
    const store = createMemStorage();
    store.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 2,
        profiles: [
          { id: 'a', name: 'Birinci', avatar: '🧒', ageGroup: '3-6' },
          { id: ' a ', name: 'İkinci', avatar: '👧', ageGroup: '3-6' },
        ],
      })
    );
    const r1 = loadProfilesResult(store).profiles.map((p) => p.id);
    const r2 = loadProfilesResult(store).profiles.map((p) => p.id);
    expect(r1).toEqual(['a', 'a__dup_2']);
    expect(r2).toEqual(r1);
  });

  it('v2.0.4: v1 12 yıldız -> v2.0 elle L2 -> v2.0.4 geçişinde 12 yıldız sıfırlanmaz', () => {
    const mid = {
      id: 'v20_l2',
      name: 'Z.K.',
      avatar: '🧒',
      ageGroup: '3-6' as const,
      levels: { dinle: 2 },
      stars: { dinle: 12 },
      dinleProgress: {
        koy: { level: 2, starsInLevel: 0, totalStars: 0 },
        bahce: { level: 1, starsInLevel: 0, totalStars: 0 },
      },
      prefs: { dinleMode: 'koy' },
    } as unknown as Parameters<typeof migrateProfile>[0];
    const m = migrateProfile(mid);
    expect(m.dinleProgress.koy.totalStars).toBe(12);
    expect(m.dinleProgress.koy.level).toBe(2);
    expect(m.stars.dinle).toBe(12);
  });

  it('v2.0.4: v2.0.2 artığı {ses:3, task-1:4} göçte 7 olmaz (4 kalır); bozuk progress nesnesi elenir', () => {
    const mem: Record<string, string> = {};
    const orig = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => mem[k] ?? null,
        setItem: (k: string, v: string) => {
          mem[k] = v;
        },
        removeItem: (k: string) => {
          delete mem[k];
        },
      },
    });
    try {
      const prog = {
        id: 'hp_202',
        title: 'v202 Test',
        createdAt: '2026-12-28T00:00:00Z',
        ageGroup: '3-6' as const,
        weeklyMinutesGoal: 30,
        items: [{ itemId: 'task-1', gameId: 'ses' as const, level: 1, targetRounds: 5 }],
      };
      mem['dbo_program_progress_p1_hp_202'] = JSON.stringify({ ses: 3, 'task-1': 4 });
      const res = migrateProgramProgressOnce('p1', prog);
      expect(res['task-1']).toBe(4);
      expect(res['ses']).toBeUndefined();

      mem['dbo_program_progress_p1_hp_bad'] = JSON.stringify({ 'task-1': { toString: null }, 'task-2': 2 });
      const clean = loadProgramProgress('p1', 'hp_bad');
      expect(clean['task-1']).toBeUndefined();
      expect(clean['task-2']).toBe(2);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: orig });
    }
  });

  it('v2.0.5: boş kimlikli profil her okumada deterministik p_missing_0 alır', () => {
    const store = createMemStorage();
    store.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 2, profiles: [{ id: '', name: 'Adsız', avatar: '🧒', ageGroup: '3-6' }] })
    );
    const id1 = loadProfilesResult(store).profiles[0].id;
    const id2 = loadProfilesResult(store).profiles[0].id;
    expect(id1).toBe('p_missing_0');
    expect(id2).toBe(id1);
  });

  it('v2.0.5: kota hatasında updater yalnız 1 kez çalışır ve diske yazılmayan B geri alınır', () => {
    const a = createProfile({ name: 'A', avatar: '🧒', ageGroup: '3-6' });
    const b = createProfile({ name: 'B', avatar: '👧', ageGroup: '3-6' });
    const quotaStore = {
      getItem: (k: string) => (k === STORAGE_KEY ? JSON.stringify({ version: 3, profiles: [a] }) : null),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    } as unknown as Storage;
    let calls = 0;
    const res = mutateProfilesInStorage(
      (cur) => {
        calls += 1;
        return [...cur, b];
      },
      [a],
      quotaStore
    );
    expect(calls).toBe(1);
    expect(res.saved).toBe(false);
    expect(res.saveError).toBe('quota');
    expect(res.profiles.map((x) => x.id)).toEqual([a.id]);
  });

  it('v2.0.5: v2.0.1 {ses:3, task-1:3} göçte 6 olur (3+3)', () => {
    const mem: Record<string, string> = {};
    const orig = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => mem[k] ?? null,
        setItem: (k: string, v: string) => {
          mem[k] = v;
        },
        removeItem: (k: string) => {
          delete mem[k];
        },
      },
    });
    try {
      const prog = {
        id: 'hp_eq',
        title: 'Eşit Sayaç',
        createdAt: '2026-12-28T00:00:00Z',
        ageGroup: '3-6' as const,
        weeklyMinutesGoal: 30,
        items: [{ itemId: 'task-1', gameId: 'ses' as const, level: 1, targetRounds: 10 }],
      };
      mem['dbo_program_progress_p1_hp_eq'] = JSON.stringify({ ses: 3, 'task-1': 3 });
      const res = migrateProgramProgressOnce('p1', prog);
      expect(res['task-1']).toBe(6);
      expect(res['ses']).toBeUndefined();
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: orig });
    }
  });
});
