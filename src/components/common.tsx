import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Eye, EyeOff, Star, Trophy, Volume2, X } from 'lucide-react';
import { TimerRegistry } from '@/engine/timers';
import { stopAllAudio } from '@/audio/audioEngine';
import { ERBER_LABELS } from '@/data/activities';
import type { DinleMode, ErberStage, GameId, HomeProgramItem, Profile } from '@/types/game';

/* ------------------------------------------------------------------ */
/* Ortak tipler                                                         */
/* ------------------------------------------------------------------ */

export interface RoundOutcome {
  hadMistakeThisRound: boolean;
  repeatCount: number;
  /** Turun gerçekten oynandığı seviye (tur açıkken program/seviye değişirse yanlış göreve yazılmaz) */
  playedLevel?: number;
}

/** Oyun ekranlarının App'ten aldığı ortak bağlantılar */
export interface GameBridge {
  profile: Profile;
  activeTask?: HomeProgramItem | null;
  onBack: () => void;
  /** Turu kaydeder; seviye atlandıysa true döner */
  onRecord: (gameId: GameId, outcome: RoundOutcome) => boolean;
  onRecordDinle?: (mode: DinleMode, outcome: RoundOutcome) => boolean;
  onUpdateProfile: (fn: (p: Profile) => Profile) => void;
}

/* ------------------------------------------------------------------ */
/* Zamanlayıcı kancası                                                  */
/* ------------------------------------------------------------------ */

/**
 * Ekran başına tek TimerRegistry. Ekran kapanınca bütün bekleyen işler
 * ve çalan sesler iptal edilir (Şartname 2.4).
 */
export function useTimerRegistry(): TimerRegistry {
  const ref = useRef<TimerRegistry | null>(null);
  if (!ref.current) ref.current = new TimerRegistry();
  useEffect(() => {
    const reg = ref.current!;
    return () => {
      reg.clearAll();
      stopAllAudio();
    };
  }, []);
  return ref.current;
}

/** Konuşma süresi tahmini (ses düğmesi halkalarının ne kadar döneceği için) */
export function estimateSpeechMs(text: string, rate = 0.85): number {
  const base = 700 + Array.from(text).length * 95;
  return Math.round(base / Math.max(0.4, rate));
}

/* ------------------------------------------------------------------ */
/* Küçük yardımcılar                                                    */
/* ------------------------------------------------------------------ */

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function capitalizeTr(s: string): string {
  if (!s) return s;
  return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
}

export function formatDateTr(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ */
/* Yapışkan üst bar yüksekliği                                          */
/* ------------------------------------------------------------------ */

/**
 * Üst barın gerçek yüksekliğini ölçüp kök öğeye `--sticky-offset` olarak yazar.
 * Bar yapışkan değilse (ör. dar ekranda akışta kalan iki katlı bar) 0 yazılır.
 * Bağlantı atlamaları (scroll-margin-top) ve yapışkan yan paneller bu değeri kullanır;
 * böylece hiçbir içerik barın altında kalmaz, sabit piksel tahmini gerekmez.
 */
export function useStickyOffset<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => {
      const pos = getComputedStyle(el).position;
      const h = pos === 'sticky' || pos === 'fixed' ? Math.ceil(el.getBoundingClientRect().height) : 0;
      root.style.setProperty('--sticky-offset', `${h}px`);
    };
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
      root.style.setProperty('--sticky-offset', '0px');
    };
  }, []);
  return ref;
}

/* ------------------------------------------------------------------ */
/* Ekran başlığı                                                        */
/* ------------------------------------------------------------------ */

export function ScreenHeader(props: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
  kid?: boolean;
}) {
  const ref = useStickyOffset<HTMLElement>();
  return (
    <header ref={ref} className={cx('topbar', props.kid && 'topbar--kid')}>
      {props.onBack ? (
        <button type="button" className="icon-btn" onClick={props.onBack} aria-label={props.backLabel ?? 'Geri dön'}>
          <ArrowLeft size={24} strokeWidth={2.4} aria-hidden />
        </button>
      ) : (
        <span className="topbar__spacer" aria-hidden />
      )}
      <div className="topbar__titles">
        <h1 className="topbar__title">{props.title}</h1>
        {props.subtitle ? <p className="topbar__subtitle">{props.subtitle}</p> : null}
      </div>
      <div className="topbar__right">{props.right}</div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* 128 px ses düğmesi — çalarken genişleyen 2 halka                     */
/* ------------------------------------------------------------------ */

export function SpeakerButton(props: {
  playing: boolean;
  onClick: () => void;
  label?: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      className={cx('speaker', props.playing && 'is-playing', props.compact && 'speaker--compact')}
      onClick={props.onClick}
      disabled={props.disabled}
      aria-label={props.label ?? 'Sesi yeniden dinle'}
    >
      <span className="speaker__ring" aria-hidden />
      <span className="speaker__ring speaker__ring--late" aria-hidden />
      <span className="speaker__core" aria-hidden>
        <Volume2 size={props.compact ? 36 : 56} strokeWidth={2.4} />
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Yıldız ilerlemesi (4 yıldız = 1 kupa)                                */
/* ------------------------------------------------------------------ */

export function StarProgress({
  stars,
  compact,
  perCup = 4,
}: {
  stars: number;
  compact?: boolean;
  perCup?: number;
}) {
  const inCycle = stars % perCup;
  const cups = Math.floor(stars / perCup);
  const slots = Array.from({ length: perCup }, (_, i) => i);
  return (
    <div className={cx('stars', compact && 'stars--compact')} aria-label={`${inCycle} yıldız, ${cups} kupa`}>
      {slots.map((i) => (
        <Star
          key={i}
          size={compact ? 16 : 22}
          strokeWidth={2.2}
          className={cx('stars__star', i < inCycle && 'is-on')}
          aria-hidden
        />
      ))}
      <span className="stars__cups">
        <Trophy size={compact ? 15 : 20} strokeWidth={2.2} aria-hidden />
        <span>{cups}</span>
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Seçim çipleri                                                        */
/* ------------------------------------------------------------------ */

export function ChipGroup<T extends string | number>(props: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string; hint?: string }>;
  onChange: (v: T) => void;
  hideLabel?: boolean;
}) {
  return (
    <div className="chip-group" role="group" aria-label={props.label}>
      {!props.hideLabel ? <span className="chip-group__label">{props.label}</span> : null}
      <div className="chip-group__row">
        {props.options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            className={cx('chip', o.value === props.value && 'is-active')}
            aria-pressed={o.value === props.value}
            title={o.hint}
            onClick={() => props.onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function LevelPicker(props: { level: number; max: number; onChange: (lvl: number) => void; note?: string }) {
  if (props.max <= 1) return null;
  return (
    <div className="chip-group" role="group" aria-label="Seviye">
      <span className="chip-group__label">Seviye</span>
      <div className="chip-group__row">
        {Array.from({ length: props.max }, (_, i) => i + 1).map((lvl) => (
          <button
            key={lvl}
            type="button"
            className={cx('chip chip--round', lvl === props.level && 'is-active')}
            aria-pressed={lvl === props.level}
            aria-label={`Seviye ${lvl}`}
            onClick={() => props.onChange(lvl)}
          >
            {lvl}
          </button>
        ))}
      </div>
      {props.note ? <p className="chip-group__note">{props.note}</p> : null}
    </div>
  );
}

export function ErberTags({ stages }: { stages: ErberStage[] }) {
  return (
    <span className="erber-tags">
      {stages.map((s) => (
        <span key={s} className={`erber-tag erber-tag--${s}`}>
          {ERBER_LABELS[s].tr}
        </span>
      ))}
    </span>
  );
}

/** Yönerge / soru metnini varsayılan gizli gösteren yetişkin düğmesi */
export function RevealText(props: { text: string; shown: boolean; onToggle: () => void; label?: string }) {
  return (
    <div className="reveal">
      <button type="button" className="btn btn--ghost btn--sm" aria-expanded={props.shown} onClick={props.onToggle}>
        {props.shown ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        {props.shown ? 'Yazıyı gizle' : props.label ?? 'Yönergeyi yazıyla göster'}
      </button>
      {props.shown ? (
        <p className="reveal__text" aria-live="polite">
          {props.text}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bildirim (toast)                                                     */
/* ------------------------------------------------------------------ */

export function useToast(): [string | null, (msg: string, ms?: number) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  const tRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (tRef.current) clearTimeout(tRef.current);
    },
    []
  );
  const show = useCallback((m: string, ms = 2600) => {
    setMsg(m);
    if (tRef.current) clearTimeout(tRef.current);
    tRef.current = setTimeout(() => setMsg(null), ms);
  }, []);
  return [msg, show];
}

export function Toast({ message }: { message: string | null }) {
  return (
    <div className="toast-region" aria-live="polite" role="status">
      {message ? <div className="toast">{message}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Oyun iskeleti: çocuk sahnesi + yetişkin paneli                        */
/* ------------------------------------------------------------------ */

export function GameShell(props: {
  title: string;
  onBack: () => void;
  stars?: number;
  starsPerCup?: number;
  level?: number;
  maxLevel?: number;
  headerRight?: ReactNode;
  adultPanel?: ReactNode;
  tip?: string;
  erberStages?: ErberStage[];
  children: ReactNode;
  toast?: string | null;
}) {
  const [adultOpen, setAdultOpen] = useState(false);
  return (
    <div className="game">
      <ScreenHeader
        kid
        title={props.title}
        onBack={props.onBack}
        backLabel="Menüye dön"
        right={
          <div className="game__meta">
            {props.level && props.maxLevel && props.maxLevel > 1 ? (
              <span className="level-badge" aria-label={`Seviye ${props.level} / ${props.maxLevel}`}>
                Sv. {props.level}
                <span className="level-badge__max">/{props.maxLevel}</span>
              </span>
            ) : null}
            {typeof props.stars === 'number' ? (
              <StarProgress stars={props.stars} compact perCup={props.starsPerCup} />
            ) : null}
            {props.headerRight}
          </div>
        }
      />
      <div className="game__body">
        <main className="game__stage">{props.children}</main>
        {props.adultPanel || props.tip ? (
          <aside className={cx('adult-panel', adultOpen && 'is-open')} aria-label="Yetişkin paneli">
            <button
              type="button"
              className="adult-panel__toggle"
              aria-expanded={adultOpen}
              onClick={() => setAdultOpen((v) => !v)}
            >
              <span>Yetişkin paneli</span>
              <span className="adult-panel__hint">{adultOpen ? 'Kapat' : 'Seviye ve ayarlar'}</span>
            </button>
            <div className="adult-panel__content">
              {props.adultPanel}
              {props.tip ? (
                <div className="tip-card">
                  <strong>Uzman ipucu</strong>
                  <p>{props.tip}</p>
                  {props.erberStages ? <ErberTags stages={props.erberStages} /> : null}
                </div>
              ) : null}
            </div>
          </aside>
        ) : null}
      </div>
      <Toast message={props.toast ?? null} />
    </div>
  );
}

/** Modal iletişim kutusu (odak yönetimi + Esc ile kapanma) */
export function Modal(props: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') props.onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="modal-backdrop" onClick={props.onClose}>
      <div
        ref={ref}
        className={cx('modal', props.wide && 'modal--wide')}
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal__head">
          <h2 className="modal__title">{props.title}</h2>
          <button type="button" className="icon-btn" onClick={props.onClose} aria-label="Kapat">
            <X size={22} strokeWidth={2.4} aria-hidden />
          </button>
        </div>
        <div className="modal__body">{props.children}</div>
      </div>
    </div>
  );
}
