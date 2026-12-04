# Proje Revizyon ve Risk Değerlendirme Notu

**Tarih:** 4 Aralık 2026  
**Hedef Teslim:** 31 Aralık 2026 (27 gün)  
**İlgili Dosyalar:** `PROJE_DURUMU.md`, `parca_listesi.md`, `fabrika_maketi_proje.md`

## 1. Amaç
Mevcut `PROJE_DURUMU.md` planı teknik olarak tutarlı görünse de **27 günlük takvim** ve **5.000–6.500 TL bütçe** göz önüne alındığında yüksek donanım/takvim riski taşımaktadır. Henüz parça siparişi verilmemiş, CAD çizimleri yapılmamış ve gerçek donanım/YOLOv8 yazılımına başlanmamıştır. 

Bu notun amacı; projenin akademik değerini ve çalışan uçtan uca akışını koruyarak **maliyeti ~2.000 TL düşürmek**, **3D baskı ve mekanik kalibrasyon riskini azaltmak** ve 31 Aralık teslimini garanti altına almaktır.

---

## 2. Kritik Revizyon Başlıkları

### A. Robot Kolun Fiziksel Kapsamdan Değerlendirilmesi (En Büyük Risk)
* **Sorun:** Robot kol servoları tek başına 1.450,50 TL tutmaktadır, yedek MG996R yoktur ve yeniden basım payıyla ~20 saat 3D baskı + sıfırdan CAD + kalibrasyon gerektirir.
* **Öneri (Seçenek 1 - Öncelikli):** Hoca ara gösteriminde 3D dijital ikizdeki çalışan kollar gösterilip onay alınırsa, robot kol **yalnızca simülasyonda** bırakılmalı; fiziksel makette itici servo sağlam ürünü doğrudan hazneye itmelidir.
* **Öneri (Seçenek 2 - Kol şartsa):** Sıfırdan CAD çizmek yerine Thingiverse/Printables üzerinden MG996R için kanıtlanmış açık kaynak bir kol indirilip sadece tutucu uyarlanmalıdır.

### B. 3 ESP32 Yerine Kart Sayısının Azaltılması
* **Sorun:** Eldeki 1 ESP32'ye ek olarak 2 adet daha ESP32-WROOM-32D almak (738 TL); 3 ayrı firmware, 3 ayrı Wi-Fi/MQTT bağlantısı ve gereksiz güç dağıtımı karmaşası yaratır.
* **Öneri:** Oda sensörlerindeki MPU6050, INA219 ve OLED zaten aynı I2C hattını paylaşır. Ekstra 2 ESP32 yerine **1 adet PCA9685** (I2C 16 kanal servo sürücü) veya en fazla **1 yedek ESP32** kullanılarak donanım ve yazılım mimarisi sadeleştirilmelidir.

### C. YOLOv8 Veri Seti İçin 3D Baskı Beklenmemesi
* **Sorun:** Test küplerinin 12–14 Aralık'ta basılması, YOLOv8 eğitimini kargo ve yazıcı takvimine bağımlı hâle getirmektedir.
* **Öneri:** Hatalı ürün ayrımı renk farkı üzerinden yapılacaksa, 3D baskı beklenmeden kırtasiyeden/evden temin edilecek 2 farklı renkte hazır küp ile veri seti ve model eğitimi **bu hafta sonu** tamamlanmalıdır.

### D. Oda Modülünün Sadeleştirilmesi
* **Sorun:** 11 bileşenli oda modülü (892,50 TL) kablo karmaşasını artırmaktadır. Ayrıca sunum ortamında MQ-2 (duman/ısınma süresi/akım) ve alev sensörü (çakmak) pratik riskler doğurur.
* **Öneri:** Acil durdurma ve izleme senaryosu için çekirdek set **MPU6050 (deprem) + INA219 (enerji) + DHT22 (sıcaklık) + OLED + buzzer + LED** ile sınırlandırılmalı; alev, MQ-2, reed switch, fan ve röle kapsam dışına alınmalıdır.

---

## 3. Maliyet ve Risk Karşılaştırması

| Kalem | Mevcut Plan | Revize Plan (Önerilen) | Kazanç |
|---|---|---|---|
| **Robot Kol** | 3 MG996R + 2 SG90 + ~20 saat baskı | Yalnızca 3D dijital ikizde (fizikselde itici doğrudan hazneye iter) | ~1.450 TL + ~20 saat baskı/kalibrasyon |
| **Kontrol Kartları** | 2 yeni ESP32 (toplam 3 kart) | Eldeki 1 ESP32 + 1 PCA9685 (veya max 1 yedek ESP32) | ~370–580 TL + daha basit MQTT mimarisi |
| **Oda Sensörleri** | 11 bileşen (alev, MQ-2, fan, röle, reed dahil) | MPU6050, INA219, DHT22, OLED, buzzer, LED | ~350–400 TL + yarı yarıya azalan kablolama |
| **Tahmini Toplam** | **5.000 – 6.500 TL** | **~2.700 – 4.000 TL** | **~2.300 TL bütçe + 10+ gün takvim tamponu** |

---

## 4. Claude'dan İstenen Aksiyonlar

Bu değerlendirme doğrultusunda senden şu güncellemeleri yapmanı istiyorum:

1. **İki Alternatifli Alışveriş Sepeti (`parca_listesi.md`):**
   * *Plan A (Kolsuz - Önerilen):* Yukarıdaki sadeleştirmelere göre güncellenmiş Robolink sepeti ve yeni maliyet hesabı.
   * *Plan B (Kollu - Hoca şart koşarsa):* Açık kaynak CAD varsayımıyla, yine de kart ve oda sadeleştirmeleri uygulanmış sepet.
2. **Güncellenmiş Pin ve Kart Mimarisi:** 3 ESP32 yerine 1 veya 2 ESP32 (+ gerekirse PCA9685) ile tüm sensör ve aktüatörlerin pin paylaşım şeması.
3. **Revize Takvim (`PROJE_DURUMU.md`):** YOLOv8 eğitiminin bu hafta sonuna çekildiği, hoca ara gösteriminin siparişten önceye (en geç pazartesi sabahı) konduğu güncellenmiş 27 günlük plan.
4. **Hoca Görüşmesi Sunum Özeti:** 3D dijital ikizi gösterirken fiziksel makette neden bu sadeleştirmeyi (Scope Management) önerdiğimizi anlatan 4-5 maddelik kısa savunma metni.