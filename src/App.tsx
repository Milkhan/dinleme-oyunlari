import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import {
  STORAGE_KEY,
  applyHomeProgramToProfile,
  loadProfiles,
  recordDinleOutcome,
  recordRoundOutcome,
  saveProfiles,
} from '@/engine/storage';
import { DINLE_MAX_LEVEL } from '@/engine/dinleVeYap';
import { GAME_CATALOG } from '@/data/activities';
import { decodeHomeProgram } from '@/engine/homeProgram';
import { loadVoiceSettings, saveVoiceSettings, stopAllAudio, type VoiceSettings } from '@/audio/audioEngine';
import type { DinleMode, GameId, HomeProgram, HomeProgramItem, Profile } from '@/types/game';
import { guardRoute, parsePath, readNavState, routePath, type NavState, type Route } from '@/router';
import { bumpProgramProgress, clearProgramProgress } from '@/state/programProgress';
import { applyPwaUpdate, dismissPwa, subscribePwa, type PwaState } from '@/state/pwa';
import { Modal, Toast, cx, useToast, type RoundOutcome } from '@/components/common';
import { ProfileScreen } from '@/components/ProfileScreen';
import { HomeMenu, type MenuTool } from '@/components/HomeMenu';
import { SingleChoiceGame, type SingleChoiceGameId } from '@/components/SingleChoiceGame';
import { MemoryGame } from '@/components/MemoryGame';
import { DinleVeYapGame } from '@/components/DinleVeYapGame';
import { KategoriKesfetScreen, KesfetScreen } from '@/components/ExploreScreens';
import { Ling6Screen } from '@/components/Ling6Screen';
import { VoiceStudioScreen } from '@/components/VoiceStudioScreen';
import { HomeProgramModal, ProgramPreview } from '@/components/HomeProgramModal';
import { SummaryScreen } from '@/components/SummaryScreen';
import { MethodologyScreen } from '@/components/MethodologyScreen';
import { LandingScreen } from '@/components/LandingScreen';

const ACTIVE_KEY = 'dbo_active_profile_v1';

function readActiveId(profiles: Profile[]): string | null {
  try {
    const id = localStorage.getItem(ACTIVE_KEY);
    return id && profiles.some((p) => p.id === id) ? id : null;
  } catch {
    return null;
  }
}

function hasProgramHash(): boolean {
  return typeof window !== 'undefined' && window.location.hash.startsWith('#program=');
}

/** Ana ekrana eklenmiş (kurulu) uygulama olarak mı açıldı? */
function isStandaloneApp(): boolean {
  try {
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

/**
 * İlk ekran adresten okunur (/oyunlar, /oyun/kalin, /ozet ...). Yenilemede aynı ekran açılır.
 * Kök adres (/) paylaşılan program bağlantısıyla ya da kurulu uygulama olarak açıldıysa
 * doğrudan oyun menüsüne gider; tanınmayan adres tanıtım sayfasına düşer.
 */
function initialRoute(): Route {
  const parsed: Route = parsePath(window.location.pathname) ?? { name: 'landing' };
  if (parsed.name === 'landing' && (hasProgramHash() || isStandaloneApp())) return { name: 'home' };
  return parsed;
}

/** Adresteki #bölüme kaydırır (yapışkan bar payı CSS scroll-margin-top ile). Hedef yoksa false. */
function scrollToHash(hash: string, smooth: boolean): boolean {
  let id = hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // ham değer kullanılır
  }
  const el = id ? document.getElementById(id) : null;
  if (!el) return false;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  el.scrollIntoView({ behavior: smooth && !reduce ? 'smooth' : 'auto', block: 'start' });
  return true;
}

function persistActiveId(id: string | null) {
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // ignore
  }
}

/** "Kaldığın yerden devam et" için son kullanılan kişi: kayıtlı etkin kişi, yoksa en son oynayan */
function pickResumeProfile(profiles: Profile[], activeId: string | null): Profile | null {
  if (profiles.length === 0) return null;
  const active = activeId ? profiles.find((p) => p.id === activeId) : undefined;
  if (active) return active;
  const played = profiles.filter((p) => p.lastPlayedAt);
  if (played.length === 0) return null;
  return played.reduce((best, p) => ((p.lastPlayedAt ?? '') > (best.lastPlayedAt ?? '') ? p : best));
}

export default function App() {
  const [profiles, setProfilesState] = useState<Profile[]>(() => loadProfiles());
  const profilesRef = useRef(profiles);
  // Açılış: adres + kayıtlı aktif kişi birlikte çözülür (kişi yoksa ilk kayıtlı kişi seçilir)
  const [boot] = useState(() => {
    const stored = readActiveId(profilesRef.current);
    const g = guardRoute(initialRoute(), profilesRef.current, stored);
    if (g.activeId && g.activeId !== stored) persistActiveId(g.activeId);
    return g;
  });
  const [activeId, setActiveIdState] = useState<string | null>(boot.activeId);
  const activeIdRef = useRef(activeId);
  const [route, setRoute] = useState<Route>(boot.route);
  const routeRef = useRef(route);
  const [voice, setVoice] = useState<VoiceSettings>(() => loadVoiceSettings());
  const [programOpen, setProgramOpen] = useState(false);
  const [pendingProgram, setPendingProgram] = useState<HomeProgram | null>(null);
  const [pendingTarget, setPendingTarget] = useState<string | null>(null);
  const [pwa, setPwa] = useState<PwaState>({ needRefresh: false, offlineReady: false });
  const [toast, showToast] = useToast();

  /* ----------------------------- Kalıcı durum ----------------------------- */

  const commit = useCallback(
    (next: Profile[]) => {
      profilesRef.current = next;
      setProfilesState(next);
      try {
        saveProfiles(next);
      } catch {
        showToast('Cihaz depolama alanı dolu; yedek indirip eski kayıtları temizleyin.', 4200);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const setActiveId = useCallback((id: string | null) => {
    activeIdRef.current = id;
    setActiveIdState(id);
    persistActiveId(id);
  }, []);

  /* ----------------------------- Adres yönlendirme ----------------------------- */

  /** Ekranı değiştirir ve adres çubuğunu günceller (geçmişe ekler ya da yerine yazar). */
  const navigate = useCallback(
    (to: Route, opts?: { replace?: boolean }) => {
      const g = guardRoute(to, profilesRef.current, activeIdRef.current);
      if (g.activeId !== activeIdRef.current) setActiveId(g.activeId);
      const path = routePath(g.route);
      const samePath = path === window.location.pathname;
      if (!samePath) stopAllAudio();
      const cur = readNavState();
      try {
        if (opts?.replace || samePath) {
          const st: NavState = { dbo: 1, idx: cur?.idx ?? 0, prev: cur?.prev ?? null };
          window.history.replaceState(st, '', path + (samePath ? window.location.search : ''));
        } else {
          const st: NavState = { dbo: 1, idx: (cur?.idx ?? 0) + 1, prev: window.location.pathname };
          window.history.pushState(st, '', path);
        }
      } catch {
        // geçmiş API'si kullanılamıyorsa yalnız ekran değişir
      }
      routeRef.current = g.route;
      setRoute(g.route);
    },
    [setActiveId]
  );

  /**
   * Uygulama içi "geri" düğmesi: bir önceki kayıt hedef ekransa tarayıcı geçmişinde geri gider
   * (Geri/İleri tuşlarıyla tutarlı kalır); değilse hedefe yeni kayıtla gider.
   */
  const goBackTo = useCallback(
    (target: Route) => {
      const st = readNavState();
      const g = guardRoute(target, profilesRef.current, activeIdRef.current);
      if (st && st.idx > 0 && st.prev === routePath(g.route)) {
        stopAllAudio();
        window.history.back();
      } else {
        navigate(g.route);
      }
    },
    [navigate]
  );

  /** Uygulama içinden gelindiyse bir önceki ekrana döner; adres doğrudan açıldıysa yedek ekrana gider. */
  const goBack = useCallback(
    (fallback: Route) => {
      const st = readNavState();
      if (st && st.idx > 0 && st.prev) {
        stopAllAudio();
        window.history.back();
      } else {
        navigate(fallback);
      }
    },
    [navigate]
  );

  // İlk açılışta adresi çözülmüş ekranla eşitle (ör. /oyun/xyz → /oyunlar); #program= korunur
  useLayoutEffect(() => {
    // Ekran değişiminde kaydırmayı uygulama yönetir (yeni ekran başta, #bölüm varsa bölümde)
    try {
      if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    } catch {
      // ignore
    }
    const path = routePath(routeRef.current);
    const cur = readNavState();
    const st: NavState = cur ?? { dbo: 1, idx: 0, prev: null };
    if (!cur || window.location.pathname !== path) {
      try {
        window.history.replaceState(st, '', path + window.location.search + window.location.hash);
      } catch {
        // ignore
      }
    }
  }, []);

  /*
   * Sayfa içi bölüm bağlantıları (#ozellikler, #iletisim, Metodoloji içindekiler):
   * geçmişe yeni kayıt eklemeden kaydırılır; böylece Geri tuşu ve uygulamadaki geri düğmesi
   * bir önceki EKRANA döner. Hedefin yapışkan barın altında kalmaması CSS'teki
   * scroll-margin-top (ölçülen bar yüksekliği + pay) ile sağlanır.
   */
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a) return;
      const hash = a.getAttribute('href') ?? '';
      if (hash.length < 2 || hash.startsWith('#program=')) return;
      if (!scrollToHash(hash, true)) return;
      e.preventDefault();
      try {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + hash);
      } catch {
        // ignore
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  // Tarayıcı Geri/İleri
  useEffect(() => {
    const onPop = () => {
      const parsed = parsePath(window.location.pathname) ?? { name: 'landing' as const };
      const g = guardRoute(parsed, profilesRef.current, activeIdRef.current);
      if (g.activeId !== activeIdRef.current) setActiveId(g.activeId);
      const path = routePath(g.route);
      if (path !== window.location.pathname) {
        try {
          window.history.replaceState(window.history.state, '', path + window.location.search + window.location.hash);
        } catch {
          // ignore
        }
      }
      if (path !== routePath(routeRef.current)) {
        stopAllAudio();
        setProgramOpen(false);
        routeRef.current = g.route;
        setRoute(g.route);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [setActiveId]);

  // Çoklu sekme eşitlemesi (P0-03): başka sekmede yapılan profil değişikliklerini anında yansıt
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const latest = loadProfiles();
        profilesRef.current = latest;
        setProfilesState(latest);
      } else if (e.key === ACTIVE_KEY) {
        const nextActive = readActiveId(profilesRef.current);
        activeIdRef.current = nextActive;
        setActiveIdState(nextActive);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /**
   * Çoklu sekme güvenli tekil profil güncellemesi (P0-03):
   * Diske yazmadan önce güncel localStorage listesini okuyup yalnız hedef profili günceller;
   * başka sekmede oluşturulan kişiyi silmez, silinen kişiyi geri getirmez.
   */
  const updateProfileById = useCallback(
    (id: string, fn: (p: Profile) => Profile) => {
      const fresh = loadProfiles();
      const source = fresh.length > 0 || profilesRef.current.length === 0 ? fresh : profilesRef.current;
      if (!source.some((p) => p.id === id)) return;
      commit(source.map((p) => (p.id === id ? fn(p) : p)));
    },
    [commit]
  );

  const updateActive = useCallback(
    (fn: (p: Profile) => Profile) => {
      const id = activeIdRef.current;
      if (id) updateProfileById(id, fn);
    },
    [updateProfileById]
  );

  const recordRound = useCallback(
    (gameId: GameId, outcome: RoundOutcome): boolean => {
      const id = activeIdRef.current;
      const fresh = loadProfiles();
      const source = fresh.length > 0 ? fresh : profilesRef.current;
      const p = source.find((x) => x.id === id);
      if (!p) return false;
      const playedLevel = p.levels[gameId] ?? 1;
      const { updated, leveledUp } = recordRoundOutcome(p, gameId, outcome);
      commit(source.map((x) => (x.id === p.id ? updated : x)));
      if (p.activeProgram) {
        for (const it of p.activeProgram.items) {
          if (it.gameId !== gameId) continue;
          if (GAME_CATALOG[gameId].maxLevel > 1 && it.level !== playedLevel) continue;
          if (gameId === 'ses' && it.pairKey && it.pairKey !== p.prefs.confusablePair) continue;
          bumpProgramProgress(p.id, p.activeProgram.id, it.itemId ?? it.gameId, it.gameId);
        }
      }
      return leveledUp;
    },
    [commit]
  );

  const recordDinle = useCallback(
    (mode: DinleMode, outcome: RoundOutcome): boolean => {
      const id = activeIdRef.current;
      const fresh = loadProfiles();
      const source = fresh.length > 0 ? fresh : profilesRef.current;
      const p = source.find((x) => x.id === id);
      if (!p) return false;
      const playedLevel = p.dinleProgress[mode].level;
      const { updated, leveledUp } = recordDinleOutcome(p, mode, outcome);
      commit(source.map((x) => (x.id === p.id ? updated : x)));
      if (p.activeProgram) {
        for (const it of p.activeProgram.items) {
          if (it.gameId !== 'dinle') continue;
          if (it.mode && it.mode !== mode) continue;
          if (it.level !== playedLevel) continue;
          bumpProgramProgress(p.id, p.activeProgram.id, it.itemId ?? it.gameId, it.gameId);
        }
      }
      return leveledUp;
    },
    [commit]
  );

  /* ----------------------------- #program=... yakalama ----------------------------- */

  useEffect(() => {
    const check = () => {
      const h = window.location.hash;
      if (!h.startsWith('#program=')) return;
      try {
        const prog = decodeHomeProgram(h);
        setPendingProgram(prog);
        setPendingTarget(activeIdRef.current ?? profilesRef.current[0]?.id ?? null);
        // Tanıtım sayfası açıkken gelen program bağlantısı uygulamanın içe aktarma akışına geçer
        if (routeRef.current.name === 'landing') navigate({ name: 'home' }, { replace: true });
      } catch {
        showToast('Ev programı linki çözülemedi.', 3600);
      }
      try {
        // Yalnız #program= kısmı silinir; geçmiş kaydı (adım/önceki yol) korunur
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      } catch {
        // ignore
      }
    };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => subscribePwa(setPwa), []);

  // Ekran (adres yolu) değişince sayfa başına dönülür; adreste #bölüm varsa (ör. /#iletisim
  // ile açılış ya da Geri ile dönüş) içerik çizildikten sonra o bölüme gidilir.
  const currentPath = routePath(route);
  useEffect(() => {
    const h = window.location.hash;
    if (h.length > 1 && !h.startsWith('#program=')) {
      const raf = requestAnimationFrame(() => {
        if (!scrollToHash(h, false)) window.scrollTo({ top: 0 });
      });
      return () => cancelAnimationFrame(raf);
    }
    window.scrollTo({ top: 0 });
    return undefined;
  }, [currentPath]);

  /* ----------------------------- Gezinme ----------------------------- */

  // Çizilen ekran her zaman koşulları sağlanmış ekrandır (kişi seçili, oyun yaşa uygun)
  const guarded = guardRoute(route, profiles, activeId);
  const view = guarded.route;
  const profile = profiles.find((p) => p.id === guarded.activeId) ?? null;

  // Güvenlik ağı: kişi silinir ya da yaş grubu değişirse adres ve kayıtlı kişi düzeltilir
  useEffect(() => {
    const g = guardRoute(route, profiles, activeId);
    if (g.activeId !== activeId || routePath(g.route) !== routePath(route)) navigate(g.route, { replace: true });
  }, [route, profiles, activeId, navigate]);

  const goHome = useCallback(() => goBackTo({ name: 'home' }), [goBackTo]);

  const onTool = (tool: MenuTool) => {
    switch (tool) {
      case 'ling6':
        navigate({ name: 'ling6' });
        break;
      case 'voice':
        navigate({ name: 'voice', tab: 'ayar' });
        break;
      case 'studio':
        navigate({ name: 'voice', tab: 'studyo' });
        break;
      case 'program':
        setProgramOpen(true);
        break;
      case 'summary':
        navigate({ name: 'summary' });
        break;
      case 'method':
        navigate({ name: 'method' });
        break;
    }
  };

  const applyProgram = (profileId: string, program: HomeProgram) => {
    const existing = profilesRef.current.find((p) => p.id === profileId)?.activeProgram;
    if (existing && existing.id !== program.id) {
      clearProgramProgress(profileId, existing.id);
    }
    updateProfileById(profileId, (p) => applyHomeProgramToProfile(p, program));
    setActiveId(profileId);
    navigate({ name: 'home' });
    showToast(`“${program.title}” programı yüklendi`);
  };

  const playFromMenu = (gameId: GameId, item?: HomeProgramItem) => {
    if (item) {
      if (gameId === 'dinle') {
        const mode: DinleMode = item.mode === 'bahce' ? 'bahce' : 'koy';
        const lvl = Math.max(1, Math.min(DINLE_MAX_LEVEL[mode], item.level));
        updateActive((p) => ({
          ...p,
          prefs: { ...p.prefs, dinleMode: mode },
          levels: { ...p.levels, dinle: lvl },
          dinleProgress: {
            ...p.dinleProgress,
            [mode]: { ...p.dinleProgress[mode], level: lvl },
          },
        }));
      } else {
        const maxL = GAME_CATALOG[gameId].maxLevel;
        const lvl = Math.max(1, Math.min(maxL, item.level));
        updateActive((p) => ({
          ...p,
          levels: { ...p.levels, [gameId]: lvl },
          prefs:
            gameId === 'ses' && item.pairKey
              ? { ...p.prefs, confusablePair: item.pairKey }
              : p.prefs,
        }));
      }
    }
    navigate({ name: 'game', gameId });
  };

  const changeVoice = (next: VoiceSettings) => {
    setVoice(next);
    try {
      saveVoiceSettings(next);
    } catch {
      // ignore
    }
  };

  /* ----------------------------- Ekranlar ----------------------------- */

  let content: ReactNode = null;

  if (view.name === 'landing') {
    content = (
      <LandingScreen
        resumeProfile={pickResumeProfile(profiles, activeId)}
        onOpenApp={() => navigate({ name: 'profiles' })}
        onResume={(id) => {
          setActiveId(id);
          navigate({ name: 'home' });
        }}
        onOpenMethodology={() => navigate({ name: 'method' })}
      />
    );
  } else if (view.name === 'method') {
    content = <MethodologyScreen onBack={() => goBack({ name: 'landing' })} />;
  } else if (view.name === 'voice') {
    content = (
      <VoiceStudioScreen
        settings={voice}
        onChange={changeVoice}
        tab={view.tab}
        onTabChange={(tab) => navigate({ name: 'voice', tab }, { replace: true })}
        onBack={() => goBackTo(profile ? { name: 'home' } : { name: 'profiles' })}
      />
    );
  } else if (view.name === 'profiles' || !profile) {
    content = (
      <ProfileScreen
        profiles={profiles}
        voice={voice}
        pendingProgramTitle={profiles.length === 0 ? pendingProgram?.title ?? null : null}
        onSelect={(id) => {
          setActiveId(id);
          navigate({ name: 'home' });
        }}
        onCreate={(p) => {
          const fresh = loadProfiles();
          commit([...fresh, p]);
          if (pendingProgram) {
            setPendingTarget(p.id);
          } else {
            setActiveId(p.id);
            navigate({ name: 'home' });
          }
        }}
        onUpdate={(p) => updateProfileById(p.id, () => p)}
        onDelete={(id) => {
          const fresh = loadProfiles();
          const target = fresh.find((x) => x.id === id);
          if (target?.activeProgram) clearProgramProgress(id, target.activeProgram.id);
          commit(fresh.filter((p) => p.id !== id));
          if (activeIdRef.current === id) setActiveId(null);
        }}
        onImport={(list) => {
          const fresh = loadProfiles();
          const byId = new Map(fresh.map((p) => [p.id, p]));
          for (const p of list) byId.set(p.id, p);
          commit(Array.from(byId.values()));
        }}
        onOpenMethodology={() => navigate({ name: 'method' })}
        onBackToLanding={() => navigate({ name: 'landing' })}
      />
    );
  } else if (view.name === 'home') {
    content = (
      <HomeMenu
        profile={profile}
        onPlay={playFromMenu}
        onTool={onTool}
        onSwitchProfile={() => navigate({ name: 'profiles' })}
        onBackToLanding={() => navigate({ name: 'landing' })}
      />
    );
  } else if (view.name === 'ling6') {
    content = <Ling6Screen profile={profile} onBack={goHome} onUpdateProfile={updateActive} />;
  } else if (view.name === 'summary') {
    content = <SummaryScreen profile={profile} onBack={goHome} />;
  } else if (view.name === 'game') {
    const gameId = view.gameId;
    const bridge = { profile, onBack: goHome, onRecord: recordRound, onRecordDinle: recordDinle, onUpdateProfile: updateActive };
    if (gameId === 'kesfet') {
      content = <KesfetScreen key={gameId} voice={voice} onBack={goHome} />;
    } else if (gameId === 'ktgt') {
      content = <KategoriKesfetScreen key={gameId} profile={profile} voice={voice} onBack={goHome} onUpdateProfile={updateActive} />;
    } else if (gameId === 'bellek') {
      content = <MemoryGame key={gameId} {...bridge} voice={voice} />;
    } else if (gameId === 'dinle') {
      content = <DinleVeYapGame key={gameId} {...bridge} voice={voice} />;
    } else {
      content = <SingleChoiceGame key={gameId} {...bridge} gameId={gameId as SingleChoiceGameId} voice={voice} />;
    }
  }

  return (
    <div className={cx('app', view.name === 'game' && 'app--game')}>
      {content}

      {programOpen && profile ? (
        <HomeProgramModal
          profile={profile}
          onClose={() => setProgramOpen(false)}
          onApply={(prog) => {
            setProgramOpen(false);
            applyProgram(profile.id, prog);
          }}
          onRemove={() => {
            if (profile.activeProgram) clearProgramProgress(profile.id, profile.activeProgram.id);
            updateActive((p) => ({ ...p, activeProgram: null }));
            setProgramOpen(false);
            showToast('Ev programı kaldırıldı');
          }}
        />
      ) : null}

      {pendingProgram && profiles.length > 0 ? (
        <Modal title="Ev programı bulundu" onClose={() => setPendingProgram(null)}>
          <p className="muted small">Uzmanınızın paylaştığı program aşağıda. Hangi kişiye yüklensin?</p>
          <ProgramPreview program={pendingProgram} />
          <div className="pick-list" role="radiogroup" aria-label="Kişi">
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={pendingTarget === p.id}
                className={cx('pick', pendingTarget === p.id && 'is-active')}
                onClick={() => setPendingTarget(p.id)}
              >
                <span className="pick__avatar" aria-hidden>
                  {p.avatar}
                </span>
                <span>{p.name}</span>
                <span className="muted small">{p.ageGroup} yaş</span>
              </button>
            ))}
          </div>
          {pendingTarget && profiles.find((p) => p.id === pendingTarget)?.ageGroup !== pendingProgram.ageGroup ? (
            <p className="callout callout--warn">
              Program {pendingProgram.ageGroup} yaş için hazırlanmış; yüklenince bu kişinin yaş grubu da {pendingProgram.ageGroup} olarak
              güncellenir.
            </p>
          ) : null}
          <div className="btn-row btn-row--end">
            <button type="button" className="btn btn--ghost" onClick={() => setPendingProgram(null)}>
              Vazgeç
            </button>
            <button
              type="button"
              className="btn btn--primary"
              disabled={!pendingTarget}
              onClick={() => {
                if (!pendingTarget) return;
                applyProgram(pendingTarget, pendingProgram);
                setPendingProgram(null);
              }}
            >
              Programı yükle
            </button>
          </div>
        </Modal>
      ) : null}

      {pwa.needRefresh || pwa.offlineReady ? (
        <div className="update-bar" role="status">
          {pwa.needRefresh ? <RefreshCw size={18} aria-hidden /> : <WifiOff size={18} aria-hidden />}
          <span>{pwa.needRefresh ? 'Yeni sürüm hazır.' : 'Uygulama çevrimdışı da çalışabilir.'}</span>
          {pwa.needRefresh ? (
            <button type="button" className="btn btn--sun btn--sm" onClick={applyPwaUpdate}>
              Yenile
            </button>
          ) : null}
          <button type="button" className="btn btn--ghost btn--sm btn--on-dark" onClick={dismissPwa}>
            Kapat
          </button>
        </div>
      ) : null}

      <Toast message={toast} />
    </div>
  );
}
