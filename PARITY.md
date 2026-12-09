# Android ↔ Web eşleştirme

KURAL: Android uygulamasına eklenen her özellik aynı değişiklikte SouNote Web'e de (site/src/app) eklenir, buraya satır yazılır
ve site/tests/app.mjs'e testi konur. Dala push = web canlıya çıkar (site.yml docs/'u main'e kopyalar).

| Android | Web | Test (app.mjs) |
|---|---|---|
| Bugün, Çalış (haftalar 1–12, dersler, konu), Takvim, Not ortalaması | study.ts, grades | 1–3, 14 |
| Asistan (Evren), deneme sınavı + konu analizi + kaynakta göster, alıştırma | ai.ts, assistant.ts, practice.ts | 4–5 |
| Bilgi kartları (Leitner), bugünkü tekrar | cards.ts | 6 |
| Kütüphane: PDF içe aktar, defter + 10 şablon, kâğıt rengi, klasör, etiket, sıralama, çöp, yazılı not | library.ts | 7 |
| Kalemler (dolma/tükenmez/kurşun), fosforlu, akıllı fosforlu, silgi, şekil + düzeltme, lasso (taşı/boyut/döndür/renk/sil/asistana sor), yazı (kalın/zemin), damga, resim, çıkartma, ezber bandı, lazer, cetvel/açıölçer, kalem halkası, favori kalemler, kalem hafızası, yazma desteği | viewer.ts | 8–9, 10 |
| Katmanlar, not geçmişi, sayfa ekle/çoğalt/taşı/sil, başka PDF'ten sayfa, içindekiler, yer imi, arama, sayfaya git, sayfa kaydırıcı, çift sayfa, gece, okuma modu, tam ekran, ekran açık | viewer.ts | 8–9 |
| Dışa aktar (notlu / sadece notlu / yer imli / sayfa aralığı), PNG, yazdır, form doldurma, PDF bağlantıları | viewer.ts | 8, 10 |
| Ses kaydı + sesle eşleşen notlar, sonsuz tuval, yan yana belge | viewer.ts | 10–11 |
| .sounote paylaş + not birleştirme | sounote.ts | 12 |
| Yeni gelenler (Drive taraması) | driveauto.ts + scripts/drive-auto.mjs | 13 |
| Yazı stüdyosu, Speaking, Listening (A–B), pomodoro, genel arama, istatistik + çalışma süresi | writing.ts, listening.ts, pomodoro.ts, search.ts | 4–7 |
| Kalemle kaydırma düğmesi, Android tarayıcıda kalem | viewer.ts | 14 |
| Tanıtım (ad, kalem/parmak, tema), ana sayfa modülleri (gizle/sırala), Devam et + temizle/kaldır, hızlı erişim, sınav günü kartı, kayıtlı çalışma düzeni | home.ts | 15 |
| Haftayı / konuyu / sınavı / bugünü toplu indir (Drive → kütüphane) | home.ts downloadResources | 15 |
| Defter kapakları, klasör rengi, sınav tamamlandı, ayarlarda arama | library.ts, study.ts, main.ts | 15 |
| Yazılı notta çizim alanı, PDF'e aktar, Deftere çevir | library.ts | 15 |

| Kalem yan düğmesi (basılıyken silgi), uygulama kilidi (PIN; açılışta + 60 sn arka plan), sınav hatırlatıcıları (bildirim 1 gün önce 19:00 / 2 saat önce, site açıkken) + Takvime ekle (.ics, iki alarm), klasör bağla (alt klasör = klasör, yeni PDF kendiliğinden), otomatik yedek (klasöre günde bir, 2 dönüşümlü) | device.ts | 16 |
| Widget yerine: ana ekran kısayolları (Kütüphane, Kartlar, Asistan, Takvim, Bu hafta) | manifest.webmanifest | – |

| Kalemle yazma paneli (el yazısını yazıya çevir; Android ML Kit "tr" yerine Google el yazısı giriş servisi, çizgi verisiyle, internet gerekir) | library.ts handwritingDialog | 19 |
 Klasör bağlama ve otomatik yedek File System Access isteyen tarayıcılarda (Chrome/Edge bilgisayar); iPhone/Android tarayıcıda "Klasörden PDF al" ve "Yedeği indir" var.

Doğrulama notları (9 Aralık, CI'da gerçek Chromium ile canlı sitede): Drive, tarayıcıdan gelen istekleri (Sec-Fetch başlıkları) 403 ile reddediyor; curl'de izin var ama tarayıcıda yok.
Bu yüzden: "Hepsini indir" ilk denemede engeli görünce elle alma penceresini açar (Drive bağlantıları + indirilenleri tek seferde seçip klasöre koyma; test 17, canlıda 20 dosyayla doğrulandı).
Listening: ses yüklenemezse Drive'ın kendi oynatıcısı gömülür; indirilen dosya seçilince bizim oynatıcı (hız, ±5, A–B) çalar ve cihazda saklanır (test 18).
Asistan: Evren sunucusu siteden gelen isteklere CORS izni vermiyor (CI'da doğrulandı); sitede Evren'le çalışmaz, başka OpenAI uyumlu servis girilebilir. Android'de çalışır.
Kendi sınavını ekleme: Android 4.0'da da yok (kullanıcı: sınavları ben eklerim); web'de önemli/tamamlandı işareti var.
