import { useMemo, useState } from 'react';
import { FileDown, Loader2, Trophy } from 'lucide-react';
import { ERBER_LABELS, GAME_CATALOG } from '@/data/activities';
import { CONFUSABLE_PAIRS, LING6_SPECS } from '@/data/phonology';
import { DINLE_MAX_LEVEL } from '@/engine/dinleVeYap';
import { computeGameCups } from '@/engine/storage';
import type { ErberStage, GameId, Profile } from '@/types/game';
import { CLINICIAN_CONFIG } from '@/config/clinician';
import { ErberTags, ScreenHeader, cx, formatDateTr, useToast, Toast } from '@/components/common';

type Audience = 'parent' | 'specialist';

const LING6_COND_LABELS: Record<'free-field' | 'left' | 'right', string> = {
  'free-field': 'Serbest alan',
  left: 'Sol kulak',
  right: 'Sağ kulak',
};

const STAGES: ErberStage[] = ['detection', 'discrimination', 'identification', 'comprehension'];

export function SummaryScreen(props: { profile: Profile; onBack: () => void }) {
  const { profile } = props;
  const [tab, setTab] = useState<Audience>('parent');
  const [busy, setBusy] = useState<Audience | null>(null);
  const [toast, showToast] = useToast();

  const gameIds = useMemo(
    () => (Object.keys(GAME_CATALOG) as GameId[]).filter((id) => GAME_CATALOG[id].ageGroups.includes(profile.ageGroup)),
    [profile.ageGroup]
  );

  const download = async (aud: Audience) => {
    setBusy(aud);
    try {
      // pdfmake büyük olduğu için yalnız gerektiğinde yüklenir
      const mod = await import('@/reports/pdfReport');
      mod.downloadSummaryPdf(profile, aud);
      showToast('PDF indirildi');
    } catch {
      showToast('PDF oluşturulamadı.');
    } finally {
      setBusy(null);
    }
  };

  const totalRounds = gameIds.reduce((n, id) => n + profile.stats[id].firstTryOk + profile.stats[id].firstTryFail, 0);

  return (
    <div className="page">
      <ScreenHeader
        title="Ev Çalışma Özeti"
        subtitle={`${profile.avatar} ${profile.name} · ${profile.ageGroup} yaş · son çalışma: ${formatDateTr(profile.lastPlayedAt)}`}
        onBack={props.onBack}
      />
      <div className="page__content">
        <div className="tabs" role="tablist" aria-label="Görünüm">
          <button type="button" role="tab" aria-selected={tab === 'parent'} className={cx('tab', tab === 'parent' && 'is-active')} onClick={() => setTab('parent')}>
            Ebeveyn özeti
          </button>
          <button type="button" role="tab" aria-selected={tab === 'specialist'} className={cx('tab', tab === 'specialist' && 'is-active')} onClick={() => setTab('specialist')}>
            Uzman görünümü
          </button>
        </div>

        <div className="summary-actions">
          <p className="muted small">
            {tab === 'parent'
              ? 'Ne çalışıldığını ve kaç tur yapıldığını gösterir; puan ya da tanı içermez.'
              : 'İlk deneme doğrusu, tekrar sayısı, Erber dağılımı ve ses çifti karışıklıkları.'}
          </p>
          <button type="button" className="btn btn--primary" onClick={() => void download(tab)} disabled={busy !== null}>
            {busy === tab ? <Loader2 size={18} className="spin" aria-hidden /> : <FileDown size={18} aria-hidden />}
            {tab === 'parent' ? 'Ebeveyn PDF’i indir (A4)' : 'Uzman PDF’i indir (A4)'}
          </button>
        </div>

        {tab === 'parent' ? (
          <>
            <div className="kpi-row">
              <div className="kpi">
                <span className="kpi__value">{totalRounds}</span>
                <span className="kpi__label">tamamlanan tur</span>
              </div>
              <div className="kpi">
                <span className="kpi__value">{gameIds.filter((id) => profile.stats[id].totalSessions > 0).length}</span>
                <span className="kpi__label">çalışılan etkinlik</span>
              </div>
              <div className="kpi">
                <span className="kpi__value">{profile.ling6History.length}</span>
                <span className="kpi__label">Ling-6 kontrolü</span>
              </div>
            </div>
            <div className="summary-grid">
              {gameIds.map((id) => {
                const meta = GAME_CATALOG[id];
                const st = profile.stats[id];
                const rounds = st.firstTryOk + st.firstTryFail;
                const cups = computeGameCups(profile, id);
                const levelText =
                  id === 'dinle'
                    ? `Koy ${profile.dinleProgress.koy.level}/${DINLE_MAX_LEVEL.koy} · Bahçe ${profile.dinleProgress.bahce.level}/${DINLE_MAX_LEVEL.bahce}`
                    : `Seviye ${profile.levels[id]}/${meta.maxLevel}`;
                return (
                  <article key={id} className={cx('summary-card', rounds === 0 && meta.scored && 'is-empty')}>
                    <span className="summary-card__emoji" aria-hidden>
                      {meta.emoji}
                    </span>
                    <div className="summary-card__body">
                      <h3 className="summary-card__title">{meta.title}</h3>
                      {meta.scored ? (
                        <p className="summary-card__meta">
                          {levelText} · {rounds} tur ·{' '}
                          <span className="inline-icon">
                            <Trophy size={14} aria-hidden /> {cups}
                          </span>
                        </p>
                      ) : (
                        <p className="summary-card__meta">Serbest keşif (puansız)</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <SpecialistView profile={profile} gameIds={gameIds} />
        )}

        <p className="legal-note">{CLINICIAN_CONFIG.legal.scopeBanner}</p>
      </div>
      <Toast message={toast} />
    </div>
  );
}

function SpecialistView({ profile, gameIds }: { profile: Profile; gameIds: GameId[] }) {
  const erber = STAGES.map((stage) => {
    let ok = 0;
    let tot = 0;
    for (const id of gameIds) {
      if (GAME_CATALOG[id].erberStages.includes(stage)) {
        ok += profile.stats[id].firstTryOk;
        tot += profile.stats[id].firstTryOk + profile.stats[id].firstTryFail;
      }
    }
    return { stage, ok, tot };
  });
  const maxTot = Math.max(1, ...erber.map((e) => e.tot));

  // Ses çifti karışıklık tablosu: L1-3 sözcük ayırt etme ile L4 ilk-ses/harf ayrı tutulur
  const { pairs, initialSoundPairs } = useMemo(() => {
    const wordMap = new Map<string, { ok: number; total: number; confusions: Map<string, number> }>();
    const l4Map = new Map<string, { ok: number; total: number; confusions: Map<string, number> }>();
    for (const rec of profile.confusionLog) {
      const targetMap = rec.taskType === 'initial-sound' ? l4Map : wordMap;
      const cur = targetMap.get(rec.pairKey) ?? { ok: 0, total: 0, confusions: new Map<string, number>() };
      cur.total++;
      if (rec.correct) cur.ok++;
      else {
        const k = `${rec.target} → ${rec.chosen}`;
        cur.confusions.set(k, (cur.confusions.get(k) ?? 0) + 1);
      }
      targetMap.set(rec.pairKey, cur);
    }
    return {
      pairs: CONFUSABLE_PAIRS.filter((g) => wordMap.has(g.key)).map((g) => ({ group: g, ...wordMap.get(g.key)! })),
      initialSoundPairs: CONFUSABLE_PAIRS.filter((g) => l4Map.has(g.key)).map((g) => ({ group: g, ...l4Map.get(g.key)! })),
    };
  }, [profile.confusionLog]);

  return (
    <div className="specialist">
      <section className="card">
        <h2 className="card__title">Etkinlik ayrıntısı</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Etkinlik</th>
                <th scope="col">Erber basamağı</th>
                <th scope="col" className="num">
                  Seviye
                </th>
                <th scope="col" className="num">
                  İlk deneme doğru / toplam
                </th>
                <th scope="col" className="num">
                  Tekrar
                </th>
              </tr>
            </thead>
            <tbody>
              {gameIds.map((id) => {
                const meta = GAME_CATALOG[id];
                const st = profile.stats[id];
                const tot = st.firstTryOk + st.firstTryFail;
                return (
                  <tr key={id}>
                    <th scope="row">{meta.title}</th>
                    <td>
                      <ErberTags stages={meta.erberStages} />
                    </td>
                    <td className="num">
                      {!meta.scored
                        ? 'Puansız'
                        : id === 'dinle'
                          ? `Koy ${profile.dinleProgress.koy.level}/${DINLE_MAX_LEVEL.koy} · Bahçe ${profile.dinleProgress.bahce.level}/${DINLE_MAX_LEVEL.bahce}`
                          : `${profile.levels[id]}/${meta.maxLevel}`}
                    </td>
                    <td className="num">{tot > 0 ? `${st.firstTryOk} / ${tot}` : '—'}</td>
                    <td className="num">{st.totalRepeats}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2 className="card__title">Erber işitsel hiyerarşisi dağılımı</h2>
        <p className="muted small">Çubuk uzunluğu toplam turu, koyu bölüm ilk denemede doğruyu gösterir.</p>
        <ul className="erber-bars">
          {erber.map((e) => (
            <li key={e.stage} className="erber-bar">
              <span className="erber-bar__label">
                {ERBER_LABELS[e.stage].tr} <span className="muted">({ERBER_LABELS[e.stage].en})</span>
              </span>
              <span className="erber-bar__track" aria-hidden>
                <span className={`erber-bar__total erber-bar__total--${e.stage}`} style={{ width: `${(e.tot / maxTot) * 100}%` }}>
                  <span className="erber-bar__ok" style={{ width: e.tot > 0 ? `${(e.ok / e.tot) * 100}%` : 0 }} />
                </span>
              </span>
              <span className="erber-bar__value">
                {e.ok} / {e.tot}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="card__title">Ses çifti karışıklık tablosu</h2>
        {pairs.length === 0 ? (
          <p className="muted">“Sık karışan sesler” oynandıkça ilk seçimler burada toplanır (son 200 deneme).</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Ses çifti</th>
                  <th scope="col">Özellik</th>
                  <th scope="col" className="num">
                    İlk deneme doğru
                  </th>
                  <th scope="col" className="num">
                    Toplam
                  </th>
                  <th scope="col">Sık karışma (hedef → seçilen)</th>
                </tr>
              </thead>
              <tbody>
                {pairs.map((p) => {
                  const top = Array.from(p.confusions.entries())
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 3);
                  return (
                    <tr key={p.group.key}>
                      <th scope="row" className="mono">
                        {p.group.label}
                      </th>
                      <td className="small">{p.group.featureNote}</td>
                      <td className="num">{p.ok}</td>
                      <td className="num">{p.total}</td>
                      <td>
                        {top.length === 0 ? (
                          <span className="muted">—</span>
                        ) : (
                          <span className="confusion-chips">
                            {top.map(([k, n]) => (
                              <span key={k} className="confusion-chip">
                                {k} <strong>×{n}</strong>
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {initialSoundPairs.length > 0 ? (
        <section className="card">
          <h2 className="card__title">İlk Ses / Harf Bulma (Seviye 4 — Ayrı Takip)</h2>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Ses çifti</th>
                  <th scope="col">Özellik</th>
                  <th scope="col" className="num">
                    İlk deneme doğru
                  </th>
                  <th scope="col" className="num">
                    Toplam
                  </th>
                  <th scope="col">Sık karışma (hedef → seçilen)</th>
                </tr>
              </thead>
              <tbody>
                {initialSoundPairs.map((p) => {
                  const top = Array.from(p.confusions.entries())
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 3);
                  return (
                    <tr key={p.group.key}>
                      <th scope="row" className="mono">
                        {p.group.label}
                      </th>
                      <td className="small">{p.group.featureNote}</td>
                      <td className="num">{p.ok}</td>
                      <td className="num">{p.total}</td>
                      <td>
                        {top.length === 0 ? (
                          <span className="muted">—</span>
                        ) : (
                          <span className="confusion-chips">
                            {top.map(([k, n]) => (
                              <span key={k} className="confusion-chip">
                                {k} <strong>×{n}</strong>
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="card">
        <h2 className="card__title">Ling-6 günlüğü (son 6)</h2>
        {profile.ling6History.length === 0 ? (
          <p className="muted">Kayıt yok.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Tarih</th>
                  <th scope="col">Koşul</th>
                  <th scope="col">Mesafe</th>
                  {LING6_SPECS.map((s) => (
                    <th key={s.sound} scope="col" className="num">
                      {s.display}
                    </th>
                  ))}
                  <th scope="col" className="num">
                    Sessiz
                  </th>
                </tr>
              </thead>
              <tbody>
                {profile.ling6History.slice(0, 6).map((s) => {
                  const catches = s.entries.filter((e) => e.isCatchTrial);
                  const fa = catches.filter((e) => e.detected).length;
                  return (
                    <tr key={s.id}>
                      <th scope="row">{s.date}</th>
                      <td>{LING6_COND_LABELS[s.condition] ?? 'Serbest alan'}</td>
                      <td>{s.distanceMeters} m</td>
                      {LING6_SPECS.map((sp) => {
                        const e = s.entries.find((x) => !x.isCatchTrial && x.sound === sp.sound);
                        return (
                          <td key={sp.sound} className={cx('num', e?.detected ? 'cell-ok' : 'cell-miss')}>
                            {e?.detected ? '✓' : '–'}
                          </td>
                        );
                      })}
                      <td className="num">
                        {catches.length - fa}/{catches.length}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
