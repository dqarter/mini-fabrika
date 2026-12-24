# Proje durumu

Güncelleme: 4 Aralık 2026 (Cuma). Teslim: **31 Aralık 2026** (27 gün).

Ayrıntılar: kapsam `fabrika_maketi_proje.md` Bölüm 2A, alışveriş `parca_listesi.md`. Dış değerlendirme: `proje_revizyon_ve_risk_de_erlendirmesi.md`.

---

## 1. Özet

| Konu | Durum |
|---|---|
| 3D simülasyon (dijital ikiz) | **Yeniden kapsamda (10 Aralık, hoca onayı; raporda istendi).** Gerçek maketi MQTT ile canlı yansıtacak, bağlantı yokken çevrimdışı simülasyon. 2026-12-24: sahne gerçek modele geçti (basılan parçaların STL'leri, `dijital-ikiz/public/models/maket.glb`, `tools/build_model.mjs` üretir), 66 test geçiyor. 2026-12-24: ikiz mesajlarını Mosquitto'ya yayınlıyor, `dijital-ikiz/durum.html` bunları gösteriyor (yalnız izleme; Flask, giriş, SQLite ve gerçek maketten ikize veri henüz yok). Hocanın verdiği hazır 6 eksenli kol (3 MG995 + 3 SG90) denendi ve seçilmedi (10 Aralık): seri yapı, servo miline binen tek taraflı eklemler, montajı bozuk kıskaç, bir SG90 arızalı. EEZYbotARM MK2 ile devam; hazır kolun servoları yedek |
| Fiziksel maket kapsamı | Karar verildi: tek robot kol, tek itici, 3 bölge, **2 ESP32** |
| Parça siparişi | Robolink sepeti (kullanıcı hesabında) **3.894,00 TL**. Sipariş hoca görüşmesinden sonra, en geç pazartesi |
| 12 V adaptör | Bulunacak (fişli, 12 V 5 A) |
| 3D baskı | Plan hazır (Bölüm 6). Servo yuvası deneme parçası çizildi (`cad/stl/servo_test.stl`). Yazıcı modeli ve arkadaşın müsaitliği sorulacak |
| Robot kol tasarımı | EEZYbotARM MK2 seçildi (3 MG996R + SG90, CC BY-NC). Ayrıntı `cad/KOL_EEZYBOTARM_MK2.md` |
| Gerçek donanım yazılımı | Başlanmadı (ESP32 kodu, Flask, MQTT, SQLite, panel) |
| YOLOv8 modeli | Boru hattı hazır (`vision/`, sentetik testte 30/30). Sıradaki: iki renk ahşap küple gerçek fotoğraflar, eğitim |
| Hocaya ara gösterim | Yapılmadı. En geç pazartesi sabahı, siparişten önce (Bölüm 8 metni) |

---

## 2. Teslim kapsamı

**Demo akışı:** ürün banda konur → IR sensör bandı durdurur → kamera ve YOLOv8 karar verir → sağlamsa itici servo ürünü alma cebine iter, robot kol alıp sağlam haznesine bırakır → hatalıysa ürün bant sonundan bozuk kutusuna düşer → web paneli canlı güncellenir → deprem alarmında veya panelden tetiklenen yangın alarmında hat ve kol durur, alarm çalar.

| Bölge | İçerik | Öncelik |
|---|---|---|
| Üretim alanı | Bant, motor, IR, itici, alma cebi, robot kol, hazne, bozuk kutusu | zorunlu |
| Görüntü izleme | Webcam, YOLOv8, panelde canlı görüntü | zorunlu |
| Server ve kontrol odası | Deprem (ADXL345), enerji (INA219), OLED, DHT22 + fan, kapı (reed), buzzer, LED | zorunlu |
| Yazılım | Mosquitto, Flask, SQLite, girişli web paneli | zorunlu |

Zaman daralırsa düşenler (sırayla): kapı sensörü, fan.

Çıkarılanlar (4 Aralık revizyonu): alev sensörü, MQ-2, röle, üçüncü ESP32. Yangın senaryosu panelden ve simülasyondan gösterilir.

Simülasyon da aynı kompakt düzene çevrildi (5 Aralık, spesifikasyon 2A.4). Tam tesis sürümü (ikinci kol, tampon, pres, besleme magazini, raflar) git geçmişinde durur (commit 21619e6).

| Kart | Görev |
|---|---|
| ESP32 #1 | Bant, 2 IR, itici, robot kol (5 servo) |
| ESP32 #2 | Oda sensörleri, OLED, fan, buzzer |

Biri elde mevcut, biri sepette. Pin planı: spesifikasyon 2A.3.

---

## 3. Maliyet

### 3.1 Robolink sepeti: 3.894,00 TL (26 kalem, kargo ücretsiz)

| Grup | İçerik | TL |
|---|---|---|
| Kart | 1 ESP32-WROOM-32D | 369,00 |
| Robot kol | 3 MG996R, 2 SG90 | 1.450,50 |
| Üretim hattı | MG90S, L298N, 12 V 100 RPM motor, 3 IR20 | 673,50 |
| Oda | ADXL345, INA219, DHT22, reed + mıknatıs, buzzer, LED, 12 V fan, MOSFET | 663,00 |
| Güç ve kablolama | 2 LM2596, XL4016, jumper, direnç, klemens, DC jak, makaron | 738,00 |
| **Toplam** | | **3.894,00** |

Önceki sepet 4.492,50 TL idi; ESP32, MQ-2, röle ve alev sensörü çıkarılınca 598,50 TL düştü. Elde mevcut olduğu için alınmayan: 1 ESP32, 1 OLED, 2 breadboard.

### 3.2 Sepet dışı (tahmin)

| Parça | TL |
|---|---|
| 12 V 5 A fişli adaptör | 200-400 |
| 2 USB veri kablosu | 0-100 |
| 3 adet 1000 µF kondansatör | 15-30 |
| Güç kablosu | 50-100 |
| 70 x 40 cm kontrplak | 100-250 |
| Bant malzemesi | 0-150 |
| Makara mili, rulman | 50-150 |
| M3 vida, somun; kolun ek donanımı | 150-400 |
| İki renk 3 cm ahşap küp | 30-100 |
| Sünger bant veya kauçuk ped (tutucu) | 20-50 |
| PLA filament (Bölüm 6'ya göre yaklaşık 0,6-0,8 kg, 1 kg makara) | 0-600 |
| **Toplam** | **yaklaşık 600-2.300** |

### 3.3 Proje toplamı

| | TL |
|---|---|
| Sepet | 3.894,00 |
| Sepet dışı | 600-2.300 |
| **Toplam** | **yaklaşık 4.500-6.200** (çoğu senaryoda 5.000 civarı) |

Dahil değil: havya, multimetre, webcam, bilgisayar (evde veya ödünç varsayıldı). Kulüp desteği sorulacak; onaya güvenip sipariş bekletilmeyecek.

---

## 4. Takvim

| Tarih | İş |
|---|---|
| 4 Aralık Cuma | Revizyon, sepet güncel, hoca metni hazır. Yazıcı ve kulüp soruları |
| 5-6 Aralık hafta sonu | Ahşap küp al, **YOLOv8 veri seti (fotoğraf, etiket) ve ilk eğitim**. Açık kaynak kol seçimi. Deneme parçası baskısı (arkadaş müsaitse) |
| 7 Aralık Pazartesi sabah | **Hoca görüşmesi** (simülasyon + plan). Ardından aynı gün **sipariş** ve adaptör |
| 7-12 Aralık | Kol ve bant parçalarının uyarlanması ve baskısı; parça beklerken Flask, MQTT, SQLite, panel |
| 13-20 Aralık | Bant montajı, ESP32 #1 kodu, YOLOv8'i gerçek kameraya bağlama, kol montajı ve kalibrasyonu |
| 21-25 Aralık | Oda modülü (ESP32 #2), birleştirme, uçtan uca test |
| 26-31 Aralık | Rapor, demo videosu, teslim |

Hoca kolu fiziksel makette istemezse (Plan B): kol yalnızca simülasyonda kalır, itici sağlam ürünü doğrudan hazneye iter; sepetten 3 MG996R ve 1 SG90 çıkar (yaklaşık 1.335 TL). Sipariş bu yüzden görüşmeden sonra verilir.

---

## 5. Riskler

| Risk | Önlem |
|---|---|
| Kargo gecikmesi | Sipariş pazartesi, görüşmeden hemen sonra |
| Kol tasarımı ve kalibrasyonu | Açık kaynak kanıtlanmış kol; yalnızca tutucu ve taban uyarlanır |
| Kol hassasiyeti (ucuz servo) | Geniş tutucu ağzı, V ağızlı alma cebi, kayıtlı pozisyonlar, sünger ped |
| Yedek MG996R yok | Yazılımda açı sınırı, ilk denemeler yüksüz |
| Açılışta kolun zıplaması | Servolar açılış pinlerinde değil; firmware önce dinlenme açısını yazar |
| Küçük bant motoru torku | Hafif küp, gevşek bant; yetmezse daha büyük motor |
| Tek ESP32'de 5 servo + bant | Yük testi erken yapılır; sorun olursa kol için üçüncü kart alınır (369 TL) |
| Eldeki ESP32 ve OLED modeli | ESP-WROOM-32 ve SSD1306 olduğu kontrol edilecek |
| Baskı toleransı | Önce deneme parçası |
| 220 V | Yalnızca kapalı fişli adaptör |

---

## 6. 3D baskı planı

Yazıcı: arkadaşın Ender 3 V3 serisi (tam model sorulacak). Tabla yaklaşık 22 x 22 cm; en uzun parça (kol uzvu yaklaşık 12 cm) sığar.

Süre ve gramlar **tahmin**dir; kol seçilmeden ve parçalar çizilmeden kesinleşmez, ±%50 sapabilir. Varsayım: PLA, 0,4 mm meme, 0,2 mm katman, orta hız. Test küpleri artık basılmıyor (ahşap küp). Kol gramajı 4 Aralık'ta EEZYbotARM MK2 STL'lerinden ölçülerek güncellendi (önceki tahmin 210 g idi).

### 6.1 Zorunlu (bunlarsız proje olmaz)

| Parça | Adet | Gram | Saat |
|---|---|---|---|
| Servo yuvası deneme parçası (tolerans ölçümü) | 1 | 10 | 0,7 |
| EEZYbotARM MK2, 20 parça (STL'den ölçüldü: 300-440 g, 25-35 saat; `cad/KOL_EEZYBOTARM_MK2.md` 7.4) | 1 set | 370 | 30 |
| Bant makaraları | 2 | 15 | 1,5 |
| Motor yuvası ve rulman yatakları | 4 | 25 | 2 |
| İtici (MG90S yuvası ve kürek) | 1 | 20 | 2 |
| Alma cebi (V ağızlı, IR yuvalı) | 1 | 20 | 1,5 |
| **Ara toplam** | | **yaklaşık 460 g** | **yaklaşık 38 saat** |

### 6.2 Önerilen (yoksa karton veya ahşapla çözülür)

| Parça | Gram | Saat |
|---|---|---|
| Sağlam haznesi | 40 | 3 |
| Bozuk kutusu | 40 | 3 |
| Sensör tutucuları (3 IR) | 15 | 1,5 |
| Kamera direği ve tutucu | 30 | 2,5 |
| **Ara toplam** | **yaklaşık 125 g** | **yaklaşık 10 saat** |

### 6.3 İsteğe bağlı (görünüş)

| Parça | Gram | Saat |
|---|---|---|
| Bant yatağı ve yan kılavuzlar (40 cm, 4 parçada) | 80 | 6 |
| Server odası gövdesi (OLED, fan, kapı yuvalı) | 120 | 8 |
| ESP32 tutucuları | 30 | 2 |
| **Ara toplam** | **yaklaşık 230 g** | **yaklaşık 16 saat** |

### 6.4 Toplam

| Seçenek | Filament | Baskı süresi | Yeniden baskı payıyla (+%25) |
|---|---|---|---|
| Yalnızca zorunlu | 460 g | 38 saat | yaklaşık 48 saat |
| **Zorunlu + önerilen (önerim)** | **585 g** | **48 saat** | **yaklaşık 60 saat**, 1 kg makara |
| Hepsi | 815 g | 64 saat | yaklaşık 80 saat, 1 kg makara |

### 6.5 Baskı sırası

1. **5-8 Aralık:** deneme parçası ve kolun tutucu seti (014-018, yaklaşık 10 g). MG996R ve 3 cm küple denenir.
2. **9-13 Aralık:** kol parçaları (yaklaşık 30 saat, 006 yatay kol destekli), makaralar, motor yuvası, itici, alma cebi.
3. **13-16 Aralık:** hazne, kutu, tutucular, kamera direği.
4. **Kalan zaman:** isteğe bağlılar ve yeniden baskılar.

Önerilen ayarlar: kol parçaları %25 doluluk ve 3 duvar; diğerleri %15-20 doluluk, 2 duvar (15 Aralık güncellemesi).

---

## 7. Açık konular

- [ ] Yazıcının tam modeli, filament durumu, arkadaşın müsait günleri
- [x] Açık kaynak kol seçimi: EEZYbotARM MK2 (`cad/KOL_EEZYBOTARM_MK2.md`); STL'ler ölçüldü (Bölüm 7)
- [ ] 12 V 5 A fişli adaptör
- [ ] Eldeki ESP32 ve OLED'in modeli
- [ ] Kulüp desteği
- [x] Kol, alma cebi ve haznenin yerleşimi (simülasyonda doğrulandı, spesifikasyon 2A.4)
- [ ] Spesifikasyon ve plan değişiklikleri commit edilmedi

---

## 8. Hoca görüşmesi: kısa savunma metni

Görüşmede yerleşim planı ve parça listesi gösterilir, sonra şu maddeler anlatılır. (8 Aralık: 3D simülasyon kapsam dışı; gösterilecekse yapay zekâ yardımıyla hazırlandığı açıkça söylenir.)

1. **Yerleşim önceden kontrol edildi.** Kolun erişimi, cebin ve haznenin yeri ölçülerle planlandı; robot kolun gerçek ölçüleri STL dosyalarından alındı.
2. **Fiziksel makette kapsam yönetimi yaptım.** 27 günlük süre ve öğrenci bütçesiyle tam tesisi fiziksel kurmak yerine, uçtan uca çalışan bir alt küme seçtim: üretim hattı, görüntü işlemeyle kalite denetimi, tek robot kol ve izlenen server odası. Maliyet yaklaşık 5.000 TL.
3. **Projenin özü korunuyor.** Ürün banttan gelir, YOLOv8 karar verir, sağlam ürünü robot kol alıp hazneye koyar, hatalı ürün ayrılır. Deprem sensörü, enerji ölçümü ve kontrollü oda (sıcaklık, fan, kapı) gerçek sensörlerle çalışır.
4. **Sistem MQTT ile haberleşir.** İki ESP32 ve PC aynı konular üzerinden konuşur; web paneli maketin durumunu canlı gösterir ve komut gönderir.
5. **Riskli parçalar bilinçli çıkarıldı.** Sunum ortamında alev ve gaz kullanmamak için alev ve duman sensörleri çıkarıldı; yangın senaryosu panelden tetiklenip sistemin tepkisi (hat durur, alarm çalar, kayıt düşer) gösterilir. Kol, kanıtlanmış açık kaynak bir tasarımdan uyarlanarak mekanik risk azaltıldı.
