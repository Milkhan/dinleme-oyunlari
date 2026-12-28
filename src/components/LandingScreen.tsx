import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Ear,
  FileText,
  Layers,
  Linkedin,
  Mail,
  Mic,
  PlayCircle,
  QrCode,
  ShieldCheck,
  Shapes,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { CLINICIAN_CONFIG } from '@/config/clinician';
import { ERBER_LABELS, MENU_ORDER_0_3, MENU_ORDER_3_6 } from '@/data/activities';
import type { ErberStage, Profile } from '@/types/game';
import { formatDateTr, useStickyOffset } from '@/components/common';
import { ContactForm } from '@/components/ContactForm';

const STAGES: ErberStage[] = ['detection', 'discrimination', 'identification', 'comprehension'];
const ACTIVITY_COUNT = MENU_ORDER_0_3.length + MENU_ORDER_3_6.length;

/** "Ody. [Ad Soyad]" → "AS"; unvan kısaltmalarını ve köşeli ayraçları atar */
function initialsOf(fullName: string): string {
  const words = fullName
    .replace(/\b(Ody|Dr|Uzm|Prof|Doç|Öğr|Gör)\.\s*/gi, '')
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toLocaleUpperCase('tr-TR');
}

const FEATURES: { icon: ReactNode; tone: string; title: string; text: string }[] = [
  {
    icon: <Shapes size={22} aria-hidden />,
    tone: 'sun',
    title: `0–3 ve 3–6 yaş için ${ACTIVITY_COUNT} etkinlik`,
    text: 'Küçükler hayvan ve çevre seslerini keşfeder. Büyükler kalın–ince, kaç kere, sık karışan sesler, gürültüde dinleme ve “önce…, sonra…” yönergeleriyle çalışır.',
  },
  {
    icon: <Layers size={22} aria-hidden />,
    tone: 'brand',
    title: 'Erber’in işitsel hiyerarşisi',
    text: 'Her etkinlik algılama, ayırt etme, tanıma ve anlama basamaklarından birine bağlı. Çocuk bir basamakta rahatlamadan üstüne geçmek zorunda değil.',
  },
  {
    icon: <Ear size={22} aria-hidden />,
    tone: 'olive',
    title: 'Ebeveynin sesiyle Ling-6',
    text: 'Altı sesi (m, u, a, i, ş, s) ebeveyn ağzını örterek söyler; tablet ses çalmaz. Sıra karışır, araya sessiz denemeler girer, mesafe not edilir.',
  },
  {
    icon: <QrCode size={22} aria-hidden />,
    tone: 'coral',
    title: 'QR kodla ev programı',
    text: 'Uzman seansın sonunda haftalık programı hazırlar, aile kodu okutur. Program bilgisi bağlantının içinde taşınır; araya bir sunucu girmez.',
  },
  {
    icon: <FileText size={22} aria-hidden />,
    tone: 'brand',
    title: 'A4 ev çalışma özeti',
    text: 'Hangi etkinlik, hangi gün, hangi ses çiftleri karıştı: tek sayfalık PDF olarak indirilir. Normlu puan ya da başarı yüzdesi içermez.',
  },
  {
    icon: <Mic size={22} aria-hidden />,
    tone: 'sun',
    title: 'Türkçe ses paketi ve kayıt stüdyosu',
    text: 'Sözcükler hazır Türkçe kayıtlardan çalınır. İsteyen ebeveyn ya da uzman kendi sesini kaydedip sözcüklere ekleyebilir.',
  },
];

export function LandingScreen(props: {
  resumeProfile: Profile | null;
  onOpenApp: () => void;
  onResume: (id: string) => void;
  onOpenMethodology: () => void;
}) {
  const cfg = CLINICIAN_CONFIG;
  const a = cfg.author;
  const resume = props.resumeProfile;
  const initials = initialsOf(a.fullName);
  const barRef = useStickyOffset<HTMLElement>();

  return (
    <div className="landing">
      <header ref={barRef} className="lp-bar">
        <a className="lp-bar__brand" href="#ust" aria-label={`${cfg.appName} — sayfanın başı`}>
          <span className="lp-bar__logo" aria-hidden>
            <Ear size={22} strokeWidth={2.4} />
          </span>
          <span className="lp-bar__name">{cfg.appName}</span>
        </a>
        <nav className="lp-bar__nav" aria-label="Sayfa bölümleri">
          <a href="#ozellikler">Özellikler</a>
          <a href="#yaklasim">Klinik yaklaşım</a>
          <a href="#odyolog">Odyolog hakkında</a>
          <a href="#iletisim">İletişim</a>
        </nav>
        <button type="button" className="btn btn--primary btn--sm lp-bar__cta" onClick={props.onOpenApp}>
          Uygulamayı aç
        </button>
      </header>

      <main id="ust">
        {/* ------------------------------ Giriş ------------------------------ */}
        <section className="lp-hero" aria-labelledby="lp-title">
          <div className="lp-hero__text">
            <p className="kicker">0–6 yaş · Türkçe · ev ortamı</p>
            <h1 id="lp-title" className="lp-hero__title">
              Dinlemek de öğrenilir.
              <span className="lp-hero__title-2">
                Evde, oyunla, <span className="lp-mark">birlikte</span>.
              </span>
            </h1>
            <p className="lp-hero__lead">
              0–6 yaş çocuklar için hazırlanmış Türkçe dinleme etkinlikleri; sesi fark etmekten iki adımlı bir yönergeyi
              anlamaya kadar küçük adımlarla ilerler. Kurulum, üyelik ya da ücret yok; çalışmalar yalnızca bu cihazda saklanır.
            </p>

            {resume ? (
              <button
                type="button"
                className="lp-resume"
                onClick={() => props.onResume(resume.id)}
                aria-label={`Kaldığın yerden devam et (${resume.name})`}
              >
                <span className="lp-resume__avatar" aria-hidden>
                  {resume.avatar}
                </span>
                <span className="lp-resume__text">
                  <span className="lp-resume__label">Kaldığın yerden devam et</span>
                  <span className="lp-resume__meta">
                    {resume.name} · {resume.ageGroup} yaş
                    {resume.lastPlayedAt ? ` · son: ${formatDateTr(resume.lastPlayedAt)}` : ''}
                  </span>
                </span>
                <ArrowRight size={20} aria-hidden className="lp-resume__arrow" />
              </button>
            ) : null}

            <div className="lp-hero__ctas">
              <button type="button" className="btn btn--primary btn--lg" onClick={props.onOpenApp}>
                Etkinliklere başla <ArrowRight size={20} aria-hidden />
              </button>
              <button type="button" className="btn btn--ghost btn--lg" onClick={props.onOpenMethodology}>
                <BookOpen size={20} aria-hidden /> Klinik yaklaşım ve metodoloji
              </button>
            </div>
            <p className="lp-hero__note">Telefon, tablet ve bilgisayarda tarayıcıdan açılır; bir kez açıldıktan sonra internetsiz de çalışır.</p>
          </div>

          <aside className="lp-preview" aria-label="Bir bakışta">
            <div className="lp-preview__wave" aria-hidden>
              {[18, 34, 52, 30, 64, 42, 24, 56, 38, 20, 46, 28, 14].map((h, i) => (
                <span key={i} style={{ height: `${h}px` }} className={i === 4 || i === 7 ? 'is-sun' : undefined} />
              ))}
            </div>
            <dl className="lp-preview__list">
              <div>
                <dt>Etkinlikler</dt>
                <dd>
                  {ACTIVITY_COUNT} oyun, iki yaş grubuna ayrılmış: {MENU_ORDER_0_3.length} tanesi 0–3, {MENU_ORDER_3_6.length}{' '}
                  tanesi 3–6 yaş için.
                </dd>
              </div>
              <div>
                <dt>Basamaklar</dt>
                <dd>Erber’in dört basamağı; menüde basamağa göre süzülür.</dd>
              </div>
              <div>
                <dt>Günlük kontrol</dt>
                <dd>Ling-6, ebeveynin kendi sesiyle.</dd>
              </div>
              <div>
                <dt>Uzmana giden</dt>
                <dd>Tek sayfalık A4 PDF ev çalışma özeti.</dd>
              </div>
            </dl>
            <ol className="lp-preview__ladder" aria-label="Erber basamakları">
              {STAGES.map((s) => (
                <li key={s} className={`lp-step lp-step--${s}`}>
                  {ERBER_LABELS[s].tr}
                </li>
              ))}
            </ol>
          </aside>
        </section>

        {/* ------------------------------ Neler var ------------------------------ */}
        <section id="ozellikler" className="lp-section" aria-labelledby="lp-features">
          <div className="lp-section__head">
            <p className="kicker">Neler var?</p>
            <h2 id="lp-features" className="lp-section__title">
              Seansla ev arasında kalan boşluk için
            </h2>
            <p className="lp-section__lead">
              Uzmanın seansta çalıştığı beceriler evde de sürsün diye hazırlandı. Her parça tek başına da kullanılabilir.
            </p>
          </div>
          <ul className="lp-features">
            {FEATURES.map((f) => (
              <li key={f.title} className="lp-feature">
                <span className={`lp-feature__icon lp-feature__icon--${f.tone}`}>{f.icon}</span>
                <h3 className="lp-feature__title">{f.title}</h3>
                <p className="lp-feature__text">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* ------------------------------ Klinik yaklaşım ------------------------------ */}
        <section id="yaklasim" className="lp-approach" aria-labelledby="lp-approach-title">
          <div className="lp-approach__inner">
            <div className="lp-approach__head">
              <p className="lp-approach__kicker">Klinik yaklaşım</p>
              <h2 id="lp-approach-title" className="lp-section__title">
                Önce sesi fark etmek, sonra anlamak
              </h2>
              <p>
                Etkinlikler Erber’in (1982) dört basamaklı işitsel beceri modeline göre sıralandı. Ses içeriği Türkçenin
                fonolojisine göre seçildi: önce ötümlülük (p–b, t–d), sonra akıcı ve genizsil sesler, en son çıkış yeri farkları.
              </p>
            </div>
            <ol className="lp-ladder">
              {STAGES.map((s, i) => (
                <li key={s} className="lp-ladder__step">
                  <span className={`lp-ladder__num lp-ladder__num--${s}`} aria-hidden>
                    {i + 1}
                  </span>
                  <div>
                    <h3>{ERBER_LABELS[s].tr}</h3>
                    <p>{ERBER_LABELS[s].desc}</p>
                  </div>
                </li>
              ))}
            </ol>
            <ul className="lp-approach__rules">
              <li>Her turda yalnız ilk deneme sayılır; sesi yeniden dinlemek ayrı tutulur.</li>
              <li>Ling-6 kontrolünde tablet ses çalmaz, kalibrasyon iddiası yoktur.</li>
              <li>Ebeveyne puan değil, ne çalışıldığı gösterilir.</li>
            </ul>
            <button type="button" className="btn btn--sun" onClick={props.onOpenMethodology}>
              <BookOpen size={18} aria-hidden /> Metodolojinin tamamı
            </button>
          </div>
        </section>

        {/* ------------------------------ Odyolog ------------------------------ */}
        <section id="odyolog" className="lp-section" aria-labelledby="lp-author">
          <div className="lp-section__head">
            <p className="kicker">Odyolog hakkında</p>
            <h2 id="lp-author" className="lp-section__title">
              Bu uygulamayı kim hazırladı?
            </h2>
          </div>

          <article className="lp-author">
            <div className="lp-author__portrait">
              {a.photoUrl ? (
                <img src={a.photoUrl} alt={a.fullName} width={160} height={160} loading="lazy" />
              ) : (
                <span className="lp-author__initials" aria-hidden>
                  {initials || <Ear size={44} />}
                </span>
              )}
            </div>
            <div className="lp-author__body">
              <h3 className="lp-author__name">{a.fullName}</h3>
              <p className="lp-author__role">
                {a.title} · {a.university} · {a.city}
              </p>
              <div className="lp-author__bio">
                {a.bio.split('\n\n').map((para, idx) => (
                  <p key={idx} style={{ margin: idx > 0 ? '10px 0 0' : 0 }}>
                    {para}
                  </p>
                ))}
              </div>
              <div className="lp-author__links">
                {a.linkedinUrl ? (
                  <a className="btn btn--ghost btn--sm" href={a.linkedinUrl} target="_blank" rel="noreferrer">
                    <Linkedin size={16} aria-hidden /> LinkedIn
                  </a>
                ) : null}
                {a.email ? (
                  <a className="btn btn--ghost btn--sm" href={`mailto:${a.email}`}>
                    <Mail size={16} aria-hidden /> E-posta
                  </a>
                ) : null}
                {a.cvUrl ? (
                  <a className="btn btn--ghost btn--sm" href={a.cvUrl} target="_blank" rel="noreferrer">
                    <FileText size={16} aria-hidden /> Özgeçmiş
                  </a>
                ) : null}
                {a.demoVideoUrl ? (
                  <a className="btn btn--ghost btn--sm" href={a.demoVideoUrl} target="_blank" rel="noreferrer">
                    <PlayCircle size={16} aria-hidden /> 90 saniyelik tanıtım
                  </a>
                ) : null}
              </div>
            </div>
          </article>

          {cfg.mode === 'practice' && cfg.practice ? (
            <article className="practice-card lp-practice">
              <div className="practice-card__icon" aria-hidden>
                <Briefcase size={26} />
              </div>
              <div>
                <h3>{cfg.practice.consultationTitle}</h3>
                <p>{cfg.practice.consultationNote}</p>
                <p className="muted small">
                  <Building2 size={14} aria-hidden /> {cfg.practice.institutionNote}
                </p>
                <a className="btn btn--primary" href={cfg.practice.contactUrl}>
                  {cfg.practice.contactCtaLabel}
                </a>
              </div>
            </article>
          ) : null}
        </section>

        {/* ------------------------------ İletişim ------------------------------ */}
        <section id="iletisim" className="lp-section lp-contact" aria-labelledby="lp-contact-title">
          <div className="lp-section__head">
            <p className="kicker">İletişim</p>
            <h2 id="lp-contact-title" className="lp-section__title">
              Bir sorunuz ya da öneriniz mi var?
            </h2>
          </div>
          <ContactForm />
        </section>
      </main>

      {/* ------------------------------ Alt bilgi ------------------------------ */}
      <footer className="lp-footer">
        <div className="lp-footer__inner">
          <div className="lp-footer__col">
            <p className="lp-footer__title">
              <ShieldCheck size={18} aria-hidden /> Kapsam
            </p>
            <p>{cfg.legal.scopeBanner}</p>
          </div>
          <div className="lp-footer__col">
            <p className="lp-footer__title">
              <ShieldCheck size={18} aria-hidden /> Gizlilik
            </p>
            <p>{cfg.legal.privacySummary}</p>
          </div>
          <p className="lp-footer__meta">
            {cfg.appName} · sürüm {cfg.appVersion} · {a.fullName}
          </p>
        </div>
      </footer>
    </div>
  );
}
