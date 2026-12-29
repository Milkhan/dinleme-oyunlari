import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Circle, Headphones, Sparkles } from 'lucide-react';
import { generateSingleChoiceRound, type SingleChoiceParams } from '@/engine/singleChoice';
import { appendConfusionRecord } from '@/engine/storage';
import {
  detectSingleChannelOutput,
  playNoiseWithWord,
  playSfx,
  playSuccessChime,
  playTone,
  speakText,
  stopAllAudio,
  type VoiceSettings,
} from '@/audio/audioEngine';
import { CATEGORIES, GAME_CATALOG } from '@/data/activities';
import { CONFUSABLE_PAIRS } from '@/data/phonology';
import type { CategoryKey, GameOption, KategoriGameMode, SingleChoiceRound } from '@/types/game';
import {
  ChipGroup,
  GameShell,
  LevelPicker,
  RevealText,
  SpeakerButton,
  cx,
  capitalizeTr,
  estimateSpeechMs,
  useTimerRegistry,
  useToast,
  type GameBridge,
} from '@/components/common';
import { ItemVisual } from '@/components/ItemVisual';

export type SingleChoiceGameId = SingleChoiceParams['gameId'];

type Phase = 'intro' | 'stereo' | 'play';

interface Props extends GameBridge {
  gameId: SingleChoiceGameId;
  voice: VoiceSettings;
}

const KTG_MODES: Array<{ value: KategoriGameMode; label: string }> = [
  { value: 'hangi', label: 'Hangisi?' },
  { value: 'degil', label: 'Hangisi değil?' },
];

const KTG_FILTERS: Array<{ value: CategoryKey | 'hepsi'; label: string }> = [
  { value: 'hepsi', label: 'Hepsi' },
  ...(Object.keys(CATEGORIES) as CategoryKey[]).map((k) => ({ value: k, label: capitalizeTr(CATEGORIES[k].plural) })),
];

const DIFFICULTY_LABEL: Record<1 | 2 | 3, string> = { 1: 'Kolay', 2: 'Orta', 3: 'Zor' };

function stimulusDurationMs(round: SingleChoiceRound, rate: number): number {
  const s = round.stimulus;
  if (s.kind === 'tone') {
    const n = s.repeatCount ?? 1;
    const gap = s.gapSec ?? 0.4;
    return Math.round((n * s.duration + (n - 1) * gap) * 1000) + 250;
  }
  if (s.kind === 'sfx') return 2200;
  if (s.kind === 'noise-word') return estimateSpeechMs(s.text, rate) + 1600;
  return estimateSpeechMs(s.text, rate);
}

export function SingleChoiceGame(props: Props) {
  const { profile, gameId, voice } = props;
  const meta = GAME_CATALOG[gameId];
  const timers = useTimerRegistry();
  const [toast, showToast] = useToast();

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const taskRef = useRef(props.activeTask ?? null);
  taskRef.current = props.activeTask ?? null;

  const initialPhase: Phase =
    gameId === 'kalin' && (profile.stats.kalin?.totalSessions ?? 0) === 0
      ? 'intro'
      : gameId === 'yon' && !profile.stereoEnabled
        ? 'stereo'
        : 'play';

  const [phase, setPhase] = useState<Phase>(initialPhase);
  const [round, setRound] = useState<SingleChoiceRound | null>(null);
  const [solved, setSolved] = useState(false);
  const [wrong, setWrong] = useState<{ value: string; n: number } | null>(null);
  const [triedWrong, setTriedWrong] = useState<Set<string>>(new Set());
  const [playing, setPlaying] = useState(false);
  const [answerable, setAnswerable] = useState(false);
  const [configVersion, setConfigVersion] = useState(0);
  const [showText, setShowText] = useState(false);

  const hadMistake = useRef(false);
  const repeatCount = useRef(0);
  const confusionLogged = useRef(false);

  const playStimulus = useCallback(
    (r: SingleChoiceRound, isRepeat: boolean) => {
      timers.clearAll();
      stopAllAudio();
      if (isRepeat) repeatCount.current += 1;
      const v = voiceRef.current;
      const s = r.stimulus;
      if (s.kind === 'word') {
        setAnswerable(true);
        void speakText(s.text, v);
        setPlaying(true);
        timers.schedule(() => setPlaying(false), stimulusDurationMs(r, v.rate));
      } else if (s.kind === 'sfx') {
        setAnswerable(true);
        void playSfx(s.id, s.fallbackText);
        setPlaying(true);
        timers.schedule(() => setPlaying(false), stimulusDurationMs(r, v.rate));
      } else if (s.kind === 'tone') {
        setAnswerable(true);
        const n = s.repeatCount ?? 1;
        const gap = s.gapSec ?? 0.4;
        for (let i = 0; i < n; i++) {
          playTone(s.freq, i * (s.duration + gap), s.duration, s.pan ?? 0, 0.25, s.wave);
        }
        setPlaying(true);
        timers.schedule(() => setPlaying(false), stimulusDurationMs(r, v.rate));
      } else {
        // Gürültüde Dinle (P1-07 & P1-08): tek oturum, sözcük gerçekten başlayınca cevap açılır
        setAnswerable(false);
        setPlaying(true);
        void playNoiseWithWord(s.text, s.noiseGain, v, () => setAnswerable(true)).then((res) => {
          setPlaying(false);
          if (res === 'failed') {
            showToast('Ses çalınamadı; tekrar dinle düğmesine dokunun.');
          }
        });
      }
    },
    [showToast, timers]
  );

  const newRound = useCallback(() => {
    timers.clearAll();
    stopAllAudio();
    const p = profileRef.current;
    const t = taskRef.current;
    const effLevel = t ? Math.max(1, Math.min(meta.maxLevel, t.level)) : (p.levels[gameId] ?? 1);
    const effPair = gameId === 'ses' && t?.pairKey ? t.pairKey : p.prefs.confusablePair;
    const r = generateSingleChoiceRound({
      gameId,
      level: effLevel,
      confusablePair: effPair,
      kategoriMode: p.prefs.kategoriGameMode,
      kategoriFilter: p.prefs.kategoriFilter,
      bagScope: p.id,
    });
    hadMistake.current = false;
    repeatCount.current = 0;
    confusionLogged.current = false;
    setRound(r);
    setSolved(false);
    setWrong(null);
    setTriedWrong(new Set());
    setPlaying(false);
    setAnswerable(false);
    timers.schedule(() => playStimulus(r, false), 550);
  }, [gameId, playStimulus, timers]);

  // Yeni tur: oyun başlarken ve yetişkin ayar değiştirince
  useEffect(() => {
    if (phase === 'play') newRound();
    return () => {
      timers.clearAll();
      stopAllAudio();
    };
  }, [phase, configVersion, newRound, timers]);

  const changeLevel = (lvl: number) => {
    props.onUpdateProfile((p) => ({ ...p, levels: { ...p.levels, [gameId]: lvl } }));
    setConfigVersion((v) => v + 1);
  };

  const changePrefs = (patch: Partial<typeof profile.prefs>) => {
    props.onUpdateProfile((p) => ({ ...p, prefs: { ...p.prefs, ...patch } }));
    setConfigVersion((v) => v + 1);
  };

  const onPick = (opt: GameOption) => {
    if (!round || solved || phase !== 'play' || !answerable) return;
    const ok = opt.value === round.answer;

    if (gameId === 'ses' && !confusionLogged.current && round.pairKey) {
      confusionLogged.current = true;
      const rec = {
        pairKey: round.pairKey,
        target: round.answer,
        chosen: opt.value,
        correct: ok,
        timestamp: new Date().toISOString(),
        taskType: round.taskType ?? 'word',
        stimulusText: round.stimulusText,
        level: round.level,
      };
      props.onUpdateProfile((p) => appendConfusionRecord(p, rec));
    }

    if (ok) {
      timers.clearAll();
      stopAllAudio();
      setPlaying(false);
      setSolved(true);
      playSuccessChime();
      const leveled = props.onRecord(gameId, {
        hadMistakeThisRound: hadMistake.current,
        repeatCount: repeatCount.current,
        playedLevel: round.level,
      });
      if (leveled) {
        const next = Math.min(meta.maxLevel, (profileRef.current.levels[gameId] ?? 1) + 1);
        showToast(`Harika! Seviye ${next} açıldı`);
      }
      timers.schedule(newRound, leveled ? 2400 : 1700);
    } else {
      hadMistake.current = true;
      setWrong((w) => ({ value: opt.value, n: (w?.n ?? 0) + 1 }));
      setTriedWrong((s) => new Set(s).add(opt.value));
    }
  };

  /* ---------------------------- Alt ekranlar ---------------------------- */

  if (phase === 'intro') {
    return (
      <GameShell title={meta.title} onBack={props.onBack} tip={meta.therapistTip} erberStages={meta.erberStages}>
        <KalinIntro onDone={() => setPhase('play')} />
      </GameShell>
    );
  }

  if (phase === 'stereo') {
    return (
      <GameShell title={meta.title} onBack={props.onBack} tip={meta.therapistTip} erberStages={meta.erberStages}>
        <StereoCheck
          onDone={() => {
            props.onUpdateProfile((p) => ({ ...p, stereoEnabled: true }));
            setPhase('play');
          }}
        />
      </GameShell>
    );
  }

  /* ---------------------------- Yetişkin paneli ---------------------------- */

  const level = profile.levels[gameId] ?? 1;
  const adultPanel = (
    <>
      <LevelPicker level={level} max={meta.maxLevel} onChange={changeLevel} />
      {gameId === 'ses' ? (
        <PairSelector value={profile.prefs.confusablePair} onChange={(v) => changePrefs({ confusablePair: v })} />
      ) : null}
      {gameId === 'ktg' ? (
        <>
          <ChipGroup
            label="Oyun türü"
            value={profile.prefs.kategoriGameMode}
            options={KTG_MODES}
            onChange={(v) => changePrefs({ kategoriGameMode: v })}
          />
          <ChipGroup
            label="Kategori"
            value={profile.prefs.kategoriFilter}
            options={KTG_FILTERS}
            onChange={(v) => changePrefs({ kategoriFilter: v })}
          />
        </>
      ) : null}
      {gameId === 'kalin' ? (
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPhase('intro')}>
          Tanışma ekranını aç
        </button>
      ) : null}
      {gameId === 'yon' ? (
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPhase('stereo')}>
          <Headphones size={18} aria-hidden /> Sol / sağ hoparlör testini aç
        </button>
      ) : null}
      {round?.stimulus.kind === 'noise-word' ? (
        <p className="adult-note">
          <strong>{round.stimulus.snrLabel}.</strong> Etkinlik sırasında odadaki diğer gürültüleri (TV, konuşma vb.) mümkün olduğunca azaltın.
        </p>
      ) : null}
    </>
  );

  /* ---------------------------- Oyun sahnesi ---------------------------- */

  const optionCount = round?.options.length ?? 2;
  const isKtg = gameId === 'ktg';

  return (
    <GameShell
      title={meta.title}
      onBack={props.onBack}
      stars={profile.stars[gameId] ?? 0}
      level={level}
      maxLevel={meta.maxLevel}
      adultPanel={adultPanel}
      tip={round?.tip ?? meta.therapistTip}
      erberStages={meta.erberStages}
      toast={toast}
    >
      {round ? (
        <div className="stage">
          <div className="stage__prompt">
            <SpeakerButton playing={playing} onClick={() => playStimulus(round, true)} disabled={solved} />
            <div className="stage__prompt-text">
              {isKtg ? (
                <>
                  <p className="kid-prompt">Soruyu dinle</p>
                  <RevealText
                    text={round.prompt}
                    shown={showText}
                    onToggle={() => setShowText((v) => !v)}
                    label="Soruyu yazıyla göster"
                  />
                </>
              ) : (
                <p className="kid-prompt">{round.prompt}</p>
              )}
              {round.stimulus.kind === 'noise-word' ? (
                <span className="pill pill--noise">{round.stimulus.snrLabel}</span>
              ) : null}
            </div>
          </div>

          {round.heroItem ? (
            <div className="stage__hero">
              <ItemVisual emoji={round.heroItem.emoji} label={round.heroItem.label} size="xl" showLabel />
            </div>
          ) : null}

          <div className={cx('options', `options--n${optionCount}`)} role="group" aria-label="Seçenekler">
            {round.options.map((opt) => {
              const isAnswer = opt.value === round.answer;
              const isWrongNow = wrong?.value === opt.value;
              return (
                <button
                  key={`${opt.value}-${isWrongNow ? wrong!.n : 0}`}
                  type="button"
                  className={cx(
                    'option',
                    solved && isAnswer && 'is-correct',
                    solved && !isAnswer && 'is-dimmed',
                    !solved && isWrongNow && 'is-wrong',
                    !solved && triedWrong.has(opt.value) && 'is-tried'
                  )}
                  onClick={() => onPick(opt)}
                  disabled={solved && !isAnswer}
                  aria-label={capitalizeTr(opt.label)}
                >
                  <OptionArt gameId={gameId} option={opt} />
                  <span className="option__label">{capitalizeTr(opt.label)}</span>
                  {solved && isAnswer ? (
                    <span className="option__badge" aria-hidden>
                      <Check size={22} strokeWidth={3} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <p className="sr-only" aria-live="polite">
            {solved ? 'Doğru! Yeni tur hazırlanıyor.' : wrong ? 'Tekrar dene.' : ''}
          </p>
        </div>
      ) : null}
    </GameShell>
  );
}

/* ================================================================== */
/* Seçenek görselleri                                                  */
/* ================================================================== */

function OptionArt({ gameId, option }: { gameId: SingleChoiceGameId; option: GameOption }) {
  if (option.letterBadge) {
    return (
      <span className="count-art" aria-hidden>
        <span className="count-art__num" style={{ fontSize: '3.2rem', lineHeight: 1 }}>
          {option.letterBadge}
        </span>
      </span>
    );
  }
  if (gameId === 'kackere') {
    const n = Number(option.value);
    return (
      <span className="count-art" aria-hidden>
        <span className="count-art__num">{n}</span>
        <span className="count-art__dots">
          {Array.from({ length: n }, (_, i) => (
            <span key={i} className="count-art__dot" />
          ))}
        </span>
      </span>
    );
  }
  if (gameId === 'yon') {
    const Icon = option.value === 'sol' ? ArrowLeft : option.value === 'sag' ? ArrowRight : Circle;
    return (
      <span className={cx('dir-art', `dir-art--${option.value}`)} aria-hidden>
        <Icon size={56} strokeWidth={2.6} />
      </span>
    );
  }
  return <ItemVisual emoji={option.emoji} label={option.label} size="lg" framed={false} />;
}

/* ================================================================== */
/* Kalın/İnce — ilk giriş Tanışma ekranı                                */
/* ================================================================== */

function KalinIntro({ onDone }: { onDone: () => void }) {
  const timers = useTimerRegistry();
  const [active, setActive] = useState<'kalin' | 'ince' | null>(null);
  const [heard, setHeard] = useState<Set<string>>(new Set());

  const play = (kind: 'kalin' | 'ince') => {
    timers.clearAll();
    stopAllAudio();
    playTone(kind === 'kalin' ? 200 : 900, 0, 1.2, 0, 0.2, 'triangle');
    setActive(kind);
    setHeard((s) => new Set(s).add(kind));
    timers.schedule(() => setActive(null), 1300);
  };

  return (
    <div className="intro">
      <p className="intro__kicker">Tanışma</p>
      <h2 className="intro__title">Ayı kalın, kuş ince ses çıkarır</h2>
      <p className="intro__lead">İkisine de dokunun ve sesleri birlikte dinleyin.</p>
      <div className="options options--n2">
        <button type="button" className={cx('option option--intro', active === 'kalin' && 'is-playing')} onClick={() => play('kalin')}>
          <ItemVisual emoji="🐻" label="Ayı" size="xl" framed={false} />
          <span className="option__label">Kalın ses</span>
          <span className="wave wave--low" aria-hidden />
        </button>
        <button type="button" className={cx('option option--intro', active === 'ince' && 'is-playing')} onClick={() => play('ince')}>
          <ItemVisual emoji="🐦" label="Kuş" size="xl" framed={false} />
          <span className="option__label">İnce ses</span>
          <span className="wave wave--high" aria-hidden />
        </button>
      </div>
      <button type="button" className="btn btn--primary btn--lg" onClick={onDone} disabled={heard.size < 2}>
        <Sparkles size={20} aria-hidden /> Hazırız, oynayalım
      </button>
      {heard.size < 2 ? <p className="muted">Başlamak için iki sesi de bir kez dinleyin.</p> : null}
    </div>
  );
}

/* ================================================================== */
/* Ses nerede — stereo uyarısı ve sol/sağ testi                          */
/* ================================================================== */

function StereoCheck({ onDone }: { onDone: () => void }) {
  const timers = useTimerRegistry();
  const [mono, setMono] = useState(false);
  const [active, setActive] = useState<'sol' | 'sag' | null>(null);
  const [ok, setOk] = useState<Set<string>>(new Set());

  useEffect(() => {
    setMono(detectSingleChannelOutput());
  }, []);

  const test = (side: 'sol' | 'sag') => {
    timers.clearAll();
    stopAllAudio();
    playTone(520, 0, 0.5, side === 'sol' ? -1 : 1, 0.2, 'sine');
    playTone(520, 0.7, 0.5, side === 'sol' ? -1 : 1, 0.2, 'sine');
    setActive(side);
    setOk((s) => new Set(s).add(side));
    timers.schedule(() => setActive(null), 1300);
  };

  return (
    <div className="intro">
      <p className="intro__kicker">Başlamadan önce</p>
      <h2 className="intro__title">İki hoparlör ya da kulaklık gerekir</h2>
      <ul className="check-list">
        <li>Sesi tabletin tek hoparlöründen değil, iki ayrı hoparlörden veya kulaklıktan verin.</li>
        <li>İşitme cihazı kullanan çocuklarda kulaklık cihaza çok yakınsa ötme olabilir; kalıbı kontrol edip dikkatli ilerleyin.</li>
      </ul>
      {mono ? (
        <div className="callout callout--warn" role="alert">
          Bu cihaz tek kanallı ses veriyor gibi görünüyor. Sol ve sağ sesler aynı yerden gelebilir.
        </div>
      ) : null}
      <div className="options options--n2">
        <button type="button" className={cx('option', active === 'sol' && 'is-playing')} onClick={() => test('sol')}>
          <span className="dir-art dir-art--sol" aria-hidden>
            <ArrowLeft size={56} strokeWidth={2.6} />
          </span>
          <span className="option__label">Sol tarafı dene</span>
        </button>
        <button type="button" className={cx('option', active === 'sag' && 'is-playing')} onClick={() => test('sag')}>
          <span className="dir-art dir-art--sag" aria-hidden>
            <ArrowRight size={56} strokeWidth={2.6} />
          </span>
          <span className="option__label">Sağ tarafı dene</span>
        </button>
      </div>
      <button type="button" className="btn btn--primary btn--lg" onClick={onDone} disabled={ok.size < 2}>
        Sesler doğru taraftan geldi, başla
      </button>
    </div>
  );
}

/* ================================================================== */
/* Sık karışan sesler — 9 ses çifti seçici                              */
/* ================================================================== */

function PairSelector({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="chip-group" role="group" aria-label="Ses çifti">
      <span className="chip-group__label">Ses çifti</span>
      <div className="pair-grid">
        {CONFUSABLE_PAIRS.map((g) => (
          <button
            key={g.key}
            type="button"
            className={cx('pair-chip', value === g.key && 'is-active')}
            aria-pressed={value === g.key}
            onClick={() => onChange(g.key)}
          >
            <span className="pair-chip__label">{g.label}</span>
            <span className={`pair-chip__diff pair-chip__diff--${g.difficulty}`}>{DIFFICULTY_LABEL[g.difficulty]}</span>
          </button>
        ))}
        <button
          type="button"
          className={cx('pair-chip', value === 'mix' && 'is-active')}
          aria-pressed={value === 'mix'}
          onClick={() => onChange('mix')}
        >
          <span className="pair-chip__label">Karışık</span>
          <span className="pair-chip__diff">Tümü</span>
        </button>
      </div>
    </div>
  );
}
