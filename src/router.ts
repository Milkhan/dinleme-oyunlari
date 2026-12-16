/**
 * Tarayıcı adresi ↔ ekran eşlemesi (History API).
 *
 * Her ekranın kendi gerçek adresi vardır; sayfa yenilendiğinde (F5) ya da adres
 * paylaşıldığında aynı ekran açılır. Cloudflare `not_found_handling:
 * single-page-application` bütün yollar için index.html döndürür.
 */
import type { MouseEvent } from 'react';
import { GAME_CATALOG } from '@/data/activities';
import type { GameId, Profile } from '@/types/game';

export type VoiceTab = 'ayar' | 'studyo';

export type Route =
  | { name: 'landing' }
  | { name: 'profiles' }
  | { name: 'home' }
  | { name: 'game'; gameId: GameId }
  | { name: 'ling6' }
  | { name: 'voice'; tab: VoiceTab }
  | { name: 'summary' }
  | { name: 'method' };

/** Bu yollardaki ekranlar seçili bir kişi olmadan açılamaz */
const NEEDS_PROFILE: ReadonlySet<Route['name']> = new Set<Route['name']>(['home', 'game', 'ling6', 'summary']);

export function isGameId(value: string): value is GameId {
  return Object.prototype.hasOwnProperty.call(GAME_CATALOG, value);
}

export function routePath(route: Route): string {
  switch (route.name) {
    case 'landing':
      return '/';
    case 'profiles':
      return '/kisiler';
    case 'home':
      return '/oyunlar';
    case 'game':
      return `/oyun/${route.gameId}`;
    case 'ling6':
      return '/ling6';
    case 'voice':
      return route.tab === 'studyo' ? '/kayit-studyosu' : '/ses-ayari';
    case 'summary':
      return '/ozet';
    case 'method':
      return '/metodoloji';
  }
}

/** Adres yolunu ekrana çevirir; tanınmayan yol için null döner. */
export function parsePath(pathname: string): Route | null {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // bozuk kodlama: ham yol kullanılır
  }
  path = path.replace(/\/{2,}/g, '/');
  if (path.length > 1) path = path.replace(/\/+$/, '');
  const lower = path.toLowerCase();

  switch (lower) {
    case '/':
    case '':
    case '/index.html':
      return { name: 'landing' };
    case '/kisiler':
      return { name: 'profiles' };
    case '/oyunlar':
      return { name: 'home' };
    case '/ling6':
      return { name: 'ling6' };
    case '/ses-ayari':
      return { name: 'voice', tab: 'ayar' };
    case '/kayit-studyosu':
      return { name: 'voice', tab: 'studyo' };
    case '/ozet':
      return { name: 'summary' };
    case '/metodoloji':
      return { name: 'method' };
  }

  const game = /^\/oyun\/([^/]+)$/.exec(lower);
  if (game) {
    // Geçersiz oyun adı oyun menüsüne düşer
    return isGameId(game[1]) ? { name: 'game', gameId: game[1] } : { name: 'home' };
  }
  if (lower === '/oyun') return { name: 'home' };
  return null;
}

export interface GuardResult {
  route: Route;
  activeId: string | null;
}

/**
 * Ekranın açılabilmesi için gereken koşulları uygular:
 * - kişi gerektiren ekranda seçili kişi yoksa ilk kayıtlı kişi seçilir;
 * - hiç kişi yoksa kişi seçimine gidilir;
 * - oyun kişinin yaş grubuna uygun değilse oyun menüsüne gidilir.
 */
export function guardRoute(route: Route, profiles: Profile[], activeId: string | null): GuardResult {
  if (!NEEDS_PROFILE.has(route.name)) return { route, activeId };
  const active = (activeId && profiles.find((p) => p.id === activeId)) || profiles[0] || null;
  if (!active) return { route: { name: 'profiles' }, activeId: null };
  if (route.name === 'game' && !GAME_CATALOG[route.gameId].ageGroups.includes(active.ageGroup)) {
    return { route: { name: 'home' }, activeId: active.id };
  }
  return { route, activeId: active.id };
}

/* ----------------------------- Geçmiş kaydı ----------------------------- */

/** Uygulamanın her geçmiş kaydına yazdığı bilgi: kaçıncı adım ve bir önceki yol */
export interface NavState {
  dbo: 1;
  idx: number;
  prev: string | null;
}

export function readNavState(): NavState | null {
  const s = window.history.state as Partial<NavState> | null;
  return s && s.dbo === 1 && typeof s.idx === 'number' ? (s as NavState) : null;
}

/**
 * Bağlantı tıklamasını uygulama içi gezinmeye çevirir. Ctrl/Cmd/orta tık ile
 * yeni sekmede açma gibi tarayıcı davranışları korunur.
 */
export function linkProps(href: string, onNavigate: () => void) {
  return {
    href,
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      onNavigate();
    },
  };
}
