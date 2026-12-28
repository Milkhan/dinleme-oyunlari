import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, ClipboardPaste, Copy, Link2, QrCode, Trash2 } from 'lucide-react';
import { GAME_CATALOG, MENU_ORDER_0_3, MENU_ORDER_3_6 } from '@/data/activities';
import { CONFUSABLE_PAIRS } from '@/data/phonology';
import { DINLE_MAX_LEVEL } from '@/engine/dinleVeYap';
import { buildHomeProgramShareUrl, decodeHomeProgram } from '@/engine/homeProgram';
import type { AgeGroup, DinleMode, GameId, HomeProgram, HomeProgramItem, Profile } from '@/types/game';
import { ChipGroup, Modal, cx } from '@/components/common';

type Tab = 'olustur' | 'yukle';

interface Draft {
  enabled: boolean;
  level: number;
  targetRounds: number;
  mode?: DinleMode;
  pairKey?: string;
  note: string;
}

function defaultDrafts(ageGroup: AgeGroup, profile: Profile): Record<GameId, Draft> {
  const ids = ageGroup === '0-3' ? MENU_ORDER_0_3 : MENU_ORDER_3_6;
  const out = {} as Record<GameId, Draft>;
  for (const id of ids) {
    if (id === 'dinle') {
      const m = profile.prefs.dinleMode;
      out[id] = {
        enabled: false,
        level: profile.dinleProgress[m].level,
        targetRounds: 4,
        mode: m,
        note: '',
      };
    } else if (id === 'ses') {
      out[id] = {
        enabled: false,
        level: profile.levels[id] ?? 1,
        targetRounds: 4,
        pairKey: profile.prefs.confusablePair,
        note: '',
      };
    } else {
      out[id] = { enabled: false, level: profile.levels[id] ?? 1, targetRounds: 4, note: '' };
    }
  }
  return out;
}

export function HomeProgramModal(props: {
  profile: Profile;
  onClose: () => void;
  onApply: (program: HomeProgram) => void;
  onRemove: () => void;
}) {
  const { profile } = props;
  const [tab, setTab] = useState<Tab>('olustur');

  /* ----------------------------- Oluşturucu ----------------------------- */
  const [title, setTitle] = useState('Haftalık dinleme programı');
  const [therapist, setTherapist] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(profile.ageGroup);
  const [minutes, setMinutes] = useState(30);
  const [drafts, setDrafts] = useState<Record<GameId, Draft>>(() => defaultDrafts(profile.ageGroup, profile));
  const [qr, setQr] = useState<string>('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDrafts(defaultDrafts(ageGroup, profile));
    // yaş grubu değişince taslak sıfırlanır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ageGroup]);

  const items: HomeProgramItem[] = useMemo(
    () =>
      (Object.keys(drafts) as GameId[])
        .filter((id) => drafts[id].enabled)
        .map((id, idx) => ({
          itemId: `task-${idx + 1}`,
          gameId: id,
          level: drafts[id].level,
          targetRounds: drafts[id].targetRounds,
          mode: id === 'dinle' ? drafts[id].mode : undefined,
          pairKey: id === 'ses' ? drafts[id].pairKey : undefined,
          note: drafts[id].note.trim() || undefined,
        })),
    [drafts]
  );

  const program: HomeProgram | null = useMemo(() => {
    if (items.length === 0) return null;
    return {
      id: `hp_${Date.now().toString(36)}`,
      title: title.trim().slice(0, 60) || 'Ev programı',
      therapistName: therapist.trim().slice(0, 40) || undefined,
      createdAt: new Date().toISOString(),
      ageGroup,
      weeklyMinutesGoal: Math.max(5, Math.min(300, minutes)),
      items,
    };
    // id/createdAt kararlı kalsın diye yalnız içerik değişince yeniden kurulur
  }, [items, title, therapist, ageGroup, minutes]);

  const shareUrl = useMemo(() => {
    if (!program) return '';
    // Paylaşım bağlantısı hangi ekrandan üretilirse üretilsin kök adrese işaret eder
    const base = `${window.location.origin}/`;
    return buildHomeProgramShareUrl(base, program);
  }, [program]);

  useEffect(() => {
    let alive = true;
    if (!shareUrl) {
      setQr('');
      setQrError(null);
      return;
    }
    setQrError(null);
    QRCode.toDataURL(shareUrl, {
      width: 260,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#172B4D', light: '#FFFFFF' },
    })
      .then((url) => {
        if (alive) {
          setQr(url);
          setQrError(null);
        }
      })
      .catch(() => {
        if (alive) {
          setQr('');
          setQrError('Program QR kodu için çok uzun; aşağıdaki paylaşım linkini kopyalayın.');
        }
      });
    return () => {
      alive = false;
    };
  }, [shareUrl]);

  const copyLink = async () => {
    if (!shareUrl) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(shareUrl);
      ok = true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      ta.remove();
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const patch = (id: GameId, p: Partial<Draft>) => setDrafts((d) => ({ ...d, [id]: { ...d[id], ...p } }));

  /* ----------------------------- İçe aktarma ----------------------------- */
  const [code, setCode] = useState('');
  const [parsed, setParsed] = useState<HomeProgram | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tryParse = (raw: string) => {
    setCode(raw);
    setParsed(null);
    setError(null);
    const t = raw.trim();
    if (!t) return;
    try {
      const idx = t.indexOf('#program=');
      const c = idx >= 0 ? t.slice(idx + '#program='.length) : t;
      setParsed(decodeHomeProgram(c));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kod çözülemedi.');
    }
  };

  return (
    <Modal title="Terapist Ev Programı" onClose={props.onClose} wide>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'olustur'} className={cx('tab', tab === 'olustur' && 'is-active')} onClick={() => setTab('olustur')}>
          Program oluştur (uzman)
        </button>
        <button type="button" role="tab" aria-selected={tab === 'yukle'} className={cx('tab', tab === 'yukle' && 'is-active')} onClick={() => setTab('yukle')}>
          Kod / link ile yükle (aile)
        </button>
      </div>

      {tab === 'olustur' ? (
        <div className="hp-builder">
          <div className="hp-builder__form">
            <p className="muted small">
              Program sunucuya gönderilmez; bütün bilgiler linkin içine yazılır. Linke gerçek ad yerine takma ad yazın.
            </p>
            <div className="grid-2 grid-2--tight">
              <label className="field">
                <span className="field__label">Program adı</span>
                <input className="input" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label className="field">
                <span className="field__label">Uzman adı (isteğe bağlı)</span>
                <input className="input" value={therapist} maxLength={40} onChange={(e) => setTherapist(e.target.value)} placeholder="Ody. A. Y." />
              </label>
            </div>
            <ChipGroup
              label="Yaş grubu"
              value={ageGroup}
              options={[
                { value: '0-3', label: '0–3 yaş' },
                { value: '3-6', label: '3–6 yaş' },
              ]}
              onChange={setAgeGroup}
            />
            <label className="field">
              <span className="field__label">
                Haftalık hedef süre <output className="field__value">{minutes} dk</output>
              </span>
              <input type="range" className="range" min={10} max={180} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
            </label>

            <ul className="hp-items">
              {(Object.keys(drafts) as GameId[]).map((id) => {
                const meta = GAME_CATALOG[id];
                const d = drafts[id];
                return (
                  <li key={id} className={cx('hp-item', d.enabled && 'is-on')}>
                    <label className="hp-item__check">
                      <input type="checkbox" checked={d.enabled} onChange={(e) => patch(id, { enabled: e.target.checked })} />
                      <span className="hp-item__emoji" aria-hidden>
                        {meta.emoji}
                      </span>
                      <span className="hp-item__title">{meta.title}</span>
                    </label>
                    {d.enabled ? (
                      <div className="hp-item__controls">
                        {id === 'dinle' ? (
                          <label className="field field--inline">
                            <span className="field__label">Mod</span>
                            <select
                              className="input input--sm"
                              value={d.mode ?? 'koy'}
                              onChange={(e) => {
                                const nextMode = e.target.value as DinleMode;
                                const nextMax = DINLE_MAX_LEVEL[nextMode];
                                patch(id, { mode: nextMode, level: Math.min(d.level, nextMax) });
                              }}
                            >
                              <option value="koy">Koy</option>
                              <option value="bahce">Bahçe</option>
                            </select>
                          </label>
                        ) : null}
                        {id === 'ses' ? (
                          <label className="field field--inline">
                            <span className="field__label">Ses çifti</span>
                            <select
                              className="input input--sm"
                              value={d.pairKey ?? 'k-t'}
                              onChange={(e) => patch(id, { pairKey: e.target.value })}
                            >
                              {CONFUSABLE_PAIRS.map((g) => (
                                <option key={g.key} value={g.key}>
                                  {g.label}
                                </option>
                              ))}
                              <option value="mix">Karışık</option>
                            </select>
                          </label>
                        ) : null}
                        {(id === 'dinle' ? DINLE_MAX_LEVEL[d.mode ?? 'koy'] : meta.maxLevel) > 1 ? (
                          <label className="field field--inline">
                            <span className="field__label">Seviye</span>
                            <select className="input input--sm" value={d.level} onChange={(e) => patch(id, { level: Number(e.target.value) })}>
                              {Array.from(
                                { length: id === 'dinle' ? DINLE_MAX_LEVEL[d.mode ?? 'koy'] : meta.maxLevel },
                                (_, i) => i + 1
                              ).map((l) => (
                                <option key={l} value={l}>
                                  {l}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : null}
                        {meta.scored ? (
                          <label className="field field--inline">
                            <span className="field__label">Hedef tur</span>
                            <input
                              type="number"
                              className="input input--sm"
                              min={1}
                              max={20}
                              value={d.targetRounds}
                              onChange={(e) => patch(id, { targetRounds: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
                            />
                          </label>
                        ) : null}
                        <label className="field field--inline field--grow">
                          <span className="field__label">Not</span>
                          <input className="input input--sm" maxLength={80} value={d.note} onChange={(e) => patch(id, { note: e.target.value })} placeholder="Örn. akşam yemeğinden sonra" />
                        </label>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="hp-builder__share">
            <div className="qr-frame">
              {qr ? (
                <img src={qr} alt="Ev programı QR kodu" width={220} height={220} />
              ) : (
                <div className="qr-frame__empty">
                  <QrCode size={48} aria-hidden />
                  <p>{qrError ?? 'En az bir etkinlik seçin; QR kod burada canlı oluşur.'}</p>
                </div>
              )}
            </div>
            {program ? (
              <>
                <p className="small center">
                  <strong>{program.items.length}</strong> etkinlik · haftalık {program.weeklyMinutesGoal} dk
                </p>
                <button type="button" className="btn btn--primary btn--block" onClick={() => void copyLink()}>
                  {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
                  {copied ? 'Link kopyalandı' : 'Paylaşım linkini kopyala'}
                </button>
                <button type="button" className="btn btn--ghost btn--block" onClick={() => props.onApply(program)}>
                  Bu profile şimdi uygula
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="hp-import">
          <label className="field">
            <span className="field__label">
              <Link2 size={16} aria-hidden /> Uzmanınızın gönderdiği link ya da kod
            </span>
            <textarea className="input textarea" rows={4} value={code} onChange={(e) => tryParse(e.target.value)} placeholder="https://…#program=…" />
          </label>
          {navigator.clipboard?.readText ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={async () => {
                try {
                  tryParse(await navigator.clipboard.readText());
                } catch {
                  setError('Pano okunamadı; linki kutuya yapıştırın.');
                }
              }}
            >
              <ClipboardPaste size={16} aria-hidden /> Panodan yapıştır
            </button>
          ) : null}
          {error ? (
            <div className="callout callout--warn" role="alert">
              {error}
            </div>
          ) : null}
          {parsed ? <ProgramPreview program={parsed} /> : null}
          {parsed ? (
            <button type="button" className="btn btn--primary btn--block" onClick={() => props.onApply(parsed)}>
              <Check size={18} aria-hidden /> {profile.name} profiline yükle
            </button>
          ) : null}

          {profile.activeProgram ? (
            <div className="hp-active">
              <p>
                Şu an yüklü: <strong>{profile.activeProgram.title}</strong>
              </p>
              <button type="button" className="btn btn--danger-ghost btn--sm" onClick={props.onRemove}>
                <Trash2 size={16} aria-hidden /> Programı kaldır
              </button>
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}

export function ProgramPreview({ program }: { program: HomeProgram }) {
  return (
    <div className="program-preview">
      <p className="program-preview__title">{program.title}</p>
      <p className="muted small">
        {program.therapistName ? `${program.therapistName} · ` : ''}
        {program.ageGroup} yaş · haftalık {program.weeklyMinutesGoal} dk
      </p>
      <ul className="program-preview__list">
        {program.items.map((it, idx) => (
          <li key={it.itemId ?? `${it.gameId}-${idx}`}>
            <span aria-hidden>{GAME_CATALOG[it.gameId].emoji}</span> {GAME_CATALOG[it.gameId].title}
            <span className="muted">
              {it.gameId === 'dinle' && it.mode ? ` · ${it.mode === 'bahce' ? 'Bahçe' : 'Koy'}` : ''}
              {it.gameId === 'ses' && it.pairKey ? ` · ${it.pairKey === 'mix' ? 'Karışık' : it.pairKey.toUpperCase()}` : ''}
              {GAME_CATALOG[it.gameId].maxLevel > 1 ? ` · Sv. ${it.level}` : ''} ·{' '}
              {GAME_CATALOG[it.gameId].scored ? `${it.targetRounds} tur` : 'serbest keşif'}
            </span>
            {it.note ? <span className="program-preview__note">{it.note}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
