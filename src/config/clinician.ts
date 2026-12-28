/**
 * Geliştirici Odyolog & Yayın Modu Yapılandırması
 *
 * Bu dosya öğrencinin kod yazmadan kendi bilgilerini ve yayın modunu
 * güncelleyebilmesi için tek giriş noktasıdır.
 *
 * mode:
 * - 'portfolio': İş arama & akademik vitrin (0 ticari çağrı, çıkar çatışması yok).
 * - 'practice' : Kendi kliniği/danışmanlığı için iletişim ve kurum işbirliği açık.
 */

export type SiteMode = 'portfolio' | 'practice';

export interface ClinicianConfig {
  mode: SiteMode;
  appName: string;
  appSubtitle: string;
  appVersion: string;
  dataVersion: string;
  author: {
    fullName: string;
    title: string;
    university: string;
    bio: string;
    authorshipNote: string;
    /** Vitrin fotoğrafı (ör. '/odyolog.jpg'); boşsa ad-soyadın baş harfleri gösterilir */
    photoUrl?: string;
    email: string;
    /** Spam korumalı iletişim formu adresi (Formspree, Web3Forms veya /api/contact). Boşsa demo/hazırlık modu. */
    contactFormEndpoint?: string;
    linkedinUrl: string;
    cvUrl?: string;
    demoVideoUrl?: string;
    city: string;
  };
  practice?: {
    consultationTitle: string;
    consultationNote: string;
    contactCtaLabel: string;
    contactUrl: string;
    institutionNote: string;
  };
  legal: {
    scopeBanner: string;
    privacySummary: string;
    mdrNote: string;
  };
}

export const CLINICIAN_CONFIG: ClinicianConfig = {
  mode: 'portfolio',
  appName: 'Dinleme Becerisi Oyunları',
  appSubtitle: '0–6 yaş çocuklar için Türkçe ev ortamı dinleme etkinlikleri',
  appVersion: '2.0.3',
  dataVersion: '2026.12.4',
  author: {
    fullName: 'Melike Balcı',
    title: 'Uzman Odyolog',
    university: 'Gülhane SBÜ (2023) · Ege Üniversitesi YL (2026)',
    bio: "Gülhane Sağlık Bilimleri Üniversitesi Odyoloji Lisans Programı'ndan 2023 yılında mezun olmuştur. Ege Üniversitesi Sağlık Bilimleri Enstitüsü Odyoloji Tezli Yüksek Lisans Programı'nı 2026 yılında tamamlamıştır.\n\nMesleki deneyimleri kapsamında pediatrik odyoloji, işitsel rehabilitasyon ve çocukların gelişimsel süreçleri üzerine çalışmalar yürütmüş; özel eğitim ve rehabilitasyon merkezleri ile çeşitli hastanelerin odyoloji kliniklerinde görev almıştır. Lisansüstü eğitimi kapsamında çocukların işitsel, dilsel ve bilişsel gelişim süreçleri üzerine çalışmalar yürütmüştür.\n\nÇalışmalarını, çocukların işitsel gelişimini destekleyen bilimsel temelli değerlendirme ve rehabilitasyon materyallerinin geliştirilmesi üzerine sürdürmektedir.",
    authorshipNote: '',
    photoUrl: '',
    email: '',
    contactFormEndpoint: '',
    linkedinUrl: '',
    cvUrl: '',
    demoVideoUrl: '',
    city: 'Türkiye',
  },
  practice: {
    consultationTitle: 'Ebeveyn Rehberliği & Kurum İşbirliği',
    consultationNote:
      'Ev çalışma programı planlaması veya kurumlar için özelleştirilmiş içerik/ses paketi işbirliği hakkında bilgi almak için iletişim formunu kullanabilirsiniz.',
    contactCtaLabel: 'İletişim Formu',
    contactUrl: '#iletisim',
    institutionNote:
      'Rehabilitasyon merkezleri ve eğitim kurumları için ev programı şablonları ve ses paketi kurulumu desteklenir.',
  },
  legal: {
    scopeBanner:
      'Bu uygulama 0–6 yaş ev ortamı dinleme oyunları için eğitsel destek aracıdır; tarama, tanı, tedavi veya işitme cihazı/implant performans izleme aracı değildir.',
    privacySummary:
      'Üyelik gerekmez; çalışma kayıtları yalnızca kendi cihazınızda tutulur.',
    mdrNote:
      'AB Tıbbi Cihaz Tüzüğü (MDR 2017/745 Kural 11) ve Türkiye Tıbbi Cihaz Yönetmeliği kapsamında bu yazılım; tıbbi tanı, tedavi kararı, dozaj veya fizyolojik izleme amacıyla tasarlanmamıştır. Yalnızca eğitsel ev egzersizi ve ebeveyn-çocuk etkileşim desteği sunar.',
  },
};
