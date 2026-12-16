# Dinleme Becerisi Oyunları

0–6 yaş çocuklar için Türkçe ev ortamı işitsel beceri ve dinleme etkinlikleri (PWA — kurulumsuz, reklamsız, cihaz-içi veri saklama).

> **Kapsam Beyanı:** Bu uygulama 0–6 yaş ev ortamı dinleme oyunları için eğitsel destek aracıdır; tarama, tanı, tedavi veya işitme cihazı/implant performans izleme aracı değildir.

---

## Özellikler

- **0–3 Yaş (3 Etkinlik):** *Sesleri keşfet* (17 hayvan/günlük ses), *Bu ses kimin?*, *Ne sesi bu?* (yansıma sözcükleri).
- **3–6 Yaş (10 Etkinlik):** *Kalın mı, ince mi?* (tanışma ekranlı), *Kaç kere çaldı?*, *Ses nerede?* (stereo uyarı + sol/sağ test), *Hangisini duydun?* (7 seviye — minimal çiftlerden kafiyeli dörtlülere), *Gürültüde dinle*, *Sık karışan sesler* (`p–b`, `t–d`, `k–g`, `s–z`, `r–l`, `n–m`, `k–t`, `ç–ş`, `s–ş`), *İşitsel bellek*, *Dinle ve yap* (Bul/göster, Kırmızı/mavi kutu, Kategori, interaktif Bahçe & Çiftlik sahneleri), *Kategorileri tanıyalım*, *Kategori oyunu*.
- **Erber İşitsel Hiyerarşisi:** Menü filtreleme ve uzman özetinde *Algılama / Ayırt Etme / Tanıma / Anlama* dağılımı.
- **Ling-6 Rehberli Kontrol Listesi:** Tablet ses çalmaz; ebeveynin kendi canlı sesiyle uyguladığı, mesafe ve rastgele **sessiz (catch) denemeli** kayıt akışı.
- **Sunucusuz Terapist Ev Programı (QR / Link):** Terapist haftalık etkinlik ve seviyeleri seçip URL/QR kod üretir; ebeveyn okuttuğunda profiline otomatik yüklenir (\$0 sunucu).
- **3 Katmanlı Ses Motoru & Kayıt Stüdyosu:** Mikrofon kaydı (sürtünmeli `/s, ş, f, h/` korumalı kırpma + düzey uyarısı), dosya yükleme, **ZIP ses paketi dışa/içe aktarma** ve Türkçe Web Speech API demo yedeği.
- **Gerçek Vektör A4 PDF "Ev Çalışma Özeti":** Ebeveyn Özeti ve Uzman Görünümü (ilk deneme doğrusu + tekrar + ses çifti karışıklık tablosu) ayrı indirilir.
- **Çevrimdışı PWA & Veri Güvenliği:** Veriler sunucuya gönderilmez, cihazda saklanır; JSON yedekle/geri yükle ve Safari 7 gün veri koruması uyarısı bulunur.

---

## Kendi Bilgilerinizi Güncelleme (Kod Bilmeden)

Tüm geliştirici/odyolog bilgileri ve yayın modu tek dosyadadır: [`src/config/clinician.ts`](src/config/clinician.ts).

1. `author` bölümünde adınızı (`fullName`), üniversitenizi, kısa biyografinizi, e-posta ve LinkedIn bağlantınızı güncelleyin.
2. `mode` alanını hedefinize göre seçin:
   - `'portfolio'` *(varsayılan)*: İş başvuruları, LinkedIn ve akademik vitrin için — sıfır ticari çağrı, sıfır çıkar çatışması.
   - `'practice'`: Kendi kliniğiniz/danışmanlığınız için yasal izinleri tamamladığınızda iletişim ve kurum işbirliği bölümünü açar.

---

## Geliştirme ve Yayınlama

```bash
npm install
npm run dev          # Yerel geliştirme sunucusu
npm run typecheck    # TypeScript kontrolü
npm test             # Davranış ve klinik doğrulama testleri (Vitest)
npm run build        # Üretim PWA derlemesi (dist/)
```

### Ücretsiz Web Yayını (Cloudflare Pages — Ticari Kullanım Serbest, Sınırsız Trafik)

1. Bu depoyu kendi GitHub hesabınıza fork/kopyalayın.
2. [Cloudflare Pages](https://pages.cloudflare.com/) üzerinde **Create a project → Connect to Git** ile depoyu bağlayın.
3. Ayarlar:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Her `main` push'unda site otomatik ve \$0 maliyetle güncellenir.

---

## Portfolyo & Mülakat Hazırlık Önerileri

- **90 Saniyelik Demo Video:** Profil oluşturma → *Hangisini duydun?* (Seviye 7 kafiyeli dörtlü) → *Dinle ve yap* (Bahçe/Çiftlik) → *Ling-6* → *Uzman PDF Özeti* akışını ekran kaydıyla çekip `clinician.ts` içindeki `demoVideoUrl` alanına ekleyin.
- **Kendi Ses Paketiniz:** Uygulama içindeki *Ses Ayarı → Kayıt Stüdyosu* bölümünden kendi sesinizle (ve mümkünse bir erkek konuşmacıyla) sözcükleri kaydedip **ZIP olarak dışa aktar** düğmesiyle paylaşabilirsiniz.
- **Saha Doğrulaması:** 3 meslektaşınızdan yapılandırılmış geri bildirim ve 5 aileden 2 haftalık kullanım gözlemi toplamanız mülakatlarda çok güçlü kanıt sunar.

---

## Lisans

Kod: MIT · Görsel ve kütüphane lisansları için bkz. [`ASSETS_LICENSE.md`](ASSETS_LICENSE.md).
