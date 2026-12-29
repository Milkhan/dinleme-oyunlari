import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Ear } from 'lucide-react';
import { generateMemoryRound, type MemoryItem, type MemoryRound } from '@/engine/memory';
import { playSuccessChime, speakText, stopAllAudio, type VoiceSettings } from '@/audio/audioEngine';
import { GAME_CATALOG } from '@/data/activities';
import {
  GameShell,
  LevelPicker,
  SpeakerButton,
  capitalizeTr,
  cx,
  useTimerRegistry,
  useToast,
  type GameBridge,
} from '@/components/common';
import { ItemVisual } from '@/components/ItemVisual';

const ITEM_PAUSE_MS = 450;
const LEAD_MS = 550;

type Phase = 'listening' | 'answer' | 'solved';

export function MemoryGame(props: GameBridge & { voice: VoiceSettings }) {
  const { profile, voice } = props;
  const meta = GAME_CATALOG.bellek;
  const timers = useTimerRegistry();
  const [toast, showToast] = useToast();

  const profileRef = useRef(profile);
  profileRef.current = profile;
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const taskRef = useRef(props.activeTask ?? null);
  taskRef.current = props.activeTask ?? null;

  const [round, setRound] = useState<MemoryRound | null>(null);
  const [phase, setPhase] = useState<Phase>('listening');
  const [readIdx, setReadIdx] = useState(-1);
  const [tapped, setTapped] = useState<MemoryItem[]>([]);
  const [wrong, setWrong] = useState<{ id: string; n: number } | null>(null);
  const [configVersion, setConfigVersion] = useState(0);

  const hadMistake = useRef(false);
  const repeatCount = useRef(0);
  const seqRunId = useRef(0);

  const waitMs = useCallback(
    (ms: number) =>
      new Promise<void>((resolve) => {
        timers.schedule(resolve, ms);
      }),
    [timers]
  );

  const readSequence = useCallback(
    (r: MemoryRound) => {
      seqRunId.current += 1;
      const runId = seqRunId.current;
      timers.clearAll();
      stopAllAudio();
      setPhase('listening');
      setReadIdx(-1);
      setTapped([]);
      void (async () => {
        await waitMs(LEAD_MS);
        for (let i = 0; i < r.sequence.length; i++) {
          if (seqRunId.current !== runId) return;
          setReadIdx(i);
          await speakText(r.sequence[i].label, voiceRef.current);
          if (seqRunId.current !== runId) return;
          if (i < r.sequence.length - 1) {
            await waitMs(ITEM_PAUSE_MS);
          }
        }
        if (seqRunId.current !== runId) return;
        setReadIdx(-1);
        setPhase('answer');
      })();
    },
    [timers, waitMs]
  );

  const newRound = useCallback(() => {
    const p = profileRef.current;
    const t = taskRef.current;
    const effLevel = t ? Math.max(1, Math.min(meta.maxLevel, t.level)) : (p.levels.bellek ?? 1);
    const r = generateMemoryRound(effLevel);
    hadMistake.current = false;
    repeatCount.current = 0;
    setRound(r);
    setWrong(null);
    readSequence(r);
  }, [readSequence]);

  useEffect(() => {
    newRound();
    return () => {
      seqRunId.current += 1;
      timers.clearAll();
      stopAllAudio();
    };
  }, [configVersion, newRound, timers]);

  const onTap = (item: MemoryItem) => {
    if (!round || phase !== 'answer') return;
    const expected = round.sequence[tapped.length];
    if (item.id === expected.id) {
      const next = [...tapped, item];
      setTapped(next);
      if (next.length === round.sequence.length) {
        setPhase('solved');
        stopAllAudio();
        playSuccessChime();
        const leveled = props.onRecord('bellek', {
          hadMistakeThisRound: hadMistake.current,
          repeatCount: repeatCount.current,
          playedLevel: round.level,
        });
        if (leveled) showToast(`Harika! Artık ${Math.min(3, round.level + 1)} öğelik dizi`);
        timers.schedule(newRound, leveled ? 2400 : 1800);
      }
    } else {
      hadMistake.current = true;
      setWrong((w) => ({ id: item.id, n: (w?.n ?? 0) + 1 }));
      setPhase('listening');
      timers.clearAll();
      timers.schedule(() => readSequence(round), 900);
    }
  };

  const repeat = () => {
    if (!round || phase === 'solved') return;
    repeatCount.current += 1;
    readSequence(round);
  };

  const changeLevel = (lvl: number) => {
    props.onUpdateProfile((p) => ({ ...p, levels: { ...p.levels, bellek: lvl } }));
    setConfigVersion((v) => v + 1);
  };

  const level = Math.min(meta.maxLevel, profile.levels.bellek ?? 1);
  const listening = phase === 'listening';

  return (
    <GameShell
      title={meta.title}
      onBack={props.onBack}
      stars={profile.stars.bellek ?? 0}
      level={level}
      maxLevel={meta.maxLevel}
      tip={meta.therapistTip}
      erberStages={meta.erberStages}
      toast={toast}
      adultPanel={
        <LevelPicker level={level} max={meta.maxLevel} onChange={changeLevel} note="Dizi uzunluğu = seviye (1–3)" />
      }
    >
      {round ? (
        <div className="stage">
          <div className="stage__prompt">
            <SpeakerButton playing={readIdx >= 0} onClick={repeat} disabled={phase === 'solved'} label="Diziyi yeniden dinle" />
            <div className="stage__prompt-text">
              <p className="kid-prompt">{listening ? 'Dikkatle dinle…' : phase === 'solved' ? 'Aferin!' : round.prompt}</p>
              <p className="muted">{listening ? 'Dizi bitene kadar bekleyin.' : phase === 'answer' ? 'Sırayla dokun.' : ''}</p>
            </div>
          </div>

          <ol className="seq-slots" aria-label="Sıra kutucukları">
            {round.sequence.map((_, i) => {
              const filled = tapped[i];
              return (
                <li
                  key={i}
                  className={cx(
                    'seq-slot',
                    filled && 'is-filled',
                    readIdx === i && 'is-reading',
                    phase === 'solved' && 'is-done'
                  )}
                >
                  <span className="seq-slot__num">{i + 1}</span>
                  {filled ? (
                    <span className="seq-slot__item" aria-label={filled.label}>
                      {filled.emoji}
                    </span>
                  ) : readIdx === i ? (
                    <Ear size={28} strokeWidth={2.4} aria-hidden />
                  ) : null}
                  {phase === 'solved' ? (
                    <span className="seq-slot__check" aria-hidden>
                      <Check size={14} strokeWidth={3} />
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>

          <div className={cx('options', `options--n${round.tray.length}`, listening && 'is-locked')} role="group" aria-label="Resimler">
            {round.tray.map((item) => {
              const used = tapped.some((t) => t.id === item.id);
              const isWrongNow = wrong?.id === item.id;
              return (
                <button
                  key={`${item.id}-${isWrongNow ? wrong!.n : 0}`}
                  type="button"
                  className={cx('option', used && 'is-correct', isWrongNow && 'is-wrong')}
                  onClick={() => onTap(item)}
                  disabled={listening || used || phase === 'solved'}
                  aria-label={capitalizeTr(item.label)}
                >
                  <ItemVisual emoji={item.emoji} label={item.label} size="lg" framed={false} />
                  <span className="option__label">{capitalizeTr(item.label)}</span>
                </button>
              );
            })}
          </div>
          <p className="sr-only" aria-live="polite">
            {phase === 'solved' ? 'Doğru sıra!' : wrong && listening ? 'Yeniden dinleyelim.' : ''}
          </p>
        </div>
      ) : null}
    </GameShell>
  );
}
