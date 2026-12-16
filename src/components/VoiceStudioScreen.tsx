import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  FileAudio,
  Mic,
  Play,
  Plus,
  Search,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  analyzeAndTrimClip,
  getTurkishVoices,
  speakText,
  stopAllAudio,
  type ClipQualityReport,
  type VoiceSettings,
} from '@/audio/audioEngine';
import {
  deleteVoiceClip,
  exportVoicePackZip,
  importVoicePackZip,
  listVoiceClipKeys,
  saveVoiceClip,
} from '@/audio/voiceStore';
import { buildStudioWordGroups, normalizeSpeechKey } from '@/data/studioWords';
import { syllabifyTurkish } from '@/engine/syllabify';
import { ScreenHeader, cx, downloadBlob, useToast, Toast } from '@/components/common';
import type { VoiceTab } from '@/router';

export type { VoiceTab };

const MAX_RECORD_MS = 4000;

function pickRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
  return candidates.find((m) => {
    try {
      return MediaRecorder.isTypeSupported(m);
    } catch {
      return false;
    }
  });
}

export function VoiceStudioScreen(props: {
  settings: VoiceSettings;
  onChange: (next: VoiceSettings) => void;
  onBack: () => void;
  /** Etkin sekme adresten gelir (/ses-ayari, /kayit-studyosu) */
  tab: VoiceTab;
  onTabChange: (tab: VoiceTab) => void;
}) {
  const { tab, onTabChange: setTab } = props;
  const [toast, showToast] = useToast();

  return (
    <div className="page">
      <ScreenHeader title="Ses Ayarı & Kayıt Stüdyosu" subtitle="Seslendirme önceliği: kayıtlı ses → tarayıcı sesi" onBack={props.onBack} />
      <div className="page__content">
        <div className="tabs" role="tablist" aria-label="Ses bölümleri">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ayar'}
            className={cx('tab', tab === 'ayar' && 'is-active')}
            onClick={() => setTab('ayar')}
          >
            Ses ayarı
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'studyo'}
            className={cx('tab', tab === 'studyo' && 'is-active')}
            onClick={() => setTab('studyo')}
          >
            Kayıt stüdyosu
          </button>
        </div>
        {tab === 'ayar' ? (
          <VoiceSettingsPanel settings={props.settings} onChange={props.onChange} />
        ) : (
          <RecordingStudio settings={props.settings} onToast={showToast} />
        )}
      </div>
      <Toast message={toast} />
    </div>
  );
}

/* ================================================================== */
/* Ses ayarı                                                           */
/* ================================================================== */

function VoiceSettingsPanel({ settings, onChange }: { settings: VoiceSettings; onChange: (s: VoiceSettings) => void }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getTurkishVoices());
  const [testText, setTestText] = useState('Önce topu bul, sonra kediyi göster.');
  const [ovWord, setOvWord] = useState('');
  const [ovSay, setOvSay] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const update = () => setVoices(getTurkishVoices());
    update();
    window.speechSynthesis.addEventListener?.('voiceschanged', update);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', update);
      stopAllAudio();
    };
  }, []);

  const set = (patch: Partial<VoiceSettings>) => onChange({ ...settings, ...patch });

  const addOverride = () => {
    const w = ovWord.trim();
    const s = ovSay.trim();
    if (!w || !s) return;
    set({ overrides: { ...settings.overrides, [w]: s } });
    setOvWord('');
    setOvSay('');
  };

  const removeOverride = (w: string) => {
    const next = { ...settings.overrides };
    delete next[w];
    set({ overrides: next });
  };

  return (
    <div className="grid-2">
      <section className="card">
        <h2 className="card__title">Tarayıcı sesi (tr-TR)</h2>
        {voices.length === 0 ? (
          <div className="callout callout--warn">
            Bu tarayıcıda Türkçe ses bulunamadı. Cihaz ayarlarından Türkçe konuşma sesi indirin ya da Kayıt Stüdyosu’nda
            kendi sesinizi kaydedin.
          </div>
        ) : (
          <label className="field">
            <span className="field__label">Ses</span>
            <select className="input" value={settings.voiceName} onChange={(e) => set({ voiceName: e.target.value })}>
              <option value="">Varsayılan Türkçe ses</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} {v.localService ? '' : '(çevrimiçi)'}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="field">
          <span className="field__label">
            Konuşma hızı <output className="field__value">{settings.rate.toFixed(2)}</output>
          </span>
          <input
            type="range"
            className="range"
            min={0.4}
            max={1}
            step={0.05}
            value={settings.rate}
            onChange={(e) => set({ rate: Number(e.target.value) })}
            aria-valuetext={`${settings.rate.toFixed(2)} kat`}
          />
          <span className="range__scale" aria-hidden>
            <span>Yavaş 0.40</span>
            <span>Doğal 1.00</span>
          </span>
        </label>

        <label className="switch">
          <input type="checkbox" checked={settings.syllabify} onChange={(e) => set({ syllabify: e.target.checked })} />
          <span className="switch__track" aria-hidden />
          <span className="switch__text">
            Heceleyerek oku <span className="muted">(örn. “{syllabifyTurkish('şemsiye')}”)</span>
          </span>
        </label>

        <label className="switch">
          <input type="checkbox" checked={settings.useRecorded} onChange={(e) => set({ useRecorded: e.target.checked })} />
          <span className="switch__track" aria-hidden />
          <span className="switch__text">Kayıtlı sesi öncelikle kullan</span>
        </label>

        <div className="field">
          <span className="field__label">Deneme cümlesi</span>
          <div className="input-row">
            <input className="input" value={testText} onChange={(e) => setTestText(e.target.value)} />
            <button type="button" className="btn btn--sun" onClick={() => void speakText(testText, settings)}>
              <Play size={18} aria-hidden /> Dinle
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="card__title">Okunuş düzeltmeleri</h2>
        <p className="muted">
          Tarayıcı bir sözcüğü yanlış okuyorsa nasıl okunacağını yazın. Örn. “möö” → “mööö”. Yalnız tarayıcı sesinde
          kullanılır.
        </p>
        <div className="input-row">
          <input className="input" placeholder="Sözcük" value={ovWord} onChange={(e) => setOvWord(e.target.value)} aria-label="Sözcük" />
          <input className="input" placeholder="Okunuşu" value={ovSay} onChange={(e) => setOvSay(e.target.value)} aria-label="Okunuşu" />
          <button type="button" className="btn btn--primary" onClick={addOverride} disabled={!ovWord.trim() || !ovSay.trim()}>
            <Plus size={18} aria-hidden /> Ekle
          </button>
        </div>
        {Object.keys(settings.overrides).length === 0 ? (
          <p className="muted">Henüz düzeltme yok.</p>
        ) : (
          <ul className="override-list">
            {Object.entries(settings.overrides).map(([w, s]) => (
              <li key={w} className="override-item">
                <span className="override-item__word">{w}</span>
                <span className="override-item__arrow" aria-hidden>
                  →
                </span>
                <span className="override-item__say">{s}</span>
                <button type="button" className="icon-btn icon-btn--sm" onClick={() => void speakText(w, settings)} aria-label={`${w} dinle`}>
                  <Play size={16} aria-hidden />
                </button>
                <button type="button" className="icon-btn icon-btn--sm icon-btn--danger" onClick={() => removeOverride(w)} aria-label={`${w} düzeltmesini sil`}>
                  <Trash2 size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ================================================================== */
/* Kayıt stüdyosu                                                      */
/* ================================================================== */

function RecordingStudio({ settings, onToast }: { settings: VoiceSettings; onToast: (m: string) => void }) {
  const groups = useMemo(() => buildStudioWordGroups(), []);
  const totalWords = useMemo(() => groups.reduce((n, g) => n + g.words.length, 0), [groups]);
  const [recorded, setRecorded] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [openGroup, setOpenGroup] = useState<string>(groups[0]?.id ?? '');
  const [selected, setSelected] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [quality, setQuality] = useState<Record<string, ClipQualityReport>>({});
  const [busy, setBusy] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const zipRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const keys = await listVoiceClipKeys();
      setRecorded(new Set(keys));
      setDbError(null);
    } catch {
      setDbError('Ses kayıt deposu açılamadı (gizli pencere ya da depolama kısıtı olabilir).');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const cleanupRecorder = () => {
    if (stopTimer.current) clearTimeout(stopTimer.current);
    if (tickTimer.current) clearInterval(tickTimer.current);
    stopTimer.current = null;
    tickTimer.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(
    () => () => {
      try {
        if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop();
      } catch {
        // ignore
      }
      cleanupRecorder();
      stopAllAudio();
    },
    []
  );

  const storeClip = async (word: string, blob: Blob) => {
    setBusy(true);
    try {
      const { quality: q } = await analyzeAndTrimClip(blob, word);
      await saveVoiceClip(word, blob);
      setQuality((m) => ({ ...m, [word]: q }));
      await refresh();
      onToast(q.warning ? 'Kaydedildi — kalite uyarısına bakın' : `“${word}” kaydedildi`);
    } catch {
      onToast('Ses dosyası çözülemedi; farklı bir biçim deneyin.');
    } finally {
      setBusy(false);
    }
  };

  const startRecording = async () => {
    if (!selected || recording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onToast('Bu tarayıcı mikrofon kaydını desteklemiyor; “Dosyadan yükle”yi kullanın.');
      return;
    }
    const word = selected;
    try {
      stopAllAudio();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
      });
      streamRef.current = stream;
      const mime = pickRecorderMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        cleanupRecorder();
        setRecording(false);
        const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
        if (blob.size > 0) void storeClip(word, blob);
      };
      recRef.current = rec;
      rec.start();
      setRecording(true);
      setElapsed(0);
      const t0 = Date.now();
      tickTimer.current = setInterval(() => setElapsed(Date.now() - t0), 100);
      stopTimer.current = setTimeout(() => stopRecording(), MAX_RECORD_MS);
    } catch {
      cleanupRecorder();
      setRecording(false);
      onToast('Mikrofon izni verilmedi.');
    }
  };

  const stopRecording = () => {
    const rec = recRef.current;
    if (rec && rec.state !== 'inactive') rec.stop();
  };

  const playSelected = () => {
    if (!selected) return;
    stopAllAudio();
    void speakText(selected, { ...settings, useRecorded: true });
  };

  const removeSelected = async () => {
    if (!selected) return;
    await deleteVoiceClip(selected);
    setQuality((m) => {
      const n = { ...m };
      delete n[selected];
      return n;
    });
    await refresh();
    onToast(`“${selected}” kaydı silindi`);
  };

  const onFile = async (f: File | undefined) => {
    if (!f || !selected) return;
    await storeClip(selected, f);
    if (fileRef.current) fileRef.current.value = '';
  };

  const exportZip = async () => {
    setBusy(true);
    try {
      const blob = await exportVoicePackZip();
      downloadBlob(blob, `dinleme-oyunlari-ses-paketi-${new Date().toISOString().slice(0, 10)}.zip`);
      onToast('Ses paketi indirildi');
    } catch {
      onToast('Ses paketi oluşturulamadı.');
    } finally {
      setBusy(false);
    }
  };

  const importZip = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const n = await importVoicePackZip(f);
      await refresh();
      onToast(`${n} kayıt içe aktarıldı`);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Ses paketi okunamadı.');
    } finally {
      setBusy(false);
      if (zipRef.current) zipRef.current.value = '';
    }
  };

  const q = normalizeSpeechKey(query);
  const filtered = groups
    .map((g) => ({ ...g, words: q ? g.words.filter((w) => w.includes(q)) : g.words }))
    .filter((g) => g.words.length > 0);

  const recordedCount = groups.reduce((n, g) => n + g.words.filter((w) => recorded.has(w)).length, 0);
  const pct = totalWords > 0 ? Math.round((recordedCount / totalWords) * 100) : 0;
  const selQuality = selected ? quality[selected] : undefined;
  const selRecorded = selected ? recorded.has(selected) : false;

  return (
    <div className="studio">
      <div className="studio__list">
        <div className="studio__progress card card--flat">
          <div className="studio__progress-head">
            <strong>
              {recordedCount} / {totalWords}
            </strong>{' '}
            sözcük kayıtlı
          </div>
          <div className="meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Kayıt ilerlemesi">
            <span className="meter__fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => void exportZip()} disabled={busy || recorded.size === 0}>
              <Download size={16} aria-hidden /> ZIP ses paketi indir
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => zipRef.current?.click()} disabled={busy}>
              <Upload size={16} aria-hidden /> ZIP içe aktar
            </button>
            <input
              ref={zipRef}
              type="file"
              accept=".zip,application/zip"
              hidden
              onChange={(e) => void importZip(e.target.files?.[0])}
            />
          </div>
        </div>
        {dbError ? <div className="callout callout--warn">{dbError}</div> : null}

        <label className="search">
          <Search size={18} aria-hidden />
          <input
            className="search__input"
            type="search"
            placeholder="Sözcük ara (örn. kedi)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Sözcük ara"
          />
        </label>

        <div className="groups">
          {filtered.map((g) => {
            const open = q ? true : openGroup === g.id;
            const done = g.words.filter((w) => recorded.has(w)).length;
            return (
              <section key={g.id} className={cx('group', open && 'is-open')}>
                <button
                  type="button"
                  className="group__head"
                  aria-expanded={open}
                  onClick={() => setOpenGroup(open ? '' : g.id)}
                >
                  <span className="group__title">{g.title}</span>
                  <span className={cx('group__count', done === g.words.length && 'is-complete')}>
                    {done}/{g.words.length}
                  </span>
                </button>
                {open ? (
                  <div className="group__words">
                    {g.words.map((w) => (
                      <button
                        key={w}
                        type="button"
                        className={cx('word-chip', recorded.has(w) && 'is-recorded', selected === w && 'is-selected')}
                        onClick={() => setSelected(w)}
                        aria-pressed={selected === w}
                      >
                        {recorded.has(w) ? (
                          <CheckCircle2 size={16} aria-label="kayıtlı" />
                        ) : (
                          <Circle size={16} aria-label="kayıt yok" />
                        )}
                        {w}
                      </button>
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })}
          {filtered.length === 0 ? <p className="muted">“{query}” için sözcük bulunamadı.</p> : null}
        </div>
      </div>

      <aside className="studio__panel card" aria-live="polite">
        {selected ? (
          <>
            <p className="studio__kicker">{selRecorded ? 'Kayıtlı' : 'Kayıt yok'}</p>
            <h2 className="studio__word">{selected}</h2>
            <div className="rec-ring-wrap">
              <button
                type="button"
                className={cx('rec-btn', recording && 'is-recording')}
                onClick={recording ? stopRecording : () => void startRecording()}
                disabled={busy}
                aria-label={recording ? 'Kaydı durdur' : 'Kaydet'}
              >
                {recording ? <Square size={40} aria-hidden /> : <Mic size={44} aria-hidden />}
              </button>
              <svg className="rec-progress" viewBox="0 0 120 120" aria-hidden>
                <circle cx="60" cy="60" r="56" className="rec-progress__bg" />
                <circle
                  cx="60"
                  cy="60"
                  r="56"
                  className="rec-progress__fg"
                  style={{ strokeDashoffset: 352 - (352 * Math.min(elapsed, MAX_RECORD_MS)) / MAX_RECORD_MS }}
                />
              </svg>
            </div>
            <p className="muted center">
              {recording ? `Kaydediliyor… ${(elapsed / 1000).toFixed(1)} / 4 sn` : 'En çok 4 saniye. Sakin bir odada, 20–30 cm uzaktan.'}
            </p>
            <div className="btn-row btn-row--center">
              <button type="button" className="btn btn--sun" onClick={playSelected} disabled={recording}>
                <Play size={18} aria-hidden /> Dinle
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => fileRef.current?.click()} disabled={recording || busy}>
                <FileAudio size={18} aria-hidden /> Dosyadan yükle
              </button>
              <button
                type="button"
                className="btn btn--danger-ghost"
                onClick={() => void removeSelected()}
                disabled={!selRecorded || recording}
              >
                <Trash2 size={18} aria-hidden /> Sil
              </button>
              <input ref={fileRef} type="file" accept="audio/*" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
            </div>
            {selQuality ? (
              <div className={cx('quality', selQuality.warning ? 'quality--warn' : 'quality--ok')}>
                <strong>{selQuality.warning ? 'Kalite uyarısı' : 'Kalite uygun'}</strong>
                <p>{selQuality.warning ?? 'Ses düzeyi ve süre uygun görünüyor.'}</p>
                <dl className="quality__stats">
                  <div>
                    <dt>Ortalama düzey</dt>
                    <dd>{selQuality.rmsDb.toFixed(1)} dBFS</dd>
                  </div>
                  <div>
                    <dt>Tepe</dt>
                    <dd>{selQuality.peakDb.toFixed(1)} dBFS</dd>
                  </div>
                  <div>
                    <dt>Süre</dt>
                    <dd>{selQuality.durationSec.toFixed(2)} sn</dd>
                  </div>
                </dl>
              </div>
            ) : null}
            <p className="muted small">
              Kayıtlar yalnız bu cihazda saklanır. Bir yönergenin tüm sözcükleri kayıtlıysa oyun kayıtlı sesi kullanır;
              eksik varsa karışık ses yerine tarayıcı sesine geçer.
            </p>
          </>
        ) : (
          <div className="empty">
            <Mic size={40} aria-hidden />
            <p>Kaydetmek için soldan bir sözcük seçin.</p>
          </div>
        )}
      </aside>
    </div>
  );
}
