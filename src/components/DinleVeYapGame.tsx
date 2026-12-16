import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Hand } from 'lucide-react';
import { generateDinleRound, type DinleRound, type DinleTrayItem } from '@/engine/dinleVeYap';
import { playSuccessChime, speakText, stopAllAudio, type VoiceSettings } from '@/audio/audioEngine';
import { GAME_CATALOG, type DyContainer } from '@/data/activities';
import type { DinleMode } from '@/types/game';
import {
  ChipGroup,
  GameShell,
  LevelPicker,
  RevealText,
  SpeakerButton,
  capitalizeTr,
  cx,
  estimateSpeechMs,
  useTimerRegistry,
  useToast,
  type GameBridge,
} from '@/components/common';
import { ItemVisual, SceneView, shapeFromId, type SceneObjectState } from '@/components/ItemVisual';

const MODES: Array<{ value: DinleMode; label: string; hint: string }> = [
  { value: 'bul', label: 'Bul / göster', hint: '5 seviye; seviye 2 ve 4 renkli nesneler' },
  { value: 'koy', label: 'Kutuya koy', hint: 'Kırmızı / mavi kutu, en çok seviye 4' },
  { value: 'kat', label: 'Kategori', hint: 'Her hedef kategoriden tam 1 resim, en çok seviye 4' },
  { value: 'sah', label: 'Bahçe & Çiftlik', hint: 'Dokun / taşı sahne yönergeleri' },
  { value: 'mix', label: 'Karışık', hint: 'Her turda farklı görev' },
];

const MODE_MAX: Record<DinleMode, number> = { bul: 5, koy: 4, kat: 4, sah: 5, mix: 5 };

type Flash = { id: string; kind: 'ok' | 'bad'; n: number } | null;

export function DinleVeYapGame(props: GameBridge & { voice: VoiceSettings }) {
  const { profile, voice } = props;
  const meta = GAME_CATALOG.dinle;
  const timers = useTimerRegistry();
  const [toast, showToast] = useToast();

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  const [round, setRound] = useState<DinleRound | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [placed, setPlaced] = useState<Record<string, DyContainer['id']>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [positions, setPositions] = useState<Record<string, SceneObjectState>>({});
  const [flash, setFlash] = useState<Flash>(null);
  const [solved, setSolved] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [showText, setShowText] = useState(false);
  const [configVersion, setConfigVersion] = useState(0);

  const hadMistake = useRef(false);
  const repeatCount = useRef(0);
  const flashN = useRef(0);

  const speak = useCallback(
    (r: DinleRound) => {
      timers.clearAll();
      stopAllAudio();
      void speakText(r.text, voiceRef.current);
      setPlaying(true);
      timers.schedule(() => setPlaying(false), estimateSpeechMs(r.text, voiceRef.current.rate));
    },
    [timers]
  );

  const newRound = useCallback(() => {
    timers.clearAll();
    stopAllAudio();
    const p = profileRef.current;
    const r = generateDinleRound(p.levels.dinle ?? 1, p.prefs.dinleMode);
    hadMistake.current = false;
    repeatCount.current = 0;
    setRound(r);
    setStepIdx(0);
    setDone(new Set());
    setPlaced({});
    setSelected(null);
    setHidden(new Set());
    setPositions({});
    setFlash(null);
    setSolved(false);
    setPlaying(false);
    timers.schedule(() => speak(r), 700);
  }, [speak, timers]);

  useEffect(() => {
    newRound();
    return () => {
      timers.clearAll();
      stopAllAudio();
    };
  }, [configVersion, newRound, timers]);

  const bad = (id: string) => {
    hadMistake.current = true;
    flashN.current += 1;
    setFlash({ id, kind: 'bad', n: flashN.current });
  };
  const good = (id: string) => {
    flashN.current += 1;
    setFlash({ id, kind: 'ok', n: flashN.current });
  };

  const advance = () => {
    if (!round) return;
    const next = stepIdx + 1;
    setStepIdx(next);
    if (next >= round.steps.length) {
      setSolved(true);
      timers.clearAll();
      stopAllAudio();
      setPlaying(false);
      playSuccessChime();
      const leveled = props.onRecord('dinle', {
        hadMistakeThisRound: hadMistake.current,
        repeatCount: repeatCount.current,
      });
      if (leveled) showToast('Harika! Yeni seviye açıldı');
      timers.schedule(newRound, leveled ? 2600 : 2000);
    }
  };

  /* ----------------------------- Tepsi görevleri ----------------------------- */

  const onTrayTap = (item: DinleTrayItem) => {
    if (!round || solved) return;
    const step = round.steps[stepIdx];
    if (!step) return;

    if (round.mode === 'bul') {
      if (item.id === step.targetItemId) {
        good(item.id);
        setDone((s) => new Set(s).add(item.id));
        advance();
      } else bad(item.id);
      return;
    }

    if (round.mode === 'kat') {
      if (!done.has(item.id) && item.category === step.targetCategory) {
        good(item.id);
        setDone((s) => new Set(s).add(item.id));
        advance();
      } else bad(item.id);
      return;
    }

    if (round.mode === 'koy') {
      if (placed[item.id]) return;
      if (selected === item.id) {
        setSelected(null);
        return;
      }
      if (item.id === step.targetItemId) {
        setSelected(item.id);
      } else {
        setSelected(null);
        bad(item.id);
      }
    }
  };

  const onContainerTap = (c: DyContainer) => {
    if (!round || solved || round.mode !== 'koy') return;
    const step = round.steps[stepIdx];
    if (!step) return;
    if (!selected) {
      bad(c.id);
      return;
    }
    if (selected === step.targetItemId && c.id === step.targetContainerId) {
      setPlaced((p) => ({ ...p, [selected]: c.id }));
      setSelected(null);
      good(c.id);
      advance();
    } else {
      bad(c.id);
    }
  };

  /* ----------------------------- Sahne görevleri ----------------------------- */

  const onSceneTap = (id: string) => {
    if (!round || solved || !round.scene || !round.sceneActions) return;
    const action = round.sceneActions[stepIdx];
    if (!action) return;

    if (action.kind === 'tap') {
      if (id === action.sourceId) {
        good(id);
        if (action.vanish) {
          timers.schedule(() => setHidden((s) => new Set(s).add(id)), 250);
        }
        advance();
      } else bad(id);
      return;
    }

    // Taşıma: önce kaynağa, sonra hedefe dokunulur
    if (!selected) {
      if (id === action.sourceId) setSelected(id);
      else bad(id);
      return;
    }
    if (id === selected) {
      setSelected(null);
      return;
    }
    if (id === action.targetId) {
      const target = round.scene.objects.find((o) => o.id === id)!;
      const cur = positions[id] ?? { leftPct: target.leftPct, topPct: target.topPct };
      const src = selected;
      setPositions((p) => ({
        ...p,
        [src]: {
          leftPct: Math.min(94, Math.max(6, cur.leftPct + (cur.leftPct > 50 ? -8 : 8))),
          topPct: Math.min(94, cur.topPct + 6),
        },
      }));
      setSelected(null);
      good(id);
      advance();
    } else {
      bad(id);
    }
  };

  /* ----------------------------- Yetişkin ayarları ----------------------------- */

  const mode = profile.prefs.dinleMode;
  const level = profile.levels.dinle ?? 1;
  const changeLevel = (lvl: number) => {
    props.onUpdateProfile((p) => ({ ...p, levels: { ...p.levels, dinle: lvl } }));
    setConfigVersion((v) => v + 1);
  };
  const changeMode = (m: DinleMode) => {
    props.onUpdateProfile((p) => ({ ...p, prefs: { ...p.prefs, dinleMode: m } }));
    setConfigVersion((v) => v + 1);
  };

  const effectiveLevel = round?.level ?? level;

  return (
    <GameShell
      title={meta.title}
      onBack={props.onBack}
      stars={profile.stars.dinle ?? 0}
      level={effectiveLevel}
      maxLevel={meta.maxLevel}
      tip={meta.therapistTip}
      erberStages={meta.erberStages}
      toast={toast}
      adultPanel={
        <>
          <ChipGroup label="Görev" value={mode} options={MODES} onChange={changeMode} />
          <LevelPicker
            level={level}
            max={meta.maxLevel}
            onChange={changeLevel}
            note={MODE_MAX[mode] < 5 ? `Bu görev en çok seviye ${MODE_MAX[mode]} ile oynanır.` : undefined}
          />
        </>
      }
    >
      {round ? (
        <div className="stage stage--wide">
          <div className="stage__prompt">
            <SpeakerButton
              playing={playing}
              onClick={() => {
                repeatCount.current += 1;
                speak(round);
              }}
              disabled={solved}
              label="Yönergeyi yeniden dinle"
            />
            <div className="stage__prompt-text">
              <p className="kid-prompt">{solved ? 'Aferin!' : 'Dinle ve yap'}</p>
              <RevealText text={round.text} shown={showText} onToggle={() => setShowText((v) => !v)} />
            </div>
          </div>

          <ol className="seq-slots seq-slots--steps" aria-label="Adımlar">
            {round.steps.map((s, i) => (
              <li
                key={i}
                className={cx('seq-slot', i < stepIdx && 'is-filled', i === stepIdx && !solved && 'is-current', solved && 'is-done')}
              >
                <span className="seq-slot__num">{i + 1}</span>
                {i < stepIdx ? <span className="seq-slot__item">{s.slotEmoji}</span> : null}
                {solved ? (
                  <span className="seq-slot__check" aria-hidden>
                    <Check size={14} strokeWidth={3} />
                  </span>
                ) : null}
              </li>
            ))}
          </ol>

          {round.mode === 'sah' && round.scene ? (
            <>
              <SceneView
                scene={round.scene}
                hidden={hidden}
                positions={positions}
                selectedId={selected}
                flash={flash}
                onTap={onSceneTap}
                disabled={solved}
              />
              {selected ? (
                <p className="hint-line">
                  <Hand size={18} aria-hidden /> Şimdi nereye götüreceğine dokun.
                </p>
              ) : null}
            </>
          ) : (
            <>
              {round.mode === 'koy' && round.containers ? (
                <div className="boxes" role="group" aria-label="Kutular">
                  {round.containers.map((c) => {
                    const inside = round.tray.filter((t) => placed[t.id] === c.id);
                    const isFlash = flash?.id === c.id;
                    return (
                      <button
                        key={`${c.id}-${isFlash ? flash!.n : 0}`}
                        type="button"
                        className={cx(
                          'box',
                          `box--${c.id}`,
                          selected && 'is-target',
                          isFlash && flash!.kind === 'ok' && 'is-ok',
                          isFlash && flash!.kind === 'bad' && 'is-bad'
                        )}
                        onClick={() => onContainerTap(c)}
                        disabled={solved}
                        aria-label={capitalizeTr(c.name)}
                      >
                        <BoxSvg color={c.colorHex} striped={c.id === 'mavi-kutu'} />
                        <span className="box__label">{capitalizeTr(c.name)}</span>
                        <span className="box__inside" aria-label={`İçinde: ${inside.map((t) => t.label).join(', ') || 'boş'}`}>
                          {inside.map((t) => (
                            <span key={t.id} className="box__item">
                              {t.emoji}
                            </span>
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <div className={cx('options', `options--n${round.tray.length}`)} role="group" aria-label="Resimler">
                {round.tray.map((item) => {
                  const isDone = done.has(item.id);
                  const isPlaced = Boolean(placed[item.id]);
                  const isFlash = flash?.id === item.id;
                  const shape = item.colorName ? shapeFromId(item.id) : undefined;
                  return (
                    <button
                      key={`${item.id}-${isFlash ? flash!.n : 0}`}
                      type="button"
                      className={cx(
                        'option',
                        isDone && 'is-correct',
                        isPlaced && 'is-vanished',
                        selected === item.id && 'is-lifted',
                        isFlash && flash!.kind === 'bad' && 'is-wrong'
                      )}
                      onClick={() => onTrayTap(item)}
                      disabled={solved || isPlaced || isDone}
                      aria-pressed={selected === item.id}
                      aria-label={capitalizeTr(item.label)}
                    >
                      <ItemVisual
                        emoji={item.emoji}
                        label={item.label}
                        shape={shape}
                        colorName={item.colorName}
                        size="lg"
                        framed={false}
                      />
                      {!item.colorName ? <span className="option__label">{capitalizeTr(item.label)}</span> : null}
                      {isDone ? (
                        <span className="option__badge" aria-hidden>
                          <Check size={22} strokeWidth={3} />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {round.mode === 'koy' && selected ? (
                <p className="hint-line">
                  <Hand size={18} aria-hidden /> Şimdi doğru kutuya dokun.
                </p>
              ) : null}
            </>
          )}
          <p className="sr-only" aria-live="polite">
            {solved ? 'Bütün adımlar tamam!' : flash?.kind === 'bad' ? 'Tekrar dene.' : ''}
          </p>
        </div>
      ) : null}
    </GameShell>
  );
}

function BoxSvg({ color, striped }: { color: string; striped: boolean }) {
  return (
    <svg className="box__svg" viewBox="0 0 120 80" aria-hidden>
      <defs>
        <pattern id={`box-stripe-${striped ? 'b' : 'r'}`} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="10" fill="rgba(255,255,255,0.45)" />
        </pattern>
      </defs>
      <path d="M8 26 L60 10 L112 26 L60 42 Z" fill={color} opacity="0.75" stroke="#172B4D" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M8 26 V62 L60 78 V42 Z" fill={color} stroke="#172B4D" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M112 26 V62 L60 78 V42 Z" fill={color} stroke="#172B4D" strokeWidth="2.5" strokeLinejoin="round" />
      {striped ? (
        <>
          <path d="M8 26 V62 L60 78 V42 Z" fill={`url(#box-stripe-b)`} />
          <path d="M112 26 V62 L60 78 V42 Z" fill={`url(#box-stripe-b)`} />
        </>
      ) : null}
    </svg>
  );
}
