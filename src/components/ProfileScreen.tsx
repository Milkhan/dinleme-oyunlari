import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Download,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { PROFILE_AVATARS } from '@/data/activities';
import {
  createProfile,
  exportProfilesJson,
  importProfilesJson,
  markBackupCompleted,
  requestPersistentStorage,
  shouldRemindBackup,
  type ProfileEditablePatch,
} from '@/engine/storage';
import { getAudioContext, playSuccessChime, speakText, type VoiceSettings } from '@/audio/audioEngine';
import { CLINICIAN_CONFIG } from '@/config/clinician';
import type { AgeGroup, DeviceSide, DeviceType, Profile } from '@/types/game';
import { linkProps } from '@/router';
import { ChipGroup, Modal, Toast, cx, downloadBlob, formatDateTr, useToast } from '@/components/common';
import { AppBar } from '@/components/AppBar';

export const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  none: 'Belirtilmedi / yok',
  'hearing-aid': 'İşitme cihazı',
  'cochlear-implant': 'Koklear implant',
  bimodal: 'Bimodal (implant + cihaz)',
  other: 'Diğer',
};

export const DEVICE_SIDE_LABELS: Record<DeviceSide, string> = {
  unspecified: 'Belirtilmedi',
  bilateral: 'İki taraf',
  left: 'Sol',
  right: 'Sağ',
};

function isSafariBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/Chrome|CriOS|FxiOS|EdgiOS|Android/.test(ua);
  return iOS || safari;
}

function isStandalone(): boolean {
  try {
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

/** Şüpheli gerçek ad: iki sözcük ve ikisi de büyük harfle başlıyorsa uyar */
function looksLikeRealName(name: string): boolean {
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2 && parts.every((p) => /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]+$/.test(p));
}

export function ProfileScreen(props: {
  profiles: Profile[];
  voice: VoiceSettings;
  pendingProgramTitle?: string | null;
  onSelect: (id: string) => void;
  onCreate: (p: Profile) => void;
  onUpdate: (id: string, patch: ProfileEditablePatch) => void;
  onDelete: (id: string) => void;
  onImport: (profiles: Profile[]) => void;
  onOpenMethodology: () => void;
  onBackToLanding: () => void;
}) {
  const [editing, setEditing] = useState<Profile | 'new' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [audioReady, setAudioReady] = useState(false);
  const [remind, setRemind] = useState(false);
  const [toast, showToast] = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const delTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safari = isSafariBrowser();
  const standalone = isStandalone();

  useEffect(() => {
    void requestPersistentStorage();
    setRemind(props.profiles.length > 0 && shouldRemindBackup());
    return () => {
      if (delTimer.current) clearTimeout(delTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unlockAudio = () => {
    try {
      const ctx = getAudioContext();
      void ctx.resume();
      playSuccessChime();
      void speakText('Merhaba', props.voice);
      setAudioReady(true);
    } catch {
      showToast('Ses başlatılamadı; cihazın sessiz anahtarını kontrol edin.');
    }
  };

  const askDelete = (id: string) => {
    if (confirmDelete === id) {
      props.onDelete(id);
      setConfirmDelete(null);
      showToast('Kişi silindi');
      return;
    }
    setConfirmDelete(id);
    if (delTimer.current) clearTimeout(delTimer.current);
    delTimer.current = setTimeout(() => setConfirmDelete(null), 4000);
  };

  const exportBackup = () => {
    const json = exportProfilesJson(props.profiles);
    downloadBlob(new Blob([json], { type: 'application/json' }), `dinleme-oyunlari-yedek-${new Date().toISOString().slice(0, 10)}.json`);
    markBackupCompleted();
    setRemind(false);
    showToast('Yedek indirildi');
  };

  const importBackup = async (f: File | undefined) => {
    if (!f) return;
    try {
      const list = importProfilesJson(await f.text());
      props.onImport(list);
      showToast(`${list.length} kişi içe aktarıldı`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Yedek okunamadı.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="page page--welcome">
      <AppBar
        onHome={props.onBackToLanding}
        end={
          <a className="appbar-tool appbar-tool--end" title="Metodoloji & Geliştirici" {...linkProps('/metodoloji', props.onOpenMethodology)}>
            <BookOpen size={18} strokeWidth={2.2} aria-hidden />
            <span className="appbar-tool__label">Metodoloji</span>
          </a>
        }
      />
      <div className="welcome">
        <h1 className="welcome__title">Hoş geldiniz</h1>
        <p className="welcome__subtitle">{CLINICIAN_CONFIG.appSubtitle}</p>
      </div>

      <div className="page__content">
        {props.pendingProgramTitle ? (
          <div className="callout callout--info">
            <Check size={20} aria-hidden />
            <div>
              <strong>“{props.pendingProgramTitle}”</strong> ev programı bekliyor. Önce bir kişi ekleyin; ardından programı
              hangi kişiye yükleyeceğinizi soracağız.
            </div>
          </div>
        ) : null}

        <section className={cx('sound-check', audioReady && 'is-ready')}>
          <button type="button" className="sound-check__btn" onClick={unlockAudio} aria-label="Dokun ve sesi dene">
            {audioReady ? <Check size={34} strokeWidth={3} aria-hidden /> : <Volume2 size={34} strokeWidth={2.4} aria-hidden />}
          </button>
          <div>
            <h2 className="sound-check__title">{audioReady ? 'Ses açık' : 'Dokun ve sesi dene'}</h2>
            <p className="sound-check__text">
              {audioReady
                ? 'Melodiyi ve “Merhaba” sözcüğünü duyduysanız hazırsınız.'
                : 'iPhone/iPad’de ses ilk dokunuşla açılır. Yan taraftaki sessiz anahtarının kapalı olduğundan emin olun.'}
            </p>
          </div>
        </section>

        <section aria-labelledby="who-plays">
          <div className="section-head">
            <h2 id="who-plays" className="section-title">
              Kim oynuyor?
            </h2>
            <button type="button" className="btn btn--primary" onClick={() => setEditing('new')}>
              <Plus size={18} aria-hidden /> Yeni kişi
            </button>
          </div>

          {props.profiles.length === 0 ? (
            <button type="button" className="empty-profile" onClick={() => setEditing('new')}>
              <span className="empty-profile__plus" aria-hidden>
                <Plus size={36} />
              </span>
              <span>İlk kişiyi ekleyin</span>
              <span className="muted small">Takma ad yeterli · veriler yalnız bu cihazda kalır</span>
            </button>
          ) : (
            <ul className="profile-grid">
              {props.profiles.map((p) => (
                <li key={p.id} className="profile-card">
                  <button type="button" className="profile-card__main" onClick={() => props.onSelect(p.id)}>
                    <span className="profile-card__avatar" aria-hidden>
                      {p.avatar}
                    </span>
                    <span className="profile-card__name">{p.name}</span>
                    <span className={`age-pill age-pill--${p.ageGroup === '0-3' ? 'baby' : 'kid'}`}>{p.ageGroup} yaş</span>
                    {p.deviceType !== 'none' ? (
                      <span className="profile-card__device">
                        {DEVICE_TYPE_LABELS[p.deviceType]}
                        {p.deviceSide !== 'unspecified' ? ` · ${DEVICE_SIDE_LABELS[p.deviceSide]}` : ''}
                      </span>
                    ) : null}
                    <span className="profile-card__last">Son: {formatDateTr(p.lastPlayedAt)}</span>
                  </button>
                  <div className="profile-card__actions">
                    <button type="button" className="icon-btn icon-btn--sm" onClick={() => setEditing(p)} aria-label={`${p.name} düzenle`}>
                      <Pencil size={18} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={cx('icon-btn icon-btn--sm icon-btn--danger', confirmDelete === p.id && 'is-confirm')}
                      onClick={() => askDelete(p.id)}
                      aria-label={confirmDelete === p.id ? `${p.name} silmeyi onayla` : `${p.name} sil`}
                    >
                      <Trash2 size={18} aria-hidden />
                      {confirmDelete === p.id ? <span className="icon-btn__label">Emin misiniz? Tekrar dokunun</span> : null}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <details className="card card--flat data-card">
          <summary className="muted small" style={{ cursor: 'pointer', listStyle: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={16} aria-hidden />
            <span>{CLINICIAN_CONFIG.legal.privacySummary}</span>
            <span style={{ marginLeft: 'auto', textDecoration: 'underline' }}>Yedekle / Yükle</span>
          </summary>
          <div style={{ marginTop: 12, display: 'grid', gap: 10 }}>
            {safari && !standalone ? (
              <div className="callout callout--warn">
                <AlertTriangle size={18} aria-hidden />
                <div>
                  iPhone/iPad’de verilerin korunması için Paylaş → “Ana Ekrana Ekle” ile eklemeniz önerilir.
                </div>
              </div>
            ) : null}
            {remind ? (
              <div className="callout callout--info">
                <Download size={18} aria-hidden />
                <div>Son yedeğin üzerinden 7 günden fazla geçti.</div>
              </div>
            ) : null}
            <div className="btn-row">
              <button type="button" className="btn btn--ghost btn--sm" onClick={exportBackup} disabled={props.profiles.length === 0}>
                <Download size={16} aria-hidden /> Yedek indir
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => fileRef.current?.click()}>
                <Upload size={16} aria-hidden /> Yedekten yükle
              </button>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void importBackup(e.target.files?.[0])} />
            </div>
          </div>
        </details>

        <p className="legal-note">{CLINICIAN_CONFIG.legal.scopeBanner}</p>
      </div>

      {editing ? (
        <ProfileForm
          initial={editing === 'new' ? null : editing}
          existingCount={props.profiles.length}
          onCancel={() => setEditing(null)}
          onCreate={(p) => {
            props.onCreate(p);
            setEditing(null);
          }}
          onUpdate={(id, patch) => {
            props.onUpdate(id, patch);
            setEditing(null);
          }}
        />
      ) : null}
      <Toast message={toast} />
    </div>
  );
}

function ProfileForm(props: {
  initial: Profile | null;
  existingCount: number;
  onCancel: () => void;
  onCreate: (p: Profile) => void;
  onUpdate: (id: string, patch: ProfileEditablePatch) => void;
}) {
  const init = props.initial;
  const [name, setName] = useState(init?.name ?? '');
  const [avatar, setAvatar] = useState(init?.avatar ?? PROFILE_AVATARS[0]);
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(init?.ageGroup ?? '3-6');
  const [deviceType, setDeviceType] = useState<DeviceType>(init?.deviceType ?? 'none');
  const [deviceSide, setDeviceSide] = useState<DeviceSide>(init?.deviceSide ?? 'unspecified');

  const save = () => {
    if (init) {
      // Yalnız gerçekten değişen alanlar gönderilir; diğer sekmedeki yıldız/tur/cihaz ezilmez
      const patch: ProfileEditablePatch = {};
      const cleanName = name.trim().slice(0, 20) || init.name;
      if (cleanName !== init.name) patch.name = cleanName;
      if (avatar !== init.avatar) patch.avatar = avatar;
      if (ageGroup !== init.ageGroup) patch.ageGroup = ageGroup;
      if (deviceType !== init.deviceType) patch.deviceType = deviceType;
      if (deviceSide !== init.deviceSide) patch.deviceSide = deviceSide;
      if (Object.keys(patch).length > 0) {
        props.onUpdate(init.id, patch);
      } else {
        props.onCancel();
      }
    } else {
      props.onCreate(createProfile({ name, avatar, ageGroup, deviceType, deviceSide, existingCount: props.existingCount }));
    }
  };

  return (
    <Modal title={init ? 'Kişiyi düzenle' : 'Yeni kişi'} onClose={props.onCancel}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className="field">
          <span className="field__label">Takma ad</span>
          <input
            className="input input--lg"
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
            placeholder="Örn. Minik Ayı, E.K."
            autoFocus
          />
          <span className={cx('field__hint', looksLikeRealName(name) && 'is-warn')}>
            {looksLikeRealName(name)
              ? 'Bu gerçek bir ad-soyad gibi görünüyor. Gizlilik için takma ad ya da baş harfler önerilir.'
              : 'Gerçek ad yerine takma ad ya da baş harfler kullanın.'}
          </span>
        </label>

        <fieldset className="field">
          <legend className="field__label">Avatar</legend>
          <div className="avatar-grid" role="radiogroup" aria-label="Avatar">
            {PROFILE_AVATARS.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={avatar === a}
                className={cx('avatar-opt', avatar === a && 'is-active')}
                onClick={() => setAvatar(a)}
              >
                {a}
              </button>
            ))}
          </div>
        </fieldset>

        <ChipGroup
          label="Yaş grubu"
          value={ageGroup}
          options={[
            { value: '0-3', label: '0–3 yaş · 3 etkinlik' },
            { value: '3-6', label: '3–6 yaş · 10 etkinlik' },
          ]}
          onChange={setAgeGroup}
        />

        <details className="details" open={deviceType !== 'none'}>
          <summary>Cihaz / taraf notu (isteğe bağlı)</summary>
          <div className="grid-2 grid-2--tight">
            <label className="field">
              <span className="field__label">Cihaz</span>
              <select className="input" value={deviceType} onChange={(e) => setDeviceType(e.target.value as DeviceType)}>
                {(Object.keys(DEVICE_TYPE_LABELS) as DeviceType[]).map((k) => (
                  <option key={k} value={k}>
                    {DEVICE_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field__label">Taraf</span>
              <select className="input" value={deviceSide} onChange={(e) => setDeviceSide(e.target.value as DeviceSide)}>
                {(Object.keys(DEVICE_SIDE_LABELS) as DeviceSide[]).map((k) => (
                  <option key={k} value={k}>
                    {DEVICE_SIDE_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted small">Bu not yalnız uzman görünümünde bağlam içindir; oyunların davranışını değiştirmez.</p>
        </details>

        <div className="btn-row btn-row--end">
          <button type="button" className="btn btn--ghost" onClick={props.onCancel}>
            Vazgeç
          </button>
          <button type="submit" className="btn btn--primary">
            <Check size={18} aria-hidden /> {init ? 'Kaydet' : 'Kişiyi ekle'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
