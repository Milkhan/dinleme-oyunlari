import { useCallback, useEffect, useRef, useState } from 'react';
import { ListMusic, Square } from 'lucide-react';
import { BABY_ANIMALS, BABY_EVERYDAY, type BabySoundItem } from '@/data/phonology';
import { CATEGORIES, GAME_CATALOG } from '@/data/activities';
import { playEverydayEffect, speakText, stopAllAudio, type VoiceSettings } from '@/audio/audioEngine';
import type { CategoryKey, Profile } from '@/types/game';
import { ChipGroup, GameShell, capitalizeTr, cx, useTimerRegistry } from '@/components/common';
import { ItemVisual } from '@/components/ItemVisual';

/* ================================================================== */
/* 0–3 yaş: Sesleri keşfet (17 öğe)                                     */
/* ================================================================== */

export function KesfetScreen(props: { voice: VoiceSettings; onBack: () => void }) {
  const meta = GAME_CATALOG.kesfet;
  const timers = useTimerRegistry();
  const voiceRef = useRef(props.voice);
  voiceRef.current = props.voice;
  const [active, setActive] = useState<{ id: string; n: number } | null>(null);
  const nRef = useRef(0);

  const onTap = (item: BabySoundItem, kind: 'animal' | 'everyday') => {
    timers.clearAll();
    stopAllAudio();
    nRef.current += 1;
    setActive({ id: `${kind}-${item.id}`, n: nRef.current });
    if (kind === 'animal') {
      // Hayvan: yalnız yansıma sözcüğü
      void speakText(item.onomatopoeia, voiceRef.current);
    } else {
      // Günlük nesne: önce sentetik efekt, sonra yansıma sözcüğü
      playEverydayEffect(item.id);
      timers.schedule(() => void speakText(item.onomatopoeia, voiceRef.current), item.effectDelayMs ?? 1000);
    }
    timers.schedule(() => setActive(null), (kind === 'everyday' ? item.effectDelayMs ?? 1000 : 0) + 1800);
  };

  const renderItem = (item: BabySoundItem, kind: 'animal' | 'everyday') => {
    const key = `${kind}-${item.id}`;
    const isActive = active?.id === key;
    return (
      <button
        key={`${key}-${isActive ? active!.n : 0}`}
        type="button"
        className={cx('explore-card', isActive && 'is-playing')}
        onClick={() => onTap(item, kind)}
        aria-label={`${capitalizeTr(item.name)}: ${item.onomatopoeia}`}
      >
        <span className="explore-card__ripple" aria-hidden />
        <ItemVisual emoji={item.emoji} label={item.name} size="lg" framed={false} />
        <span className="explore-card__name">{capitalizeTr(item.name)}</span>
        <span className="explore-card__sound">{item.onomatopoeia}</span>
      </button>
    );
  };

  return (
    <GameShell title={meta.title} onBack={props.onBack} tip={meta.therapistTip} erberStages={meta.erberStages}>
      <div className="stage stage--wide">
        <div className="parent-note">
          <strong>Birlikte oynayın:</strong> Resme dokunun, sesi birlikte taklit edin ve çocuğun bakışını, gülümsemesini
          ya da sesle karşılık vermesini bekleyin. Puan tutulmaz.
        </div>
        <section className="explore-section" aria-labelledby="kesfet-hayvan">
          <h2 id="kesfet-hayvan" className="section-title">
            Hayvanlar
          </h2>
          <div className="explore-grid">{BABY_ANIMALS.map((a) => renderItem(a, 'animal'))}</div>
        </section>
        <section className="explore-section" aria-labelledby="kesfet-gunluk">
          <h2 id="kesfet-gunluk" className="section-title">
            Evdeki sesler
          </h2>
          <div className="explore-grid">{BABY_EVERYDAY.map((e) => renderItem(e, 'everyday'))}</div>
        </section>
      </div>
    </GameShell>
  );
}

/* ================================================================== */
/* 3–6 yaş: Kategorileri tanıyalım                                      */
/* ================================================================== */

const CAT_KEYS = Object.keys(CATEGORIES) as CategoryKey[];

export function KategoriKesfetScreen(props: {
  profile: Profile;
  voice: VoiceSettings;
  onBack: () => void;
  onUpdateProfile: (fn: (p: Profile) => Profile) => void;
}) {
  const meta = GAME_CATALOG.ktgt;
  const timers = useTimerRegistry();
  const voiceRef = useRef(props.voice);
  voiceRef.current = props.voice;
  const cat = props.profile.prefs.kategoriExplore;
  const def = CATEGORIES[cat];
  const [active, setActive] = useState<string | null>(null);
  const [playingAll, setPlayingAll] = useState(false);

  const say = useCallback(
    (text: string) => {
      void speakText(text, voiceRef.current);
    },
    []
  );

  // Kategori açılınca çoğul başlık okunur
  useEffect(() => {
    timers.clearAll();
    stopAllAudio();
    setPlayingAll(false);
    setActive(null);
    timers.schedule(() => say(CATEGORIES[cat].plural), 500);
    return () => {
      timers.clearAll();
      stopAllAudio();
    };
  }, [cat, say, timers]);

  const onItem = (name: string) => {
    timers.clearAll();
    stopAllAudio();
    setPlayingAll(false);
    setActive(name);
    say(name);
    timers.schedule(() => setActive(null), 1400);
  };

  const playAll = () => {
    timers.clearAll();
    stopAllAudio();
    if (playingAll) {
      setPlayingAll(false);
      setActive(null);
      return;
    }
    setPlayingAll(true);
    def.items.forEach((it, i) => {
      timers.schedule(() => {
        setActive(it.name);
        say(it.name);
      }, 300 + i * 1500);
    });
    timers.schedule(() => {
      setActive(null);
      setPlayingAll(false);
    }, 300 + def.items.length * 1500);
  };

  return (
    <GameShell title={meta.title} onBack={props.onBack} tip={meta.therapistTip} erberStages={meta.erberStages}>
      <div className="stage stage--wide">
        <ChipGroup
          label="Kategori"
          hideLabel
          value={cat}
          options={CAT_KEYS.map((k) => ({ value: k, label: `${CATEGORIES[k].emoji} ${capitalizeTr(CATEGORIES[k].plural)}` }))}
          onChange={(k) => props.onUpdateProfile((p) => ({ ...p, prefs: { ...p.prefs, kategoriExplore: k } }))}
        />
        <div className="cat-hero">
          <button type="button" className="cat-hero__title" onClick={() => say(def.plural)} aria-label={`${def.plural} — yeniden dinle`}>
            <span className="cat-hero__emoji" aria-hidden>
              {def.emoji}
            </span>
            {capitalizeTr(def.plural)}
          </button>
          <button type="button" className={cx('btn btn--sun btn--lg', playingAll && 'is-active')} onClick={playAll}>
            {playingAll ? <Square size={20} aria-hidden /> : <ListMusic size={20} aria-hidden />}
            {playingAll ? 'Durdur' : 'Hepsini dinle'}
          </button>
        </div>
        <div className="explore-grid explore-grid--cat">
          {def.items.map((it) => (
            <button
              key={it.id}
              type="button"
              className={cx('explore-card', active === it.name && 'is-playing')}
              onClick={() => onItem(it.name)}
              aria-label={capitalizeTr(it.name)}
            >
              <span className="explore-card__ripple" aria-hidden />
              <ItemVisual emoji={it.emoji} label={it.name} size="lg" framed={false} />
              <span className="explore-card__name">{capitalizeTr(it.name)}</span>
            </button>
          ))}
        </div>
        <p className="parent-note parent-note--soft">
          Sohbet önerisi: “Başka hangi {def.plural} biliyoruz?” diye sorun; çocuğun söylediğini tekrar edip genişletin.
        </p>
      </div>
    </GameShell>
  );
}
