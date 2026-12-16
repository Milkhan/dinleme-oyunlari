import { useMemo, useState } from 'react';
import { BookOpen, ClipboardCheck, FileText, Home, Mic, QrCode, SlidersHorizontal, Users } from 'lucide-react';
import { ERBER_LABELS, GAME_CATALOG, MENU_ORDER_0_3, MENU_ORDER_3_6 } from '@/data/activities';
import type { ErberStage, GameId, Profile } from '@/types/game';
import { loadProgramProgress, type ProgramProgress } from '@/state/programProgress';
import { ErberTags, StarProgress, cx } from '@/components/common';

type ErberFilter = 'all' | ErberStage;

const FILTERS: Array<{ value: ErberFilter; label: string }> = [
  { value: 'all', label: 'Tümü' },
  { value: 'detection', label: ERBER_LABELS.detection.tr },
  { value: 'discrimination', label: ERBER_LABELS.discrimination.tr },
  { value: 'identification', label: ERBER_LABELS.identification.tr },
  { value: 'comprehension', label: ERBER_LABELS.comprehension.tr },
];

export type MenuTool = 'ling6' | 'voice' | 'studio' | 'program' | 'summary' | 'method';

export function HomeMenu(props: {
  profile: Profile;
  onPlay: (id: GameId) => void;
  onTool: (tool: MenuTool) => void;
  onSwitchProfile: () => void;
  onBackToLanding: () => void;
}) {
  const { profile } = props;
  const [filter, setFilter] = useState<ErberFilter>('all');
  const order = profile.ageGroup === '0-3' ? MENU_ORDER_0_3 : MENU_ORDER_3_6;
  const visible = order.filter((id) => filter === 'all' || GAME_CATALOG[id].erberStages.includes(filter));
  const program = profile.activeProgram ?? null;
  const progress = useMemo(
    (): ProgramProgress => (program ? loadProgramProgress(profile.id, program.id) : {}),
    // profil her güncellendiğinde (tur kaydı) yeniden okunur
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [program, profile]
  );

  const tools: Array<{ id: MenuTool; label: string; icon: typeof Mic }> = [
    { id: 'ling6', label: 'Ling-6 kontrolü', icon: ClipboardCheck },
    { id: 'voice', label: 'Ses ayarı', icon: SlidersHorizontal },
    { id: 'studio', label: 'Kayıt stüdyosu', icon: Mic },
    { id: 'program', label: 'Ev programı (QR)', icon: QrCode },
    { id: 'summary', label: 'Ev çalışma özeti', icon: FileText },
    { id: 'method', label: 'Metodoloji', icon: BookOpen },
  ];

  return (
    <div className="page page--home">
      <header className="home-head">
        <button type="button" className="who" onClick={props.onSwitchProfile} aria-label="Kişi değiştir">
          <span className="who__avatar" aria-hidden>
            {profile.avatar}
          </span>
          <span className="who__text">
            <span className="who__name">{profile.name}</span>
            <span className="who__meta">
              {profile.ageGroup} yaş · <Users size={14} aria-hidden /> değiştir
            </span>
          </span>
        </button>
        <nav className="toolbar" aria-label="Yetişkin araçları">
          <button type="button" className="tool-btn" onClick={props.onBackToLanding}>
            <Home size={20} aria-hidden />
            <span>Ana sayfa</span>
          </button>
          {tools.map((t) => (
            <button key={t.id} type="button" className="tool-btn" onClick={() => props.onTool(t.id)}>
              <t.icon size={20} aria-hidden />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      </header>

      <div className="page__content">
        {profile.ageGroup === '0-3' ? (
          <div className="parent-note">
            <strong>0–3 yaş için not:</strong> Bu yaşta ekran bir oyuncak değil, birlikte oynamanın aracıdır. Çocuğu
            kucağınıza alın, sesi siz de taklit edin, yüzünüze bakmasını ve sesle karşılık vermesini bekleyin. Kısa (5–10
            dakika) ve keyifli tutun.
          </div>
        ) : null}

        {program ? (
          <section className="program-card" aria-labelledby="program-title">
            <div className="program-card__head">
              <div>
                <p className="kicker">Terapist ev programı</p>
                <h2 id="program-title" className="program-card__title">
                  {program.title}
                </h2>
                <p className="muted small">
                  {program.therapistName ? `${program.therapistName} · ` : ''}haftalık hedef {program.weeklyMinutesGoal} dk
                </p>
              </div>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => props.onTool('program')}>
                Yönet
              </button>
            </div>
            <ul className="program-card__items">
              {program.items.map((it) => {
                const meta = GAME_CATALOG[it.gameId];
                const done = progress[it.gameId] ?? 0;
                const pct = Math.min(100, Math.round((done / it.targetRounds) * 100));
                const finished = meta.scored && done >= it.targetRounds;
                const playable = meta.ageGroups.includes(profile.ageGroup);
                return (
                  <li key={it.gameId}>
                    <button
                      type="button"
                      className={cx('program-item', finished && 'is-done')}
                      onClick={() => props.onPlay(it.gameId)}
                      disabled={!playable}
                    >
                      <span className="program-item__emoji" aria-hidden>
                        {meta.emoji}
                      </span>
                      <span className="program-item__body">
                        <span className="program-item__title">{meta.title}</span>
                        <span className="program-item__meta">
                          {meta.maxLevel > 1 ? `Seviye ${it.level} · ` : ''}
                          {meta.scored ? `${Math.min(done, it.targetRounds)}/${it.targetRounds} tur` : 'serbest keşif'}
                          {it.note ? ` · ${it.note}` : ''}
                        </span>
                        {meta.scored ? (
                          <span className="meter meter--sm" aria-hidden>
                            <span className="meter__fill" style={{ width: `${pct}%` }} />
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <div className="section-head">
          <h2 className="section-title">Etkinlikler</h2>
          <div className="filter" role="group" aria-label="Erber basamağı">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                className={cx('chip', filter === f.value && 'is-active', f.value !== 'all' && `chip--${f.value}`)}
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="muted">Bu basamakta bu yaş grubuna uygun etkinlik yok.</p>
        ) : (
          <ul className="activity-grid">
            {visible.map((id) => {
              const meta = GAME_CATALOG[id];
              return (
                <li key={id}>
                  <button type="button" className="activity-card" onClick={() => props.onPlay(id)}>
                    <span className="activity-card__art" aria-hidden>
                      {meta.emoji}
                    </span>
                    <span className="activity-card__body">
                      <span className="activity-card__title">{meta.title}</span>
                      <span className="activity-card__desc">{meta.shortDesc}</span>
                      <ErberTags stages={meta.erberStages} />
                    </span>
                    <span className="activity-card__foot">
                      {meta.scored ? (
                        <>
                          <span className="level-badge level-badge--sm">
                            Sv. {profile.levels[id]}
                            <span className="level-badge__max">/{meta.maxLevel}</span>
                          </span>
                          <StarProgress stars={profile.stars[id] ?? 0} compact />
                        </>
                      ) : (
                        <span className="pill">Keşif · puansız</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
