import { Briefcase, Building2, FileText, GraduationCap, Linkedin, Mail, PlayCircle, ShieldCheck } from 'lucide-react';
import { CLINICIAN_CONFIG } from '@/config/clinician';
import { ContactForm } from '@/components/ContactForm';
import { ERBER_LABELS, GAME_CATALOG, MENU_ORDER_0_3, MENU_ORDER_3_6 } from '@/data/activities';
import { CONFUSABLE_PAIRS, LING6_SPECS } from '@/data/phonology';
import type { ErberStage } from '@/types/game';
import { ScreenHeader } from '@/components/common';

const STAGES: ErberStage[] = ['detection', 'discrimination', 'identification', 'comprehension'];

export function MethodologyScreen(props: { onBack: () => void }) {
  const cfg = CLINICIAN_CONFIG;
  const a = cfg.author;
  const allGames = [...MENU_ORDER_0_3, ...MENU_ORDER_3_6];

  return (
    <div className="page">
      <ScreenHeader title="Metodoloji & Geliştirici" subtitle={`${cfg.appName} · sürüm ${cfg.appVersion} · veri ${cfg.dataVersion}`} onBack={props.onBack} />
      <div className="page__content page__content--doc">
        <nav className="toc" aria-label="İçindekiler">
          <a href="#erber">Erber hiyerarşisi</a>
          <a href="#ling6">Ling-6</a>
          <a href="#fonoloji">Türkçe fonoloji</a>
          <a href="#mdr">MDR Kural 11</a>
          <a href="#vaka">Vaka anlatımı</a>
          <a href="#gelistirici">Geliştirici odyolog</a>
          <a href="#iletisim">İletişim</a>
        </nav>

        <section id="erber" className="doc-section">
          <p className="kicker">Klinik çerçeve</p>
          <h2>Erber işitsel beceri hiyerarşisi</h2>
          <p>
            Etkinlikler Erber’in (1982) dört basamaklı işitsel beceri modeline göre sınıflanır. Bir çocuk bir basamakta
            kendini güvende hissetmeden bir üst basamağa geçmek zorunda değildir; menüdeki basamak süzgeci bu yüzden vardır.
          </p>
          <div className="erber-ladder">
            {STAGES.map((s, i) => (
              <div key={s} className={`erber-step erber-step--${s}`}>
                <span className="erber-step__num">{i + 1}</span>
                <div>
                  <h3>
                    {ERBER_LABELS[s].tr} <span className="muted">· {ERBER_LABELS[s].en}</span>
                  </h3>
                  <p>{ERBER_LABELS[s].desc}</p>
                  <p className="erber-step__games">
                    {allGames
                      .filter((id) => GAME_CATALOG[id].erberStages.includes(s))
                      .map((id) => GAME_CATALOG[id].title)
                      .join(' · ')}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <p className="muted small">
            Kayıt ilkesi: her turda yalnız <strong>ilk deneme</strong> doğru/yanlış sayılır; sesi yeniden dinletme ayrı
            “tekrar” olarak tutulur. Böylece sınırsız deneme istatistiği şişirmez. Genel etkinliklerde 4 yıldızda (Dinle
            ve yap · Bahçe modunda 5 yıldızda) bir seviye otomatik açılır; Sık karışan sesler Seviye 4 (ilk ses / harf)
            yetişkin seçimiyle açılır.
          </p>
        </section>

        <section id="ling6" className="doc-section">
          <p className="kicker">Günlük cihaz kontrolü</p>
          <h2>Ling-6 ses kontrolü</h2>
          <p>
            Ling-6, konuşma frekans aralığını kabaca kapsayan altı sesle (m, u, a, i, ş, s) yapılan hızlı bir günlük
            kontroldür. Bu uygulamada tablet hiçbir ses <strong>çalmaz</strong>: hoparlör kalibrasyonu olmadığı için sesleri
            ebeveyn canlı ve ağzı örtülü olarak söyler. Uygulama sırayı karıştırır, mesafeyi kaydeder ve her oturuma iki
            rastgele <strong>sessiz deneme</strong> ekler; çocuk sessizken de “duydum” diyorsa tahmin ediyor olabilir.
          </p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Ses</th>
                  <th scope="col">Yaklaşık bant</th>
                  <th scope="col">Söyleyiş</th>
                </tr>
              </thead>
              <tbody>
                {LING6_SPECS.map((s) => (
                  <tr key={s.sound}>
                    <th scope="row" className="mono">
                      {s.display}
                    </th>
                    <td>{s.freqBand}</td>
                    <td className="small">{s.pronunciationTip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="fonoloji" className="doc-section">
          <p className="kicker">Dil içeriği</p>
          <h2>Türkçe fonolojiye göre içerik</h2>
          <ul className="doc-list">
            <li>
              <strong>Sık karışan sesler</strong> fonolojik zorluğa göre sıralıdır: önce ötümlülük (p–b, t–d, k–g), sonra
              akıcı/genizsil (r–l, n–m, s–z), en son çıkış yeri ve yüksek frekanslı sürtünmeliler (k–t, ç–ş, s–ş).
            </li>
            <li>
              <strong>Hangisini duydun?</strong> 7 seviyede kolay sözcüklerden, aynı sesle başlayan çiftlere, tek sesle
              ayrışan gruplara ve son basamakta ilk ünsüzü değişen kafiyeli dörtlülere ilerler.
            </li>
            <li>
              <strong>Dinle ve yap</strong> yönergeleri Türkçenin ekleriyle kurulur (belirtme -ı/-i, yönelme -a/-e) ve “Önce…,
              sonra…, en son…” kalıbıyla bir, iki ve üç adımlı hâle gelir.
            </li>
            <li>
              <strong>Kayıtlı ses kırpma</strong>: s, ş, f, h gibi sürtünmeli seslerle başlayan/biten sözcüklerde sessizlik
              kırpılmaz; aksi hâlde sözcüğün ayırt edici ucu kesilirdi.
            </li>
            <li>
              <strong>Gürültüde dinle</strong> 2500 Hz alçak geçiren filtreli beyaz gürültü kullanır; kalibre bir SNR ölçümü
              değil, ev alıştırması basamağıdır.
            </li>
          </ul>
          <div className="pair-table">
            {CONFUSABLE_PAIRS.map((g) => (
              <div key={g.key} className="pair-table__row">
                <span className="mono pair-table__label">{g.label}</span>
                <span className={`pair-chip__diff pair-chip__diff--${g.difficulty}`}>Zorluk {g.difficulty}</span>
                <span className="small">{g.featureNote}</span>
              </div>
            ))}
          </div>
        </section>

        <section id="mdr" className="doc-section doc-section--legal">
          <p className="kicker">
            <ShieldCheck size={16} aria-hidden /> Mevzuat sınırı
          </p>
          <h2>MDR Kural 11 sınır değerlendirmesi</h2>
          <p>{cfg.legal.mdrNote}</p>
          <ul className="doc-list">
            <li>Tanı, tarama, eşik bulma ya da cihaz/implant performansı izleme işlevi yoktur.</li>
            <li>Ebeveyn özetinde normlu yüzde veya renkli “başarı/başarısızlık” puanı yoktur; yalnız ne çalışıldığı listelenir.</li>
            <li>Ling-6 kontrolünde tablet ses çalmaz; kalibrasyon iddiası doğmaz.</li>
            <li>Gürültü düzeyleri “hafif / orta / yüksek” ev basamaklarıdır, dB SNR değeri olarak sunulmaz.</li>
          </ul>
          <p className="callout callout--info">{cfg.legal.privacySummary}</p>
        </section>

        <section id="vaka" className="doc-section">
          <p className="kicker">Örnek kullanım</p>
          <h2>Vaka anlatımı (kurgusal)</h2>
          <div className="case">
            <p>
              <strong>“E.”, 4;2 yaş, iki taraflı koklear implant kullanıcısı.</strong> Odyolog seansın sonunda Ev Programı
              ekranında “Sık karışan sesler: k–t, seviye 1, 4 tur” ve “Dinle ve yap: Kutuya koy, seviye 2, 4 tur” içeren bir
              program hazırlar ve QR kodu aileye okutur.
            </p>
            <p>
              Ebeveyn her sabah Ling-6 kontrolünü 1 metreden yapar; iki sessiz denemenin ikisinde de çocuk sakin kalır. Hafta
              içinde aile ana menüde programı ve kalan turları görür. Bir hafta sonra uzman görünümündeki ses çifti tablosunda
              “taş → kaş ×3” karışması öne çıkar; odyolog bir sonraki seansta /k/–/t/ çıkış yeri ayrımına yüz yüze odaklanır.
            </p>
            <p className="muted small">Bu anlatı gerçek bir hastaya ait değildir; yalnızca iş akışını göstermek için yazılmıştır.</p>
          </div>
        </section>

        <section id="gelistirici" className="doc-section">
          <p className="kicker">Geliştirici</p>
          <h2>Geliştirici odyolog</h2>
          <article className="author-card">
            <div className="author-card__avatar" aria-hidden>
              <GraduationCap size={36} />
            </div>
            <div className="author-card__body">
              <h3>{a.fullName}</h3>
              <p className="author-card__title">
                {a.title} · {a.university} · {a.city}
              </p>
              {a.bio.split('\n\n').map((para, idx) => (
                <p key={idx} style={{ margin: idx > 0 ? '10px 0 0' : undefined }}>
                  {para}
                </p>
              ))}
              <div className="btn-row">
                {a.email ? (
                  <a className="btn btn--ghost btn--sm" href={`mailto:${a.email}`}>
                    <Mail size={16} aria-hidden /> E-posta
                  </a>
                ) : null}
                {a.linkedinUrl ? (
                  <a className="btn btn--ghost btn--sm" href={a.linkedinUrl} target="_blank" rel="noreferrer">
                    <Linkedin size={16} aria-hidden /> LinkedIn
                  </a>
                ) : null}
                {a.cvUrl ? (
                  <a className="btn btn--ghost btn--sm" href={a.cvUrl} target="_blank" rel="noreferrer">
                    <FileText size={16} aria-hidden /> Özgeçmiş
                  </a>
                ) : null}
                {a.demoVideoUrl ? (
                  <a className="btn btn--ghost btn--sm" href={a.demoVideoUrl} target="_blank" rel="noreferrer">
                    <PlayCircle size={16} aria-hidden /> Tanıtım videosu
                  </a>
                ) : null}
              </div>
            </div>
          </article>

          {cfg.mode === 'practice' && cfg.practice ? (
            <article className="practice-card">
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

        <section id="iletisim" className="doc-section">
          <p className="kicker">İletişim</p>
          <h2>Bir sorunuz ya da öneriniz mi var?</h2>
          <ContactForm className="contact--flat" />
        </section>

        <p className="legal-note">{cfg.legal.scopeBanner}</p>
      </div>
    </div>
  );
}
