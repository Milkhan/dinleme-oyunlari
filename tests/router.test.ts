import { describe, expect, it } from 'vitest';
import { guardRoute, parsePath, routePath, type Route } from '@/router';
import { createProfile } from '@/engine/storage';

describe('Adres yönlendirme', () => {
  const all: Route[] = [
    { name: 'landing' },
    { name: 'profiles' },
    { name: 'home' },
    { name: 'game', gameId: 'kalin' },
    { name: 'ling6' },
    { name: 'voice', tab: 'ayar' },
    { name: 'voice', tab: 'studyo' },
    { name: 'summary' },
    { name: 'method' },
  ];

  it('Her ekran kendi adresine gider ve adresten aynı ekrana döner', () => {
    for (const r of all) expect(parsePath(routePath(r))).toEqual(r);
  });

  it('Adresler istenen biçimde', () => {
    expect(all.map(routePath)).toEqual([
      '/',
      '/kisiler',
      '/oyunlar',
      '/oyun/kalin',
      '/ling6',
      '/ses-ayari',
      '/kayit-studyosu',
      '/ozet',
      '/metodoloji',
    ]);
  });

  it('Sondaki eğik çizgi ve büyük harf tolere edilir; geçersiz oyun menüye, bilinmeyen yol null', () => {
    expect(parsePath('/oyunlar/')).toEqual({ name: 'home' });
    expect(parsePath('/OYUN/Kalin')).toEqual({ name: 'game', gameId: 'kalin' });
    expect(parsePath('/oyun/yok-boyle-oyun')).toEqual({ name: 'home' });
    expect(parsePath('/oyun/constructor')).toEqual({ name: 'home' });
    expect(parsePath('/bilinmeyen')).toBeNull();
  });

  it('Kişi gerektiren ekran: aktif kişi yoksa ilk kişi seçilir, hiç kişi yoksa kişi seçimine gidilir', () => {
    const a = createProfile({ name: 'A', avatar: '🧒', ageGroup: '3-6' });
    const b = createProfile({ name: 'B', avatar: '👧', ageGroup: '3-6' });
    expect(guardRoute({ name: 'summary' }, [a, b], null)).toEqual({ route: { name: 'summary' }, activeId: a.id });
    expect(guardRoute({ name: 'home' }, [a, b], b.id)).toEqual({ route: { name: 'home' }, activeId: b.id });
    expect(guardRoute({ name: 'home' }, [a, b], 'silinmis')).toEqual({ route: { name: 'home' }, activeId: a.id });
    expect(guardRoute({ name: 'ling6' }, [], null)).toEqual({ route: { name: 'profiles' }, activeId: null });
    // Kişi gerektirmeyen ekranlar olduğu gibi kalır
    expect(guardRoute({ name: 'method' }, [], null)).toEqual({ route: { name: 'method' }, activeId: null });
    expect(guardRoute({ name: 'landing' }, [a], null)).toEqual({ route: { name: 'landing' }, activeId: null });
  });

  it('Yaşa uygun olmayan oyun adresi oyun menüsüne düşer', () => {
    const baby = createProfile({ name: 'C', avatar: '👶', ageGroup: '0-3' });
    expect(guardRoute({ name: 'game', gameId: 'kalin' }, [baby], baby.id).route).toEqual({ name: 'home' });
    expect(guardRoute({ name: 'game', gameId: 'kesfet' }, [baby], baby.id).route).toEqual({ name: 'game', gameId: 'kesfet' });
  });
});
