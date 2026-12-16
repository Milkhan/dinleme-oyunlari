import { useMemo, useState } from 'react';
import { BellOff, Check, ClipboardList, HandMetal, Mic, RotateCcw, VolumeX, X } from 'lucide-react';
import { LING6_SPECS } from '@/data/phonology';
import { appendLing6Session } from '@/engine/storage';
import { shuffle } from '@/engine/random';
import type { Ling6Entry, Ling6Session, Profile } from '@/types/game';
import { ChipGroup, ScreenHeader, cx, formatDateTr } from '@/components/common';

type Sound = Ling6Entry['sound'];
type Condition = Ling6Session['condition'];

interface Trial {
  sound: Sound;
  isCatch: boolean;
}

const DISTANCES = [0.5, 1, 2, 3, 4];
const CONDITIONS: Array<{ value: Condition; label: string }> = [
  { value: 'free-field', label: 'İki kulak birlikte' },
  { value: 'left', label: 'Yalnız sol' },
  { value: 'right', label: 'Yalnız sağ' },
];

/** 6 ses karışık sırada + ilk deneme dışında rastgele 2 sessiz (catch) deneme */
export function buildLing6Trials(rng: () => number = Math.random): Trial[] {
  const base: Trial[] = shuffle(
    LING6_SPECS.map((s) => ({ sound: s.sound as Sound, isCatch: false })),
    rng
  );
  for (let k = 0; k < 2; k++) {
    const pos = 1 + Math.floor(rng() * base.length); // 1..len (ilk deneme hiçbir zaman sessiz değil)
    base.splice(pos, 0, { sound: 'sessiz', isCatch: true });
  }
  return base;
}

function conditionLabel(c: Condition): string {
  return CONDITIONS.find((x) => x.value === c)?.label ?? c;
}

export function Ling6Screen(props: {
  profile: Profile;
  onBack: () => void;
  onUpdateProfile: (fn: (p: Profile) => Profile) => void;
}) {
  const [phase, setPhase] = useState<'setup' | 'run' | 'done'>('setup');
  const [distance, setDistance] = useState(1);
  const [condition, setCondition] = useState<Condition>('free-field');
  const [notes, setNotes] = useState('');
  const [trials, setTrials] = useState<Trial[]>([]);
  const [idx, setIdx] = useState(0);
  const [entries, setEntries] = useState<Ling6Entry[]>([]);
  const [lastSession, setLastSession] = useState<Ling6Session | null>(null);

  const start = () => {
    setTrials(buildLing6Trials());
    setIdx(0);
    setEntries([]);
    setPhase('run');
  };

  const answer = (detected: boolean) => {
    const t = trials[idx];
    const nextEntries = [...entries, { sound: t.sound, detected, isCatchTrial: t.isCatch }];
    setEntries(nextEntries);
    if (idx + 1 < trials.length) {
      setIdx(idx + 1);
      return;
    }
    const now = new Date();
    const session: Ling6Session = {
      id: `l6_${now.getTime()}`,
      date: now.toISOString().slice(0, 10),
      timestamp: now.toISOString(),
      distanceMeters: distance,
      condition,
      notes: notes.trim().slice(0, 200),
      entries: nextEntries,
    };
    props.onUpdateProfile((p) => appendLing6Session(p, session));
    setLastSession(session);
    setPhase('done');
  };

  const undo = () => {
    if (idx === 0) return;
    setIdx(idx - 1);
    setEntries(entries.slice(0, -1));
  };

  const trial = trials[idx];
  const spec = trial && !trial.isCatch ? LING6_SPECS.find((s) => s.sound === trial.sound) : undefined;

  return (
    <div className="page">
      <ScreenHeader
        title="Ling-6 Ses Kontrolü"
        subtitle={`${props.profile.avatar} ${props.profile.name} · ebeveyn rehberli, canlı ses`}
        onBack={props.onBack}
      />
      <div className="page__content page__content--narrow">
        <div className="callout callout--info">
          <VolumeX size={20} aria-hidden />
          <div>
            <strong>Tablet ses çalmaz.</strong> Sesleri siz kendi sesinizle, doğal düzeyde söylersiniz. Uygulama yalnızca
            sırayı, mesafeyi ve sessiz denemeleri yönetir. Bu bir işitme testi değildir; günlük cihaz kontrolüne yardımcı
            bir ev listesidir.
          </div>
        </div>

        {phase === 'setup' ? (
          <section className="card">
            <h2 className="card__title">Hazırlık</h2>
            <ol className="check-list check-list--num">
              <li>Çocuğun arkasında ya da yanında durun; ağzınızı elinizle veya bir kâğıtla örtün (dudak okuma olmasın).</li>
              <li>Her sesi yaklaşık 2 saniye söyleyin; çocuk duyunca el kaldırsın, blok atsın ya da sesi tekrar etsin.</li>
              <li>Ekranda “Sessiz deneme” çıktığında hiçbir şey söylemeyin; yalnızca bekleyip çocuğun tepkisini izleyin.</li>
            </ol>
            <ChipGroup
              label="Mesafe"
              value={distance}
              options={DISTANCES.map((d) => ({ value: d, label: `${d.toLocaleString('tr-TR')} m` }))}
              onChange={setDistance}
            />
            <ChipGroup label="Dinleme koşulu" value={condition} options={CONDITIONS} onChange={setCondition} />
            <label className="field">
              <span className="field__label">Not (isteğe bağlı)</span>
              <input
                className="input"
                value={notes}
                maxLength={200}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Örn. sabah, yeni pil takıldı"
              />
            </label>
            <button type="button" className="btn btn--primary btn--lg btn--block" onClick={start}>
              <Mic size={20} aria-hidden /> Kontrolü başlat
            </button>
          </section>
        ) : null}

        {phase === 'run' && trial ? (
          <section className={cx('card ling-run', trial.isCatch && 'ling-run--catch')} aria-live="polite">
            <div className="ling-run__progress" aria-label={`Deneme ${idx + 1} / ${trials.length}`}>
              {trials.map((_, i) => (
                <span key={i} className={cx('ling-dot', i < idx && 'is-done', i === idx && 'is-current')} />
              ))}
            </div>
            {trial.isCatch ? (
              <>
                <div className="ling-run__sound ling-run__sound--catch">
                  <BellOff size={56} strokeWidth={2.2} aria-hidden />
                </div>
                <h2 className="ling-run__title">Sessiz deneme</h2>
                <p className="ling-run__tip">
                  Hiçbir şey söylemeyin. Ağzınızı örtülü tutup 3–4 saniye bekleyin. Çocuk yine de “duydum” tepkisi verdi mi?
                </p>
              </>
            ) : (
              <>
                <div className="ling-run__sound">{spec?.display}</div>
                <h2 className="ling-run__title">Şimdi bu sesi söyleyin</h2>
                <p className="ling-run__tip">{spec?.pronunciationTip}</p>
                <p className="ling-run__band">{spec?.freqBand}</p>
              </>
            )}
            <p className="ling-run__meta">
              {distance.toLocaleString('tr-TR')} m · {conditionLabel(condition)}
            </p>
            <div className="ling-run__actions">
              <button type="button" className="btn btn--ok btn--xl" onClick={() => answer(true)}>
                <HandMetal size={22} aria-hidden /> Tepki verdi
              </button>
              <button type="button" className="btn btn--neutral btn--xl" onClick={() => answer(false)}>
                <X size={22} aria-hidden /> Tepki yok
              </button>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={undo} disabled={idx === 0}>
              <RotateCcw size={16} aria-hidden /> Önceki denemeyi düzelt
            </button>
          </section>
        ) : null}

        {phase === 'done' && lastSession ? (
          <section className="card">
            <h2 className="card__title">Bugünkü kontrol kaydedildi</h2>
            <Ling6SessionView session={lastSession} />
            <p className="muted">
              Bir ya da daha fazla seste tepki yoksa cihazın pilini/şarjını ve takılı olduğunu kontrol edin; sorun birkaç
              gün sürerse odyoloğunuza danışın.
            </p>
            <div className="btn-row">
              <button type="button" className="btn btn--primary" onClick={() => setPhase('setup')}>
                <RotateCcw size={18} aria-hidden /> Yeni kontrol
              </button>
              <button type="button" className="btn btn--ghost" onClick={props.onBack}>
                Menüye dön
              </button>
            </div>
          </section>
        ) : null}

        <Ling6History history={props.profile.ling6History} />
      </div>
    </div>
  );
}

function Ling6SessionView({ session }: { session: Ling6Session }) {
  const real = session.entries.filter((e) => !e.isCatchTrial);
  const catches = session.entries.filter((e) => e.isCatchTrial);
  const falseAlarms = catches.filter((e) => e.detected).length;
  return (
    <div className="ling-session">
      <div className="ling-sounds">
        {LING6_SPECS.map((s) => {
          const e = real.find((x) => x.sound === s.sound);
          const ok = e?.detected;
          return (
            <span key={s.sound} className={cx('ling-sound', ok ? 'is-ok' : 'is-miss')}>
              {ok ? <Check size={14} strokeWidth={3} aria-hidden /> : <X size={14} strokeWidth={3} aria-hidden />}
              {s.display}
              <span className="sr-only">{ok ? 'tepki var' : 'tepki yok'}</span>
            </span>
          );
        })}
      </div>
      <p className="ling-session__meta">
        {session.distanceMeters.toLocaleString('tr-TR')} m · {conditionLabel(session.condition)} · Sessiz deneme:{' '}
        <strong>
          {catches.length - falseAlarms}/{catches.length} sakin
        </strong>
        {falseAlarms > 0 ? ' (sessizken tepki verdi; tahmin ediyor olabilir)' : ''}
      </p>
      {session.notes ? <p className="ling-session__note">Not: {session.notes}</p> : null}
    </div>
  );
}

function Ling6History({ history }: { history: Ling6Session[] }) {
  const items = useMemo(() => history.slice(0, 12), [history]);
  return (
    <section className="card">
      <h2 className="card__title">
        <ClipboardList size={20} aria-hidden /> Geçmiş kontroller
      </h2>
      {items.length === 0 ? (
        <p className="muted">Henüz kayıt yok. İlk kontrolü yaptığınızda burada listelenir.</p>
      ) : (
        <ul className="history-list">
          {items.map((s) => (
            <li key={s.id} className="history-item">
              <span className="history-item__date">{formatDateTr(s.timestamp)}</span>
              <Ling6SessionView session={s} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
