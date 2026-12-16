import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import {
  applyHomeProgramToProfile,
  loadProfiles,
  recordRoundOutcome,
  saveProfiles,
} from '@/engine/storage';
import { decodeHomeProgram } from '@/engine/homeProgram';
import { loadVoiceSettings, saveVoiceSettings, stopAllAudio, type VoiceSettings } from '@/audio/audioEngine';
import { GAME_CATALOG } from '@/data/activities';
import type { GameId, HomeProgram, Profile } from '@/types/game';
import { bumpProgramProgress } from '@/state/programProgress';
import { applyPwaUpdate, dismissPwa, subscribePwa, type PwaState } from '@/state/pwa';
import { Modal, Toast, cx, useToast, type RoundOutcome } from '@/components/common';
import { ProfileScreen } from '@/components/ProfileScreen';
import { HomeMenu, type MenuTool } from '@/components/HomeMenu';
import { SingleChoiceGame, type SingleChoiceGameId } from '@/components/SingleChoiceGame';
import { MemoryGame } from '@/components/MemoryGame';
import { DinleVeYapGame } from '@/components/DinleVeYapGame';
import { KategoriKesfetScreen, KesfetScreen } from '@/components/ExploreScreens';
import { Ling6Screen } from '@/components/Ling6Screen';
import { VoiceStudioScreen, type VoiceTab } from '@/components/VoiceStudioScreen';
import { HomeProgramModal, ProgramPreview } from '@/components/HomeProgramModal';
import { SummaryScreen } from '@/components/SummaryScreen';
import { MethodologyScreen } from '@/components/MethodologyScreen';
import { LandingScreen } from '@/components/LandingScreen';

type Screen =
  | { name: 'landing' }
  | { name: 'profiles' }
  | { name: 'home' }
  | { name: 'game'; gameId: GameId }
  | { name: 'ling6' }
  | { name: 'voice'; tab: VoiceTab }
  | { name: 'summary' }
  | { name: 'method'; from: 'landing' | 'profiles' | 'home' };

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

/** İlk ekran: paylaşılan program bağlantısı ve kurulu uygulama doğrudan uygulamaya, diğer her açılış tanıtım sayfasına */
function initialScreen(activeId: string | null): Screen {
  if (hasProgramHash() || isStandaloneApp()) return activeId ? { name: 'home' } : { name: 'profiles' };
  return { name: 'landing' };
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
  const [activeId, setActiveIdState] = useState<string | null>(() => readActiveId(profilesRef.current));
  const activeIdRef = useRef(activeId);
  const [screen, setScreen] = useState<Screen>(() => initialScreen(activeIdRef.current));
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
    try {
      if (id) localStorage.setItem(ACTIVE_KEY, id);
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const updateProfileById = useCallback(
    (id: string, fn: (p: Profile) => Profile) => {
      commit(profilesRef.current.map((p) => (p.id === id ? fn(p) : p)));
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
      const p = profilesRef.current.find((x) => x.id === id);
      if (!p) return false;
      const { updated, leveledUp } = recordRoundOutcome(p, gameId, outcome);
      commit(profilesRef.current.map((x) => (x.id === p.id ? updated : x)));
      if (p.activeProgram && p.activeProgram.items.some((it) => it.gameId === gameId)) {
        bumpProgramProgress(p.id, p.activeProgram.id, gameId);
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
        setScreen((s) => (s.name === 'landing' ? { name: 'profiles' } : s));
      } catch {
        showToast('Ev programı linki çözülemedi.', 3600);
      }
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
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

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  /* ----------------------------- Gezinme ----------------------------- */

  const profile = profiles.find((p) => p.id === activeId) ?? null;

  const goHome = useCallback(() => {
    stopAllAudio();
    setScreen({ name: 'home' });
  }, []);

  const onTool = (tool: MenuTool) => {
    switch (tool) {
      case 'ling6':
        setScreen({ name: 'ling6' });
        break;
      case 'voice':
        setScreen({ name: 'voice', tab: 'ayar' });
        break;
      case 'studio':
        setScreen({ name: 'voice', tab: 'studyo' });
        break;
      case 'program':
        setProgramOpen(true);
        break;
      case 'summary':
        setScreen({ name: 'summary' });
        break;
      case 'method':
        setScreen({ name: 'method', from: 'home' });
        break;
    }
  };

  const applyProgram = (profileId: string, program: HomeProgram) => {
    updateProfileById(profileId, (p) => applyHomeProgramToProfile(p, program));
    setActiveId(profileId);
    setScreen({ name: 'home' });
    showToast(`“${program.title}” programı yüklendi`);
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

  if (screen.name === 'landing') {
    content = (
      <LandingScreen
        resumeProfile={pickResumeProfile(profiles, activeId)}
        onOpenApp={() => setScreen({ name: 'profiles' })}
        onResume={(id) => {
          setActiveId(id);
          setScreen({ name: 'home' });
        }}
        onOpenMethodology={() => setScreen({ name: 'method', from: 'landing' })}
      />
    );
  } else if (screen.name === 'method') {
    const back: Screen =
      screen.from === 'landing' ? { name: 'landing' } : screen.from === 'home' && profile ? { name: 'home' } : { name: 'profiles' };
    content = <MethodologyScreen onBack={() => setScreen(back)} />;
  } else if (screen.name === 'voice') {
    content = (
      <VoiceStudioScreen
        key={screen.tab}
        settings={voice}
        onChange={changeVoice}
        initialTab={screen.tab}
        onBack={() => setScreen(profile ? { name: 'home' } : { name: 'profiles' })}
      />
    );
  } else if (screen.name === 'profiles' || !profile) {
    content = (
      <ProfileScreen
        profiles={profiles}
        voice={voice}
        pendingProgramTitle={profiles.length === 0 ? pendingProgram?.title ?? null : null}
        onSelect={(id) => {
          setActiveId(id);
          setScreen({ name: 'home' });
        }}
        onCreate={(p) => {
          commit([...profilesRef.current, p]);
          if (pendingProgram) {
            setPendingTarget(p.id);
          } else {
            setActiveId(p.id);
            setScreen({ name: 'home' });
          }
        }}
        onUpdate={(p) => updateProfileById(p.id, () => p)}
        onDelete={(id) => {
          commit(profilesRef.current.filter((p) => p.id !== id));
          if (activeIdRef.current === id) setActiveId(null);
        }}
        onImport={(list) => {
          const byId = new Map(profilesRef.current.map((p) => [p.id, p]));
          for (const p of list) byId.set(p.id, p);
          commit(Array.from(byId.values()));
        }}
        onOpenMethodology={() => setScreen({ name: 'method', from: 'profiles' })}
        onBackToLanding={() => setScreen({ name: 'landing' })}
      />
    );
  } else if (screen.name === 'home') {
    content = (
      <HomeMenu
        profile={profile}
        onPlay={(gameId) => setScreen({ name: 'game', gameId })}
        onTool={onTool}
        onSwitchProfile={() => setScreen({ name: 'profiles' })}
        onBackToLanding={() => setScreen({ name: 'landing' })}
      />
    );
  } else if (screen.name === 'ling6') {
    content = <Ling6Screen profile={profile} onBack={goHome} onUpdateProfile={updateActive} />;
  } else if (screen.name === 'summary') {
    content = <SummaryScreen profile={profile} onBack={goHome} />;
  } else if (screen.name === 'game') {
    const gameId = screen.gameId;
    const bridge = { profile, onBack: goHome, onRecord: recordRound, onUpdateProfile: updateActive };
    if (!GAME_CATALOG[gameId].ageGroups.includes(profile.ageGroup)) {
      content = (
        <HomeMenu profile={profile} onPlay={(id) => setScreen({ name: 'game', gameId: id })} onTool={onTool} onSwitchProfile={() => setScreen({ name: 'profiles' })} onBackToLanding={() => setScreen({ name: 'landing' })} />
      );
    } else if (gameId === 'kesfet') {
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
    <div className={cx('app', screen.name === 'game' && 'app--game')}>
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
