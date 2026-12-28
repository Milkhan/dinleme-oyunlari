# Dinleme Becerisi Oyunları

0–6 yaş çocuklar için Türkçe ev ortamı işitsel beceri ve dinleme etkinlikleri (PWA — kurulumsuz, reklamsız, çevrimdışı uyumlu, cihaz-içi veri saklama).

> **Kapsam Beyanı:** Bu uygulama 0–6 yaş ev ortamı dinleme oyunları için eğitsel destek aracıdır; tarama, tanı, tedavi veya işitme cihazı/implant performans izleme aracı değildir.

---

## Özellikler

- **0–3 Yaş (3 Etkinlik):** *Sesleri keşfet* (17 gerçek hayvan ve günlük nesne ses efekti), *Bu ses kimin?*, *Ne sesi bu?*.
- **3–6 Yaş (10 Etkinlik):** *Kalın mı, ince mi?* (tanışma ekranlı), *Kaç kere çaldı?*, *Ses nerede?* (stereo uyarı + sol/sağ test, 3. seviyede orta yön), *Hangisini duydun?* (7 seviye — minimal çiftlerden kafiyeli dörtlülere), *Gürültüde dinle*, *Sık karışan sesler* (`p–b`, `t–d`, `k–g`, `s–z`, `r–l`, `n–m`, `k–t`, `ç–ş`, `s–ş`; Seviye 1–3 sözcük ayırt etme + Seviye 4 ilk ses / harf bulma), *İşitsel bellek* (30 öğeli tek havuz, 3 seviye), *Dinle ve yap* (*Kırmızı/mavi kutu* 4 seviye + *Bahçe* sahnesi 2 seviye), *Kategorileri tanıyalım*, *Kategori oyunu* (*Hangisi?* ve *Hangisi değil?*).
- **Erber İşitsel Hiyerarşisi:** Menü filtreleme ve uzman özetinde *Algılama / Ayırt Etme / Tanıma / Anlama* dağılımı.
- **Ling-6 Rehberli Kontrol Listesi:** Tablet ses çalmaz; ebeveynin kendi canlı sesiyle uyguladığı, mesafe ve rastgele **sessiz (catch) denemeli** kayıt akışı.
- **Sunucusuz Terapist Ev Programı (QR / Link):** Terapist haftalık etkinlik, mod, ses çifti ve seviyeleri seçip URL/QR kod üretir; ebeveyn okuttuğunda profiline otomatik yüklenir (\$0 sunucu).
- **Çok Katmanlı Ses Motoru & Kayıt Stüdyosu:** 257 eşitlenmiş Türkçe konuşma kaydı + 17 gerçek ses efekti (PWA önbelleğinde çevrimdışı hazır), mikrofon kaydı (sürtünmeli `/s, ş, f, h/` korumalı kırpma + düzey uyarısı), dosya yükleme, **ZIP ses paketi dışa/içe aktarma** ve tarayıcı Web Speech API yedeği.
- **Gerçek Vektör A4 PDF "Ev Çalışma Özeti":** Ebeveyn Özeti ve Uzman Görünümü (ilk deneme doğrusu, tekrar, ses çifti karışıklık tablosu, Seviye 4 ilk-ses takibi ve Ling-6 günlüğü) ayrı indirilir.
- **Çevrimdışı PWA & Veri Güvenliği:** Veriler sunucuya gönderilmez, cihazda saklanır; JSON yedekle/geri yükle desteği bulunur.

---

## Kendi Bilgilerinizi Güncelleme (Kod Bilmeden)

Tüm geliştirici/odyolog bilgileri ve yayın modu tek dosyadadır: [`src/config/clinician.ts`](src/config/clinician.ts).

1. `author` bölümünde adınızı (`fullName`), üniversitenizi, kısa biyografinizi ve iletişim/LinkedIn bilgilerinizi güncelleyin.
2. `mode` alanını hedefinize göre seçin:
   - `'portfolio'` *(varsayılan)*: İş başvuruları, LinkedIn ve akademik vitrin için — sıfır ticari çağrı, sıfır çıkar çatışması.
   - `'practice'`: Kendi kliniğiniz/danışmanlığınız için yasal izinleri tamamladığınızda iletişim ve kurum işbirliği bölümünü açar.

---

## Geliştirme ve Yayınlama

```bash
npm install
npm run dev          # Yerel geliştirme sunucusu
npm run typecheck    # TypeScript kontrolü
npm test             # Davranış, migrasyon ve envanter testleri (Vitest)
npm run build        # Üretim PWA derlemesi (dist/)
```

### Ücretsiz Web Yayını (Cloudflare Workers Static Assets)

Proje `@cloudflare/vite-plugin` ve `cloudflare.config.ts` ile Cloudflare Workers Static Assets üzerinde SPA yönlendirmeli olarak yayınlanır:

```bash
npm run build && cf deploy
```

---

## Lisans

Kod: MIT · Ses, görsel ve kütüphane lisansları ile atıflar için bkz. [`ASSETS_LICENSE.md`](ASSETS_LICENSE.md).
