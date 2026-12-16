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
  appVersion: '1.0.0',
  dataVersion: '2026.12.1',
  author: {
    fullName: 'Ody. [Ad Soyad]',
    title: 'Odyolog',
    university: 'Odyoloji Bölümü Mezunu',
    bio: '0–6 yaş işitsel gelişim ve ev tabanlı dinleme materyalleri üzerine çalışan odyolog. Bu platform, ailelerin ve uzmanların ev ortamında Türkçe fonolojiye uygun, yapılandırılmış dinleme çalışmaları yapabilmesi için tasarlanmıştır.',
    authorshipNote:
      'Klinik tasarım, Türkçe fonolojik içerik ve pedagojik kararlar geliştirici odyoloğa aittir; yazılım geliştirme yapay zekâ destekli olarak yürütülmüştür.',
    photoUrl: '',
    email: 'odyolog@ornek.com',
    linkedinUrl: 'https://www.linkedin.com',
    cvUrl: '',
    demoVideoUrl: '',
    city: 'Türkiye',
  },
  practice: {
    consultationTitle: 'Ebeveyn Rehberliği & Kurum İşbirliği',
    consultationNote:
      'Ev çalışma programı planlaması veya kurumlar için özelleştirilmiş içerik/ses paketi işbirliği hakkında bilgi almak için ulaşabilirsiniz.',
    contactCtaLabel: 'İletişime Geç',
    contactUrl: 'mailto:odyolog@ornek.com',
    institutionNote:
      'Rehabilitasyon merkezleri ve eğitim kurumları için ev programı şablonları ve ses paketi kurulumu desteklenir.',
  },
  legal: {
    scopeBanner:
      'Bu uygulama 0–6 yaş ev ortamı dinleme oyunları için eğitsel destek aracıdır; tarama, tanı, tedavi veya işitme cihazı/implant performans izleme aracı değildir.',
    privacySummary:
      'Verileriniz hiçbir sunucuya gönderilmez; profiller, çalışma özetleri ve ses kayıtları yalnızca bu cihazın tarayıcısında saklanır. Profil adında gerçek ad yerine takma ad veya kod kullanmanız önerilir.',
    mdrNote:
      'AB Tıbbi Cihaz Tüzüğü (MDR 2017/745 Kural 11) ve Türkiye Tıbbi Cihaz Yönetmeliği kapsamında bu yazılım; tıbbi tanı, tedavi kararı, dozaj veya fizyolojik izleme amacıyla tasarlanmamıştır. Yalnızca eğitsel ev egzersizi ve ebeveyn-çocuk etkileşim desteği sunar.',
  },
};
