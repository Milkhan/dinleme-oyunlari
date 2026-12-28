import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ClipboardCheck, FileText, Mic, QrCode, SlidersHorizontal } from 'lucide-react';
import { ERBER_LABELS, GAME_CATALOG, MENU_ORDER_0_3, MENU_ORDER_3_6 } from '@/data/activities';
import { DINLE_MAX_LEVEL, DINLE_STARS_PER_LEVEL } from '@/engine/dinleVeYap';
import type { DinleMode, ErberStage, GameId, HomeProgramItem, Profile } from '@/types/game';
import { loadProgramProgress, migrateProgramProgressOnce, type ProgramProgress } from '@/state/programProgress';
import { routePath } from '@/router';
import { ErberTags, StarProgress, cx } from '@/components/common';
import { AppBar, AppBarTool } from '@/components/AppBar';

type ErberFilter = 'all' | ErberStage;

const FILTERS: Array<{ value: ErberFilter; label: string }> = [
  { value: 'all', label: 'Tümü' },
  { value: 'detection', label: ERBER_LABELS.detection.tr },
  { value: 'discrimination', label: ERBER_LABELS.discrimination.tr },
  { value: 'identification', label: ERBER_LABELS.identification.tr },
  { value: 'comprehension', label: ERBER_LABELS.comprehension.tr },
];

export type MenuTool = 'ling6' | 'voice' | 'studio' | 'program' | 'summary' | 'method';

/** Yetişkin araçları: kısa etiket barda, tam ad ipucunda. Yolu olan araç gerçek bağlantıdır. */
const TOOLS: Array<{ id: MenuTool; label: string; title: string; href?: string; icon: typeof Mic }> = [
  { id: 'ling6', label: 'Ling-6', title: 'Ling-6 ses kontrolü', href: routePath({ name: 'ling6' }), icon: ClipboardCheck },
  { id: 'voice', label: 'Ses ayarı', title: 'Ses ayarı', href: routePath({ name: 'voice', tab: 'ayar' }), icon: SlidersHorizontal },
  { id: 'studio', label: 'Stüdyo', title: 'Kayıt stüdyosu', href: routePath({ name: 'voice', tab: 'studyo' }), icon: Mic },
  { id: 'program', label: 'QR program', title: 'Ev programı (QR ile paylaş)', icon: QrCode },
  { id: 'summary', label: 'Özet', title: 'Ev çalışma özeti', href: routePath({ name: 'summary' }), icon: FileText },
  { id: 'method', label: 'Metodoloji', title: 'Metodoloji & Geliştirici', href: routePath({ name: 'method' }), icon: BookOpen },
];

export function HomeMenu(props: {
  profile: Profile;
  onPlay: (id: GameId, item?: HomeProgramItem) => void;
  onTool: (tool: MenuTool) => void;
  onSwitchProfile: () => void;
  onBackToLanding: () => void;
}) {
  const { profile } = props;
  const [filter, setFilter] = useState<ErberFilter>('all');
  const order = profile.ageGroup === '0-3' ? MENU_ORDER_0_3 : MENU_ORDER_3_6;
  const visible = order.filter((id) => filter === 'all' || GAME_CATALOG[id].erberStages.includes(filter));
  const program = profile.activeProgram ?? null;
  const [migratedTick, setMigratedTick] = useState(0);
  useEffect(() => {
    if (!program) return;
    migrateProgramProgressOnce(profile.id, program);
    setMigratedTick((t) => t + 1);
  }, [profile.id, program]);
  const progress = useMemo(
    (): ProgramProgress => (program ? loadProgramProgress(profile.id, program.id) : {}),
    // profil her güncellendiğinde (tur kaydı) veya tek seferlik göçte yeniden okunur
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [program, profile, migratedTick]
  );

  return (
    <div className="page page--home">
      <AppBar
        onHome={props.onBackToLanding}
        profile={profile}
        onSwitchProfile={props.onSwitchProfile}
        tools={TOOLS.map((t) => (
          <AppBarTool
            key={t.id}
            label={t.label}
            title={t.title}
            href={t.href}
            icon={<t.icon size={18} strokeWidth={2.2} aria-hidden />}
            onClick={() => props.onTool(t.id)}
          />
        ))}
      />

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
              {program.items.map((it, idx) => {
                const meta = GAME_CATALOG[it.gameId];
                const taskKey = it.itemId ?? it.gameId;
                const done = progress[taskKey] ?? progress[it.gameId] ?? 0;
                const pct = Math.min(100, Math.round((done / it.targetRounds) * 100));
                const finished = meta.scored && done >= it.targetRounds;
                const playable = meta.ageGroups.includes(profile.ageGroup);
                const modeLabel =
                  it.gameId === 'dinle' && it.mode
                    ? it.mode === 'bahce'
                      ? 'Bahçe'
                      : 'Koy'
                    : it.gameId === 'ses' && it.pairKey
                      ? it.pairKey === 'mix'
                        ? 'Karışık'
                        : it.pairKey.toUpperCase()
                      : null;
                return (
                  <li key={it.itemId ?? `${it.gameId}-${idx}`}>
                    <button
                      type="button"
                      className={cx('program-item', finished && 'is-done')}
                      onClick={() => props.onPlay(it.gameId, it)}
                      disabled={!playable}
                    >
                      <span className="program-item__emoji" aria-hidden>
                        {meta.emoji}
                      </span>
                      <span className="program-item__body">
                        <span className="program-item__title">
                          {meta.title}
                          {modeLabel ? ` · ${modeLabel}` : ''}
                        </span>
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
              const dinleMode: DinleMode = profile.prefs.dinleMode;
              const curLevel = id === 'dinle' ? profile.dinleProgress[dinleMode].level : profile.levels[id];
              const maxLevel = id === 'dinle' ? DINLE_MAX_LEVEL[dinleMode] : meta.maxLevel;
              const stars = id === 'dinle' ? profile.dinleProgress[dinleMode].totalStars : (profile.stars[id] ?? 0);
              const perCup = id === 'dinle' ? DINLE_STARS_PER_LEVEL[dinleMode] : 4;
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
                            Sv. {curLevel}
                            <span className="level-badge__max">/{maxLevel}</span>
                          </span>
                          <StarProgress stars={stars} perCup={perCup} compact />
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
