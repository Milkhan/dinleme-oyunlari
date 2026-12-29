import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Hand } from 'lucide-react';
import {
  DINLE_MAX_LEVEL,
  DINLE_STARS_PER_LEVEL,
  generateDinleRound,
  type DinleRound,
  type DinleTrayItem,
} from '@/engine/dinleVeYap';
import { playSpeechPlan, playSuccessChime, stopAllAudio, type VoiceSettings } from '@/audio/audioEngine';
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
import { ItemVisual, SceneView, type SceneObjectState } from '@/components/ItemVisual';

const MODES: Array<{ value: DinleMode; label: string; hint: string }> = [
  { value: 'koy', label: 'Kutuya koy', hint: 'Kırmızı / mavi kutu · 4 seviye' },
  { value: 'bahce', label: 'Bahçe', hint: '2 seviye · Seviye geçişi 5 yıldız' },
];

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
  const taskRef = useRef(props.activeTask ?? null);
  taskRef.current = props.activeTask ?? null;

  const [round, setRound] = useState<DinleRound | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [placed, setPlaced] = useState<Record<string, DyContainer['id']>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [positions, setPositions] = useState<Record<string, SceneObjectState>>({});
  const [flash, setFlash] = useState<Flash>(null);
  const [solved, setSolved] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [answerable, setAnswerable] = useState(false);
  const [showText, setShowText] = useState(false);
  const [configVersion, setConfigVersion] = useState(0);

  const hadMistake = useRef(false);
  const repeatCount = useRef(0);
  const flashN = useRef(0);

  const speak = useCallback(
    (r: DinleRound) => {
      timers.clearAll();
      stopAllAudio();
      setAnswerable(true);
      setPlaying(true);
      void playSpeechPlan(r.speechPlan, r.text, voiceRef.current).then(() => {
        setPlaying(false);
      });
      // Güvenlik zaman aşımı (fallback)
      timers.schedule(() => setPlaying(false), estimateSpeechMs(r.text, voiceRef.current.rate) + 1200);
    },
    [timers]
  );

  const newRound = useCallback(() => {
    timers.clearAll();
    stopAllAudio();
    const p = profileRef.current;
    const t = taskRef.current;
    const mode: DinleMode =
      t?.mode === 'bahce' || t?.mode === 'koy'
        ? t.mode
        : p.prefs.dinleMode === 'bahce'
          ? 'bahce'
          : 'koy';
    const curLvl = t ? Math.max(1, Math.min(DINLE_MAX_LEVEL[mode], t.level)) : (p.dinleProgress?.[mode]?.level ?? 1);
    const r = generateDinleRound(curLvl, mode);
    hadMistake.current = false;
    repeatCount.current = 0;
    setRound(r);
    setStepIdx(0);
    setPlaced({});
    setSelected(null);
    setHidden(new Set());
    setPositions({});
    setFlash(null);
    setSolved(false);
    setPlaying(false);
    setAnswerable(false);
    timers.schedule(() => speak(r), 550);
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
      const outcome = {
        hadMistakeThisRound: hadMistake.current,
        repeatCount: repeatCount.current,
        playedLevel: round.level,
      };
      const leveled = props.onRecordDinle
        ? props.onRecordDinle(round.mode, outcome)
        : props.onRecord('dinle', outcome);
      if (leveled) showToast('Harika! Yeni seviye açıldı');
      timers.schedule(newRound, leveled ? 2400 : 1800);
    }
  };

  const onTrayTap = (item: DinleTrayItem) => {
    if (!round || solved || !answerable || round.mode !== 'koy') return;
    const step = round.steps[stepIdx];
    if (!step || placed[item.id]) return;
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
  };

  const onContainerTap = (c: DyContainer) => {
    if (!round || solved || !answerable || round.mode !== 'koy') return;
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

  const onSceneTap = (id: string) => {
    if (!round || solved || !answerable || !round.scene || !round.sceneActions) return;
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

  const mode: DinleMode = profile.prefs.dinleMode === 'bahce' ? 'bahce' : 'koy';
  const modeProg = profile.dinleProgress?.[mode] ?? { level: 1, starsInLevel: 0, totalStars: 0 };
  const maxLvl = DINLE_MAX_LEVEL[mode];
  const perCup = DINLE_STARS_PER_LEVEL[mode];

  const changeLevel = (lvl: number) => {
    props.onUpdateProfile((p) => ({
      ...p,
      levels: { ...p.levels, dinle: lvl },
      dinleProgress: {
        ...p.dinleProgress,
        [mode]: { ...p.dinleProgress[mode], level: lvl, starsInLevel: 0 },
      },
    }));
    setConfigVersion((v) => v + 1);
  };

  const changeMode = (m: DinleMode) => {
    props.onUpdateProfile((p) => ({
      ...p,
      prefs: { ...p.prefs, dinleMode: m },
      levels: { ...p.levels, dinle: p.dinleProgress[m].level },
    }));
    setConfigVersion((v) => v + 1);
  };

  return (
    <GameShell
      title={meta.title}
      onBack={props.onBack}
      stars={modeProg.totalStars}
      starsPerCup={perCup}
      level={round?.level ?? modeProg.level}
      maxLevel={maxLvl}
      tip={meta.therapistTip}
      erberStages={meta.erberStages}
      toast={toast}
      adultPanel={
        <>
          <ChipGroup label="Görev" value={mode} options={MODES} onChange={changeMode} />
          <LevelPicker
            level={modeProg.level}
            max={maxLvl}
            onChange={changeLevel}
            note={
              mode === 'bahce'
                ? 'Bahçe: Seviye 1 tek yönerge, Seviye 2 iki yönerge. Geçiş için 5 yıldız gerekir.'
                : 'Kutuya koy: 4 seviye.'
            }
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

          {round.mode === 'bahce' && round.scene ? (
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
              <div className={cx('options', `options--n${round.tray.length}`)} role="group" aria-label="Nesneler">
                {round.tray.map((item) => {
                  const isPlaced = Boolean(placed[item.id]);
                  const isSel = selected === item.id;
                  const isBad = flash?.id === item.id && flash.kind === 'bad';
                  return (
                    <button
                      key={`${item.id}-${isBad ? flash!.n : 0}`}
                      type="button"
                      className={cx('option', isPlaced && 'is-correct is-dimmed', isSel && 'is-selected', isBad && 'is-wrong')}
                      onClick={() => onTrayTap(item)}
                      disabled={solved || isPlaced}
                      aria-label={capitalizeTr(item.label)}
                    >
                      <ItemVisual emoji={item.emoji} label={item.label} size="lg" framed={false} />
                      <span className="option__label">{capitalizeTr(item.label)}</span>
                    </button>
                  );
                })}
              </div>

              {round.containers ? (
                <>
                  {selected ? (
                    <p className="hint-line">
                      <Hand size={18} aria-hidden /> Şimdi hangi kutuya koyacağına dokun.
                    </p>
                  ) : null}
                  <div className="options options--n2" role="group" aria-label="Kutular" style={{ marginTop: 12 }}>
                    {round.containers.map((c) => {
                      const isBad = flash?.id === c.id && flash.kind === 'bad';
                      const isOk = flash?.id === c.id && flash.kind === 'ok';
                      return (
                        <button
                          key={`${c.id}-${isBad ? flash!.n : 0}`}
                          type="button"
                          className={cx('option', isOk && 'is-correct', isBad && 'is-wrong')}
                          onClick={() => onContainerTap(c)}
                          disabled={solved}
                          aria-label={capitalizeTr(c.name)}
                        >
                          <ItemVisual
                            shape="kare"
                            colorName={c.id === 'kirmizi-kutu' ? 'kırmızı' : 'mavi'}
                            label={c.name}
                            size="lg"
                            framed={false}
                          />
                          <span className="option__label">{capitalizeTr(c.name)}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </GameShell>
  );
}
