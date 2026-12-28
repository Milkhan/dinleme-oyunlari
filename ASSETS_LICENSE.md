# Varlık ve Kütüphane Lisans Kaydı

Bu proje ticari ve ticari olmayan kullanımlara açık özgür/uyumlu lisanslı yazılım kütüphaneleri, yazı tipleri ve ses varlıkları kullanır. `CC BY-NC` veya `CC BY-ND` gibi ticari kullanıma kapalı lisanslı varlıklar dışlanmıştır. 0–3 yaş gerçek ses efektlerinde Wikimedia Commons üzerindeki **Public Domain**, **CC BY 4.0**, **CC BY-SA 3.0** ve **CC BY-SA 4.0** kayıtları atıf ve lisans koşullarına uyularak kullanılır (ilgili CC BY-SA ses dosyaları kendi lisansları altında paylaşılır).

## Yazılım Kütüphaneleri, Görseller ve Yazı Tipleri

| Varlık / Paket | Kaynak | Lisans | Kullanım |
|---|---|---|---|
| UI İkonları | `lucide-react` | ISC (MIT uyumlu) | Navigasyon, ses, rapor, ayar ikonları |
| Çocuk Dostu Nesne İllüstrasyonları | Özel temiz SVG kütüphanesi + MIT lisanslı Fluent Emoji Flat SVG | MIT / CC0 | Oyun kartları, kategoriler, Bahçe sahnesi |
| Yazı Tipleri | Nunito, Plus Jakarta Sans (Google Fonts) | SIL OFL 1.1 | Başlık ve gövde tipografisi |
| PDF Üretimi | `pdfmake` (Roboto Türkçe destekli) | MIT | A4 vektör Ev Çalışma Özeti PDF |
| QR Kod Üretimi | `qrcode` | MIT | Sunucusuz Terapist Ev Programı QR kodu |
| ZIP Paketleme | `jszip` | MIT / GPLv3 dual (MIT seçildi) | Kayıt Stüdyosu ses paketi dışa/içe aktarma |
| Türkçe Konuşma Paketi (257 klip) | Azure AI Speech (`tr-TR-EmelNeural`, eşitlenmiş statik MP3) + kullanıcı kendi kayıtları + Web Audio sentez | Proje çıktısı / Kullanıcıya ait / Web Standardı | 3–6 yaş sözcük, yönerge ve ton uyaranları |

## 0–3 Yaş Gerçek Ses Efektleri (`public/audio/sfx/`)

Tüm 17 ses efekti Wikimedia Commons'tan alınmış, 1.5–2.3 sn aralığında kesilip normalize edilmiştir:

| Kimlik | Dosya | Kaynak Dosya | Yazar / Katkıcı | Lisans | Sayfa |
|---|---|---|---|---|---|
| `araba` | `araba.mp3` | `File:Speeding-car-horn doppler effect sample.ogg` | Magickallwiz | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | [Commons](https://commons.wikimedia.org/wiki/File:Speeding-car-horn_doppler_effect_sample.ogg) |
| `saat` | `saat.mp3` | `File:Clock ticking.ogg` | natalie | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Clock_ticking.ogg) |
| `zil` | `zil.mp3` | `File:Doorbell-classic-dingdong.ogg` | Wikimedia Commons contributor | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Doorbell-classic-dingdong.ogg) |
| `su` | `su.mp3` | `File:433589 jackthemurray stream-river-water-up-close.wav` | jackthemurray | [CC0](http://creativecommons.org/publicdomain/zero/1.0/deed.en) | [Commons](https://commons.wikimedia.org/wiki/File:433589_jackthemurray_stream-river-water-up-close.wav) |
| `köpek` | `kopek.mp3` | `File:Barking of a dog 2.ogg` | Amada44 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | [Commons](https://commons.wikimedia.org/wiki/File:Barking_of_a_dog_2.ogg) |
| `kedi` | `kedi.mp3` | `File:Meow.ogg` | Dcrosby (English Wikipedia) | [CC BY-SA 3.0](http://creativecommons.org/licenses/by-sa/3.0/) | [Commons](https://commons.wikimedia.org/wiki/File:Meow.ogg) |
| `inek` | `inek.mp3` | `File:Mudchute cow 1.ogg` | Secretlondon | [CC BY-SA 3.0](http://creativecommons.org/licenses/by-sa/3.0/) | [Commons](https://commons.wikimedia.org/wiki/File:Mudchute_cow_1.ogg) |
| `koyun` | `koyun.mp3` | `File:Sheep bleating.ogg` | earthcalling | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Sheep_bleating.ogg) |
| `kuş` | `kus.mp3` | `File:Bird singing.ogg` | jc | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Bird_singing.ogg) |
| `ördek` | `ordek.mp3` | `File:Anas platyrhynchos - Mallard - XC62258.ogg` | Jonathon Jongsma | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | [Commons](https://commons.wikimedia.org/wiki/File:Anas_platyrhynchos_-_Mallard_-_XC62258.ogg) |
| `tavuk` | `tavuk.mp3` | `File:Chickens demanding food.ogg` | alys | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Chickens_demanding_food.ogg) |
| `at` | `at.mp3` | `File:Wiehern.ogg` | Hü. | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Wiehern.ogg) |
| `kurbağa` | `kurbaga.mp3` | `File:Frogs croak calling chorus at night.ogg` | JogiAsad | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | [Commons](https://commons.wikimedia.org/wiki/File:Frogs_croak_calling_chorus_at_night.ogg) |
| `aslan` | `aslan.mp3` | `File:Lion raring-sound1TamilNadu178.ogg` | த*உழவன் | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Lion_raring-sound1TamilNadu178.ogg) |
| `kapı` | `kapi.mp3` | `File:Shave and a Haircut Door Knock.ogg` | DKA | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | [Commons](https://commons.wikimedia.org/wiki/File:Shave_and_a_Haircut_Door_Knock.ogg) |
| `tren` | `tren.mp3` | `File:Sound of American Train Horn Nathan Airchime P5.ogg` | WeenyBeany | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | [Commons](https://commons.wikimedia.org/wiki/File:Sound_of_American_Train_Horn_Nathan_Airchime_P5.ogg) |
| `davul` | `davul.mp3` | `File:Snare drum unmuffled.ogg` | Clngre~commonswiki | [CC BY-SA 3.0](http://creativecommons.org/licenses/by-sa/3.0/) | [Commons](https://commons.wikimedia.org/wiki/File:Snare_drum_unmuffled.ogg) |
