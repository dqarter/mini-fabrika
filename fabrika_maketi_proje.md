# Fabrika Maketi Projesi: Tam Proje Dosyası

Bu dosya, konuşma boyunca netleşen tüm kararları tek yerde toplar. 3D simülasyon için girdi olarak kullanılabilir. Fiyatlar tahminidir ve satın almadan önce güncel sayfalardan kontrol edilmelidir.

---

## 1. Proje özeti

**Amaç:** Bitirme projesi olarak, bir üretim tesisinin küçük ölçekli maketini yapmak. Tesis; ürün girişi, konveyör bant, işlem istasyonu (pres), yapay zeka ile kalite denetimi, robot kollarla lojistik ve depolama, sunucu üzerinden web arayüzlü yönetim, enerji takibi ve yangın/güvenlik izleme içerir.

**Dersler ile eşleşme:**

| Ders | Projedeki karşılığı |
|---|---|
| Yapay zeka uygulamaları | YOLOv8 ile bant üzerindeki ürünlerin denetimi (OK / hatalı) |
| Web tasarım | Tesis kontrol paneli ve izleme arayüzü |
| Sunucu | Flask veya Node.js web sunucusu, Mosquitto MQTT broker |
| Veri tabanı | Ürün kayıtları, sensör geçmişi, enerji ölçümleri, olay logları |

**Ölçüler:** Maket zemini **70 cm (genişlik) x 40 cm (derinlik)**. Konveyör bant **40 cm** uzunluğunda, **6 cm** genişliğinde.

---

## 2. Kapsam ve aşamalar

Çekirdeği önce bitirin, diğer modülleri sonra ekleyin.

1. **Aşama 1 (çekirdek):** Konveyör + IR sensör + YOLOv8 denetimi + web paneli.
2. **Aşama 2:** Ayırma kapıları (OK / hatalı kutusu) + Kol B (tampondan rafa yerleştirme).
3. **Aşama 3:** Kol A (bant sonundan tampona), ürün besleme magazini, servo pres.
4. **Aşama 4:** Enerji ölçümü, yangın / güvenlik sensörleri, server kutusu sensörleri.

Karar notları:
- Forklift yapılmayacak (fazla karmaşık). İki robot kol yeterli.
- Lazer kullanılmayacak (maliyet ve güvenlik). İşlem istasyonu olarak servo pres kullanılacak.
- Gerçek alev kullanılmayacak. Yangın sensörü ısı kaynağı ya da video gösterimi ile test edilecek.
- 220 V şebeke gerilimi ile doğrudan çalışılmayacak. Her şey düşük gerilimde (5 V, 12 V).

---

## 2A. Teslim kapsamı (2026-12-04 kararı, teslim: 31 Aralık 2026)

Zaman ve maliyet kısıtı nedeniyle fiziksel maket küçültüldü. Fiziksel maket için bu bölüm Bölüm 2, 4, 7, 8 ve 9'dan önceliklidir. Diğer bölümler tam tesis tasarımı olarak simülasyonda geçerli kalır.

### 2A.1 Bölgeler ve modüller

| Bölge | Modül | İçerik | Öncelik |
|---|---|---|---|
| Üretim alanı | M1 Üretim hattı | Konveyör, motor, IR sensör (ürün banda elle konur) | zorunlu |
| Üretim alanı | M2 Robot kol | **Tek kol** (3 x MG996R + SG90 tutucu), 3D baskı (Ender 3 V3 serisi), alma cebi, sağlam haznesi | zorunlu |
| Görüntü izleme | M3 Akıllı denetim | USB webcam, YOLOv8, itici servo, panelde canlı görüntü | zorunlu |
| Server ve kontrol odası | M4 Oda | Deprem (ADXL345), enerji (INA219), OLED, DHT22 + sıcaklıkla çalışan fan, kapı reed, buzzer, LED | zorunlu |
| Yazılım | M5 Sunucu ve panel | Mevcut PC, Mosquitto, Flask, SQLite, girişli web paneli | zorunlu |
| Yazılım | M6 Dijital ikiz | **Yeniden kapsamda (2026-12-10, hoca onayı; raporda yer alacak).** 3D sahne gerçek maketin MQTT konularını dinleyip durumunu canlı yansıtır; maket bağlı değilken kendi simülasyonunu çalıştırır (çevrimdışı mod). Yapay zekâ yardımıyla geliştirildiği raporda belirtilir | - |

Zaman daralırsa sırayla düşenler: kapı reed, fan. Deprem, enerji paneli ve canlı görüntü kalır.

Revizyon (2026-12-04, sepet 4.492,50 → 3.894 TL): alev sensörü, MQ-2 ve röle çıkarıldı; kart sayısı 3'ten 2'ye indi. Yangın senaryosu fiziksel sensör olmadan panelden tetiklenir (`fabrika/yangin/alarm` konusu aynen kalır).

Fiziksel makette yok (yalnızca simülasyonda): ikinci kol, tampon plakası ve kol koordinasyonu, pres, besleme magazini, OK kapısı, raflar.

### 2A.2 Ürün akışı (fiziksel maket)

1. Ürün banda elle konur.
2. Kamera noktasındaki IR sensör ürünü görür, bant durur, YOLOv8 karar verir.
3. OK ise: bandın ortasındaki itici servo ürünü yana, V ağızlı alma cebine iter. Cepteki IR sensör ürünü görür, kol alıp sağlam haznesine bırakır.
4. OK gelmezse (hatalı, zaman aşımı, bağlantı kopması): servo hareket etmez, ürün bant sonundan bozuk kutusuna düşer. Bant sonunda servo yoktur. Kutu elle boşaltılır.
5. Deprem alarmında (ADXL345) veya panelden tetiklenen yangın alarmında bant ve kol durur, buzzer öter, olay kaydedilir.

Yedek plan: itici mekanik sorun çıkarırsa kaldırılır, kol sağlam ürünü duran banttan alır.

### 2A.3 Kartlar ve pin planı (indikatif, Bölüm 9 yerine)

İki ESP32 kullanılır: #1 hat ve kol, #2 oda. PCA9685 yoktur; 5 servo ESP32'nin LEDC PWM kanallarıyla doğrudan sürülür.

| Kart | Bileşen | Pin | MQTT |
|---|---|---|---|
| ESP32 #1 hat + kol | L298N ENA / IN1 / IN2 | 25 / 26 / 27 | konveyor/durum, konveyor/komut, konveyor/karar |
| ESP32 #1 hat + kol | IR kamera noktası, IR alma cebi (yalnız giriş pinleri) | 34, 35 | tampon/durum (cep boş / dolu) |
| ESP32 #1 hat + kol | İtici servo | 16 | |
| ESP32 #1 hat + kol | Kol: taban, omuz, dirsek, tutucu servoları | 17, 18, 19, 23 | depo/komut, depo/durum |
| ESP32 #2 oda | I2C: ADXL345 (0x53; MPU6050 stokta olmadığı için 2026-12-08 değişti), INA219 (0x40), OLED (0x3C) | 21, 22 | server/sensor, enerji/olcum, enerji/komut |
| ESP32 #2 oda | DHT22, kapı reed (dahili pull-up) | 4, 13 | server/sensor |
| ESP32 #2 oda | Fan (MOSFET), buzzer, LED | 23, 19, 18 | yangin/alarm (dinler) |

Konu adlarının başında `fabrika/` vardır; adlar Bölüm 10 ile aynıdır, yeni konu eklenmedi. Veri tabanı şeması (Bölüm 11) aynıdır. Kart #1 iki konu grubunu (konveyor, depo/tampon) tek MQTT bağlantısıyla yayınlar.

Pin kuralları:
- Servo ve çıkışlar açılış (strapping) pinlerine bağlanmaz: 0, 2, 5, 12, 15. 6-11 flash belleğe ayrılmıştır, hiç kullanılmaz. 14 açılışta PWM verdiği için servoya bağlanmaz.
- 34, 35, 36, 39 yalnız giriştir ve dahili pull-up yoktur; IR modüllerinin kendi direnci yeterlidir.
- Açılışta kolun zıplamaması için firmware her servoya önce dinlenme açısını yazar, sonra hareket başlar.
- **Kol mekanik sınırları (2026-12-19 kalibrasyonu):** Yazılımda **dirsek (GPIO 19) kesinlikle `55° – 105°`** (`108°`'de gövdeye çarpıp zorlanır), **omuz–dirsek bağlı kısıtı `dirsek − omuz ≤ 34°`** (`dirsek = 105°` iken `omuz` min `71°`), **tutucu (GPIO 23, SG92R) `10° – 90°`** ile kısıtlanır.

Elektrik notları: IR20 (5 V) sensör çıkışları gerilim bölücüyle 3,3 V'a indirilir (sinyal ile pin arası 22K, pin ile GND arası iki 22K seri). Motor sürücü L298N'dir (TB6612FNG stokta yoktu). Fan 12 V'tur ve DHT22 sıcaklık eşiğiyle açılır. 12 V en az 5 A fişli adaptör (açık 220 V klemensli trafo kullanılmaz) motoru, fanı ve regülatörleri besler. Servolar 5 V'u XL4016'dan alır, ESP32'den beslenmez; ESP32 yalnızca sinyal verir. Tüm GND'ler ortaktır. INA219 bant motorunun 12 V hattına seri bağlanır.

Parça listesi ve fiyatlar: `parca_listesi.md`.

Kompakt yerleşimin koordinatları 2A.4'tedir (simülasyonda doğrulandı, 2026-12-05).

### 2A.4 Kompakt yerleşim koordinatları (simülasyon ve fiziksel maket)

Koordinat sistemi Bölüm 6 ile aynıdır (cm, merkez 0, üst kenar z eksi). Değerler `src/config.js` ile birebir aynıdır. Bölüm 6 tam tesis tasarımıdır; kompakt kapsamda geçerli değildir.

| Nesne | x | z | y | Not |
|---|---|---|---|---|
| Konveyör (raylar dahil) | -25, 15 | -17, -11 | 0, 3 | bant z[-16, -12], ürün çizgisi z = -14, bant üstü y = 3, hız 6 cm/s |
| Bant motoru (redüktörlü) | 12.6, 15 | -11, -4.6 | 0.5, 3 | makara ekseni x = 13.8, bandın +z yanında |
| İstasyon (kamera + IR + itici) | -5 | -14 | | ürün burada durur |
| IR20 (yansımalı, yatay bakar) | -7.5 | -20, -17 | 4.5 | 2026-12-15: bandın kuzeyinde ayakta, güneye bakar (ışın bandın üstünden geçer); ayak x[-8.5, -6.5]. Tepeden bakan eski konum kameranın küpü görmesini kesiyordu |
| İtici (SG92R sarkaç) | -6.3, 0.2 | -19.9, -10.6 | 0, 19.2 | 2026-12-15: krank-kayar kuzeydeki 4 cm'ye sığmadığı için sarkaç. Direk x[-1.6, 0.2], z[-19.9, -18.7]; servo mili x ekseninde, pivot (y 18.2, z -13.85); kol 15 cm, ±11.3 derece (servo ~23 derece döner); kürek x[-6.3, -3.5], 0.6 kalın, 2 yüksek, ön yüz z -16.5 → -10.6, alt kenar y 3.5 |
| Alma cebi | -8, -2 | -11.25, -6.4 | 0, 3.6 | platform y 2.88 (MDF'in 0,2 mm altı, MDF kenarına dayanır); V ağzı z[-11.25, -10] (56 → 34 mm); kenarlar ve dayanak alçak (y 3.6: tutucu parmakları üstten iner); dayanak iç yüzü z -7.3; ürün merkezi (-5, -8.8) |
| Cep IR20 | -2.5, 0.7 | -8.8 | 3.3 | cebin +x yanında, platforma gömülü yatar, -x'e bakar; LED ucu x -2.5 (küpten 1 cm), ışın platformun 4 mm üstünde; iki kenarda ışın penceresi |
| Webcam | -12.5, -9.5 | -20, -17.3 | 0, 17.5 | kafa (-10, 16.5, -18.8), istasyona bakar; direğin tepesi y 15-15.5, z -18.6'ya kadar (daha ileri uzarsa görüşü keser) |
| Bozuk kutusu | 15.5, 21.3 | -17.5, -10.5 | 0, 3.5 | bant sonunda; -x tarafı rampa (y 2.7'den 3 cm boyunca iner, 2026-12-15) |
| Robot kol tabanı (EEZYbotARM MK2) | -5 | 15 | 0 | taban r 4.5; omuz y = 10; cebe 23.8 cm, hazneye ~23 cm |
| Sağlam haznesi | -26.5, -15.5 | -6.5, 3 | 0, 5 | kol 4 noktaya sırayla bırakır (orta ± 2.2, ± 2) |
| Kontrol odası | 23, 34.5 | -4.6, 17 | 0, 6.5 | 2026-12-24: ATX kaynak kuzey ucu kapladığı için 38 cm'den 21,6 cm'ye kısaldı (henüz basılmadı); iki ESP32, L298N, INA219, ADXL345, DHT22; kapakta fan, OLED, buzzer, LED; batı duvarında kapı z[8, 12] |
| ATX güç kaynağı (dik) | 24.45, 33.1 | -20.2, -5.9 | 0, 15.1 | 2026-12-24: 5 V ve 12 V; fişi kuzeye, kabloları odaya, fanı +x'e bakar; yüksekliği (8,6 cm) tahmin, ölçülecek |

Fiziksel istasyon parçaları `cad/station.py` içinde çizilir; çakışmalar `cad/station_check.py` ile denetlenir. İtici, istasyon IR ve cep satırları 2026-12-15'te fiziksel tasarıma göre değişti. Dijital ikiz 2026-12-24'te bu tabloya geçirildi (`dijital-ikiz/src/config.js`).

**Görünüş yönü (2026-12-24):** Basılan parçalar bu tablonun kuşbakışı çiziminin aynasıdır (`cad/params.py` x, z, yukarı ekseni sol ellidir). Tablodaki sayılar geçerlidir; gerçek makette ve ikizde z ters yönde görünür: bant izleyiciye yakın kenarda soldan sağa akar, kol arkada, kontrol odası ve kaynak sağdadır. Parça yeniden basılmaz. İkizde çeviri tek yerdedir (`toSceneZ`).

Bölge zeminleri: üretim hattı x[-30, 22] z[-20, -6.5] (görüntü izleme bölümü x[-9, 1]), robot kol x[-30, 8] z[-6.5, 19], kontrol odası x[22.5, 35].

Kol sınırları (STL'den tahmin, baskıdan sonra ölçülecek): taban 67.5-157.5 derece (2:1 dişliyle ~90 derece), ana kol 30-150 derece, ön kol mutlak -75 ile 30 derece. Cep alma noktası (tcp y 4.6) bu sınırların içinde, ön kol -67.7 derece; cebe en az 23.8 cm uzaklık bu yüzden gerekir.

Akış kuralları (ESP32 #1 yazılımı):
- Ürün ışına girince bant, ürün ortalanacak kadar ilerleyip durur (IR20 süre kalibrasyonu).
- OK kararı: cep boşsa itilir. Cep doluysa bant istasyonda bekler, kol cebi boşaltınca itilir.
- HATALI kararı ya da 5 sn içinde karar gelmemesi: bant devam eder, ürün bozuk kutusuna düşer.
- Cep IR'ı "dolu" bildirince PC kola `depo/komut {kol: 'A', hedef: 'hazne'}` gönderir. Tutulamazsa 2 kez yeniden dener, sonra arıza bildirir.

---

## 3. Sistem mimarisi

```
 [Tarayıcı]
     |  HTTP (giriş korumalı)
 [Kontrol + Server: mini PC / Raspberry Pi 5 / PC]
   Flask (web) + SQLite + Mosquitto (MQTT) + YOLOv8
     |        ^                         ^
     | USB    | MQTT (Wi-Fi)            | MQTT (Wi-Fi)
 [Webcam]     |                         |
   ┌──────────┼──────────┬──────────┬───┘
 [ESP32 #1]  [ESP32 #2]  [ESP32 #3]  [ESP32 #4]
 Besleme +   Kol A +     Server +     Yangın +
 bant + pres Kol B       Enerji       Güvenlik
 + kapılar   (PCA9685)   odası        + buzzer
```

- Sunucu ve bilgisayar ayrı değil: tek bir "Kontrol + Server" kutusu. Mini PC veya Raspberry Pi 5 önerilir. YOLOv8 yavaş çalışırsa PC modelin dışında durabilir.
- ESP32 kartları klasik ESP32 DevKit (ESP-WROOM-32) olmalı.
- Kamera: USB webcam (PC'ye bağlı). ESP32-CAM alternatiftir ama görüntü kalitesi ve gecikme daha kötüdür.

---

## 4. Ürün akışı

1. **Ürün girişi:** Sol üstteki magazinden itici servo ürünü bant başına bırakır.
2. **Bant:** Ürün 40 cm'lik bant üzerinde ilerler. Pres istasyonunda servo pres basar.
3. **IR sensör:** Ürünün kamera noktasına geldiğini algılar, bant durur.
4. **Kamera + YOLOv8:** Ürün fotoğrafı çekilir, PC'de analiz edilir. Sonuç OK veya HATALI.
5. **Ayırma kapıları:**
   - OK ise: bant ilerler, ürün bant sonuna gelir, OK kapısı ürünü Kol A'nın alma noktasına yönlendirir.
   - HATALI ise: hatalı kapısı ürünü hatalı kutusuna iter. Elle alınır.
6. **Kol A (ara lojistik):** Bant sonundaki OK ürünü alır, tampon plakasına bırakır.
7. **Tampon plakası (devir noktası):** Üzerinde IR sensör vardır. Aynı anda tek ürün.
8. **Kol B (yerleşim):** Tampon plakasından ürünü alır, boş raf hücresine yerleştirir.
9. **Veri tabanı:** Her adım (zaman, ürün kimliği, sonuç, raf) kaydedilir.

**Handshake (kollar arası koordinasyon):**
- Tampon "boş" iken Kol A çalışabilir.
- Kol A bırakınca tampon "dolu" olur, Kol B devreye girer.
- Kol B aldıktan sonra tampon "boş" olur.
- Kollar aynı anda tampon bölgesine girmez.

---

## 5. Yerleşim (wireframe, üstten görünüm)

```
 ┌───────────┬──────────────────────────────────────┬──────────────────┐
 │ ÜRÜN      │  KONVEYÖR BANT (40 x 6 cm)           │ ENERJİ + YANGIN  │
 │ GİRİŞİ    │  Besleme ▶ Pres ▶ IR ▶ Kamera ▶ Kapı │ Röle, INA219     │
 │ (magazin  │  ─────────────────────────────────►  │ OLED, alev,      │
 │ + itici)  │                                      │ MQ-2, buzzer     │
 ├───────────┴──────────────┬──────────────┬────────┴──────────────────┤
 │                          │ TAMPON       │                          │
 │  DEPOLAMA                │ plakası      │  KONTROL + SERVER        │
 │  Raf A  Raf B  Raf C     │ ◉ Kol A      │  (mini PC / Pi, sunucu)  │
 │       ◉ Kol B            │ (bant→tampon)│  DHT22, fan, kapı reed   │
 │  (Kol B: tampon→raf)     │              │  Webcam (USB)            │
 └──────────────────────────┴──────────────┴──────────────────────────┘
```

Şematiktir, ölçekli değildir. Ölçekli koordinatlar bir sonraki bölümdedir.

---

## 6. Simülasyon için koordinat tablosu

**Koordinat sistemi:** 1 birim = 1 cm. Merkez (0, 0, 0). X: -35 ile 35 (sol-sağ). Z: -20 ile 20 (üst kenar eksi, alt kenar artı). Y: yükseklik (yukarı artı).

Taban: x[-35, 35], z[-20, 20], kalınlık 1 cm (y: -1 ile 0).

| Nesne | x aralığı | z aralığı | y aralığı | Not |
|---|---|---|---|---|
| Besleme bölgesi zemini | -35, -25 | -20, -10 | 0, 0.3 | mavi zemin |
| Besleme magazini | -34, -26 | -19, -11 | 0, 9 | gri kutu; kaide y 0-3 (bant yüzeyi ile aynı yükseklik), üstü açık kolon, +x duvarında y 3-5.6 çıkış yuvası, arkada tutucu plaka |
| İtici servo | -34.6, -32.3 | -14.8, -13.6 | 9.3, 11.5 | magazin tepesinde, krank-kayar mekanizma (krank 3 cm, biyel 6 cm); kürek y 3-5.4, z -18.3..-13.9, x yönünde 5.5 cm kurs. Eski değer x -26..-23, z -15..-13, y 4-5: mekanik olarak ürünü iteremiyordu |
| Bant bölgesi zemini | -25, 15 | -20, -14 | 0, 0.3 | mavi zemin |
| Bant yüzeyi | -25, 15 | -19, -15 | 2, 3 | koyu gri, 40 x 4 cm yüzey |
| Bant yan kenarları | -25, 15 | -20, -19 ve -15, -14 | 0, 2 | gri |
| Makaralar | x=-23.8 ve x=13.8 | z=-17 | merkez y=1.8 | yarıçap 1.2, yatay eksen (z yönünde); bant zarfı x -25..15 aynı kalır. Eski değer: dikey silindir y 0-4.2 (gerçekçi olmadığı için değişti) |
| Pres gövdesi | -15, -9 | -20, -14 | 9, 12 | gri, iki bacak (x -15..-14 ve -10..-9, y 0-9) üstünde köprü. Eski değer y 6-9: kafa ürünle çakışıyordu |
| Pres kafası | -14, -10 | -19, -15 | dinlenme 6.5-8.5, basma alt yüzü 5.4 | koyu, aşağı yukarı hareket (alt yüz 6.5 ile 5.4 arası). Eski değer y 3-6: ürünle çakışıyordu |
| IR sensör direği | -2, -1 | -20, -14 | 3, 7 | üstte kırmızı led (r=0.6) |
| Webcam | 4, 6 | -24, -22 | 7, 9 | direk: x 4.5-5.5, z -22.5 ile -18, y 2.5-7 |
| OK kapısı | menteşe (15.75, -19.4), kanat boyu 4.4 | kapalı: +z yönünde (z -19.4..-15), açık: +x yönünde (90 derece döner) | 3, 6 | yeşil döner kanat; servo menteşenin üstünde (x 14.4-17.1, z -20.1..-18.7, y 6-8.4). Bant sonu durdurucu. OK ürün geçerken açılır ve Kol A ürünü alana kadar açık kalır (kanat çıkış bandı şeridini süpürdüğü için ürün varken kapanamaz), ürün alınınca 1.5 sn sonra kapanır. Eski değer x 15-16.5, z -19..-17 (kayan kapı, kremayer-pinyon sürücüsü Kol A'nın yoluna giriyordu) |
| Hatalı kapısı (itici) | 8, 11.2 | dinlenme -19.9..-19.4, itilmiş +4.9 cm | 3, 5.4 | kırmızı, bandın +z yanındaki kılavuz boşluğunda z yönünde kayan itici kürek (servo + kremayer-pinyon). Eski değer x 15-16.5, z -15.5..-13.5: bu konumdan hatalı kutusuna itmek mümkün değildi |
| OK çıkış bandı | 15, 20.7 | -19, -15 | 0, 3 | ana bandın devamı (aynı motor, aynı hız 6 cm/s), yüzey y=3. Ürün bant seviyesinde yatay taşınır ve tampon çubuğuna yavaşça dayanır. Rampalı tasarım ürünü devirdi: dik rampa (42 derece) ürünü yan yatırdı, yatık rampa (27 derece) ürünü rampa sonunda yarım havada takılı bıraktı |
| Hatalı rampası | 7.8, 11.4 | -15, -11 | 0.3, 2.85 | çelik, bant kenarından hatalı kutusu zeminine kadar eğimli |
| OK kutusu | 15, 22 | -20, -14 | 0, 6 | yeşil gövde ve arka duvar (x 21.6-22), çıkış bandının -z kenarında 1.2 cm kılavuz, +z kenarında Kol A'nın yatay yaklaşımı için yalnızca 0.5 cm alçak kılavuz; x 20.7-20.95'te tampon çubuğu (y 3-5.2): ürün x=19.2'de durur, Kol A buradan alır. Eski değer x 17-22, z -20..-16: ürün (z merkezi -17) kutuya sığmıyordu |
| Tampon bölgesi (kol kilidi) | 10, 22 | -4, 6 | 0, 13 | iki kol bu hacme aynı anda giremez; ESP32 #2 kolların bölgeye girişini kilitle sıralar (kol bölgeden dikey yükselip çıkana kadar diğeri bekler) |
| Hatalı kutusu | 7, 12 | -14, -6 | 0, 3 | kırmızı, -z tarafı açık (rampa içeri girer); elle boşaltılır. Eski değer x 17-22, z -14..-10: bant kenarından ulaşılamıyordu |
| Enerji + yangın zemini | 22, 35 | -20, -4 | 0, 0.3 | kırmızı zemin |
| Enerji + yangın gövdesi | 22, 35 | -20, -4 | 0, 5 | koyu kırmızı |
| OLED kutusu | 24, 33 | -17, -14 | 5.4, 7.5 | siyah |
| Röle | 24, 27 | -12, -9 | 5.4, 7.5 | yeşil |
| INA219 | 29, 33 | -12, -9 | 5.4, 7.5 | koyu gri |
| Alarm LED | 33.5, 34.5 | -7, -6 | 5.4, 6.6 | sarı, yanıp söner |
| Buzzer | x=28, z=-6.5 | | 5.4, 6.4 | yarıçap 1.3 |
| Tampon bölgesi zemini | 12, 22 | -2, 4 | 0, 0.3 | sarı zemin |
| Tampon plakası | 12, 20 | -2, 4 | 0, 1.2 | gri, IR sensörlü |
| Kol A tabanı | x=18.5, z=-8 | | 0, 3 | silindir r=2.2 |
| Kol A | | | | 3 servolu (taban dönüşü, omuz, dirsek) + yatay tutucu (paralel bağ). Üst kol ve ön kol 10.5 cm, tutucu 4 cm. Omuz ekseni y=5.9. Servo sınırları: omuz -10..170, dirsek -165..10 derece. Eski değer: eklem noktaları (17,6,-13)→(16,5,-6)→(16,2.5,-2), bağlantı boyu ~6-7 cm (raflara erişemiyordu) |
| Depolama zemini | -35, 10 | 0, 20 | 0, 0.3 | yeşil zemin |
| Raf A | merkez (-25, 9), 8x8 | tabana dönük | 0, 11.5 + dikmeler | 3 kat (tabla üstleri y 1.5, 6.5, 11.5; 5 cm aralık), ön yüzü Kol B tabanına bakar. Eski değer x -30..-22, z 8..14, kat aralığı 3.5 cm (tutucu sığmıyordu) |
| Raf B | merkez (-14, 15), 7x6 | tabana dönük | 0, 11.5 + dikmeler | eski değer x -19..-11, z 8..14 (Raf A'nın önünü kapatıyordu) |
| Raf C | merkez (-2, 16), 8x6 | tabana dönük | 0, 11.5 + dikmeler | eski değer x -8..0, z 12..18 |
| Kol B tabanı | x=-5, z=3 | | 0, 3 | silindir r=2.2. Tampona ve Raf A'ya ~21 cm. Eski değer (3,4): Raf A'ya 30 cm, ulaşılamıyordu |
| Server zemini | 22, 35 | 0, 20 | 0, 0.3 | mor zemin |
| Kontrol + Server kutusu | 22, 35 | 0, 20 | 0, 6 | mor |
| Server fanı | x=28.5, z=6 | | 6.5 | silindir r=2.8, döner |
| Mini PC / Pi (kutu içinde) | 24, 30 | 12, 18 | 1, 4 | koyu |
| Server kapı reed | 22.2, 22.6 | 12, 16 | 1.5, 4 | koyu |

**Ürün (örnek küp):** 3 x 2.4 x 3 cm, turuncu renk. Bant üstünde merkez y=4.2 (alt yüz bant yüzeyi y=3'e oturur), z=-17 çizgisinde ilerler. Rafta merkez y = raf tablası üst yüzü + 1.2 (tablalar: 1.5, 5, 8.5). Eski değerler 3.6 ve "kat + 2" idi: ürün bantın içine batıyor, rafta havada duruyordu.

**Simülasyonda hareket etmesi gereken öğeler:**
- Ürün: besleme → bant → kamera → kapı → Kol A → tampon → Kol B → raf
- Bant yüzeyi: hareket yönü +x
- Pres kafası: dikeyde aşağı yukarı (alt yüz y 6.5 ile 5.4 arası)
- Kapılar: z ekseninde kayarak açılıp kapanma (OK kapısı 4.6 cm, hatalı küreği 4.9 cm kurs; bant kılavuzlarında x 7.8..11.4 aralığı hatalı küreği için boş bırakılır)
- Kol A ve Kol B: 3 eklem açısı (taban dönüşü, omuz, dirsek) + tutucu
- Fan: sürekli dönme
- Alarm LED: yangın durumunda yanıp sönme
- Buzzer: yangın durumunda ses

---

## 7. Donanım listesi

### 7.1 Kontrol ve haberleşme
| Parça | Adet | Not |
|---|---|---|
| ESP32 DevKit (ESP-WROOM-32D) | 4 | Klasik ESP32, USB-C veya micro-USB |
| Mini PC / Raspberry Pi 5 (4 GB+) | 1 | Sunucu. Mevcut PC varsa maliyet 0 |
| USB webcam | 1 | Denetim kamerası |

### 7.2 Güç
| Parça | Adet | Not |
|---|---|---|
| 5 V 5 A güç kaynağı | 1 | ESP32, servolar, sensörler |
| 12 V adaptör (2-3 A) | 1 | Konveyör motoru, pres |
| LM2596 buck modül | 3 | 12 V → 5 V |
| Mini sigorta tutucu + sigorta | 2-3 | Kısa devre koruması |
| Vidalı terminal bloklar | birkaç | Kablo düzeni |

### 7.3 Konveyör ve üretim
| Parça | Adet | Not |
|---|---|---|
| 12 V DC redüktörlü motor | 1 | Düşük devirli |
| TB6612FNG motor sürücü | 1 | Bant motoru |
| IR sensör modülü | 2 | Bant ve tampon plakası için |
| SG90 / MG90S servo | 3-4 | Pres, 2 kapı, itici |
| Bant malzemesi (kauçuk/kumaş), makara, iskelet | | Ahşap veya alüminyum profil |

### 7.4 Robot kollar (2 adet, 3 DOF + tutucu)
| Parça | Adet | Not |
|---|---|---|
| PCA9685 servo sürücü (I2C) | 1 | 16 kanal, iki kolu da sürer |
| MG90S / MG996R servo | 6-8 | Her kol için 3 eklem + tutucu |
| SG90 mini servo | 2 | Tutucu |
| Kol iskeleti (ahşap, akrilik, hazır kit) | 2 | 3D yazıcı yok, lazer kesim veya hazır kit |

### 7.5 Server odası, enerji, yangın, güvenlik
| Parça | Adet | Not |
|---|---|---|
| DHT22 | 1 | Sıcaklık / nem |
| 5 V veya 12 V fan | 1 | MOSFET ile sürülür |
| Manyetik reed sensör | 1 | Kapı |
| INA219 (I2C) | 1 | Akım / gerilim ölçümü |
| 2 kanal röle modülü | 1 | Yük açma/kapama |
| Alev sensörü | 1 | IR flame sensor |
| MQ-2 duman / gaz sensörü | 1 | |
| SW-420 titreşim sensörü | 1 | Deprem / çarpma |
| Buzzer + kırmızı LED | 1+1 | Alarm |
| 0.96" I2C OLED (SSD1306) | 1 | Durum ekranı |

### 7.6 Genel
- Jumper kablolar (erkek-erkek, erkek-dişi, dişi-dişi), breadboard 2-3 adet, 22 AWG ve 18 AWG kablo, ısıl büzüşen, lehim seti, multimetre
- Ahşap / akrilik levha (maket zemini 70 x 40 cm), yapıştırıcı, vida
- Test ürünleri: 3 x 2.4 x 3 cm küp, birkaç renk ve birkaç "hatalı" örnek (YOLOv8 eğitimi için)

---

## 8. Tahmini maliyet

Bulunan fiyatlar (KDV dahil, satıcı sayfalarına göre, değişebilir):

| Parça | Birim fiyat (TL) | Kaynak notu |
|---|---|---|
| ESP32 WROOM-32D DevKit V4 | 292,75 (indirimli 200,30) | Robotistan |
| ESP32-CAM (RHYX M21-45) | 619,78 (indirimli 473,95) | Robotistan |
| ESP32-CAM OV2640 | 560,08 | DirencNet |
| 0.96" I2C OLED SSD1306 | 169,06 | Robotistan |
| LM2596 buck modül | 71,45 | DirencNet |
| TB6612FNG motor sürücü | 105,48 | Robotistan |

Tahmini toplam (doğrulanmamış aralıklar):

| Grup | Tahmini aralık (TL) |
|---|---|
| 4 ESP32 + buck + sürücü + OLED | ~2.000 |
| Sensörler (DHT22, MQ-2, alev, reed, SW-420, IR, INA219) | 800-1.500 |
| Güç kaynakları (5 V + 12 V) | 350-600 |
| Servolar + PCA9685 + kol iskeleti (2 kol) | 800-1.500 |
| Webcam | 200-400 |
| Motor, bant, mekanik malzeme, maket zemini | 600-1.200 |
| Kablo, breadboard, klemens, sigorta | 400-700 |
| **Toplam (tahmini)** | **~5.000-8.000** (mini PC/Pi hariç) |

Maliyeti düşürmek için: ESP32 sayısını azaltmak, okul laboratuvarı ve simülasyon (Wokwi) kullanmak, mevcut PC'yi sunucu yapmak.

---

## 9. ESP32 pin planı (indikatif)

Ortak kural: GPIO34-39 yalnızca giriş, dahili pull-up yok. GPIO0, 2, 12, 15 ve 6-11 kullanılmayacak.
I2C hattı: GPIO21 (SDA), GPIO22 (SCL). Adresler: OLED 0x3C, PCA9685 0x40, INA219 0x41 (A0 jumper ile).

**ESP32 #1: Besleme + bant + pres + kapılar**
| Bileşen | Pin |
|---|---|
| TB6612 PWMA | GPIO25 |
| TB6612 AIN1 / AIN2 | GPIO26 / GPIO27 |
| TB6612 STBY | GPIO14 |
| IR sensör (bant, kamera noktası) | GPIO32 |
| Besleme itici servo | GPIO12 yerine GPIO33 |
| Pres servosu | GPIO13 |
| OK kapısı servosu | GPIO16 |
| Hatalı kapısı servosu | GPIO17 |

**ESP32 #2: Kol A + Kol B**
| Bileşen | Pin |
|---|---|
| PCA9685 (I2C) | GPIO21 / GPIO22 |
| Tampon plakası IR sensör | GPIO34 (harici pull-up) |
| Kol A tutucu servosu | PCA9685 kanal 3 |
| Kol B tutucu servosu | PCA9685 kanal 7 |
| Kol A eklem servoları | PCA9685 kanal 0-2 |
| Kol B eklem servoları | PCA9685 kanal 4-6 |

**ESP32 #3: Server + enerji**
| Bileşen | Pin |
|---|---|
| DHT22 | GPIO4 |
| Kapı reed sensörü | GPIO5 |
| Fan (MOSFET) | GPIO23 |
| Röle | GPIO18 |
| INA219 (I2C) | GPIO21 / GPIO22 |
| OLED (I2C) | GPIO21 / GPIO22 |

**ESP32 #4: Yangın + güvenlik**
| Bileşen | Pin |
|---|---|
| Alev sensörü | GPIO33 |
| MQ-2 (analog) | GPIO36 |
| SW-420 | GPIO39 |
| Buzzer | GPIO19 |
| Alarm LED | GPIO21 |

Not: ESP32 #1'de GPIO12 boot sırasında sorun çıkarabileceği için besleme servosu GPIO33 üzerinde gösterilmiştir. Kesin atamayı yazılım yazmadan önce kart şemasıyla doğrulayın.

---

## 10. MQTT konu yapısı

```
fabrika/besleme/komut         PC → ESP32 #1   ürün bırak
fabrika/konveyor/durum        ESP32 #1 → PC   ürün geldi / bant durdu
fabrika/konveyor/komut        PC → ESP32 #1   bant başlat / durdur / hız
fabrika/konveyor/karar        PC → ESP32 #1   OK / HATALI
fabrika/pres/komut            PC → ESP32 #1   pres bas
fabrika/depo/komut            PC → ESP32 #2   kol komutu (kol, hedef raf)
fabrika/depo/durum            ESP32 #2 → PC   meşgul / tamam
fabrika/tampon/durum          ESP32 #2 → PC   boş / dolu
fabrika/server/sensor         ESP32 #3 → PC   sıcaklık, nem, kapı
fabrika/enerji/olcum          ESP32 #3 → PC   akım, gerilim, güç
fabrika/enerji/komut          PC → ESP32 #3   röle aç/kapat
fabrika/yangin/alarm          ESP32 #4 → PC   alev, duman, titreşim
```

Mesajlar JSON olabilir. Örnek: `{"zaman": "2026-11-08T12:00:00", "deger": 27.5}`

---

## 11. Veri tabanı şeması (SQLite başlangıç için)

```sql
CREATE TABLE urun (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  giris_zamani TEXT,
  sonuc TEXT,            -- OK / HATALI
  guven REAL,            -- YOLOv8 güven skoru
  raf_no TEXT,           -- A1, A2, B1, ...
  depolama_zamani TEXT
);

CREATE TABLE sensor_olcum (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  zaman TEXT,
  kaynak TEXT,           -- server, enerji, yangin
  tip TEXT,              -- sicaklik, nem, akim, gerilim, duman...
  deger REAL
);

CREATE TABLE olay (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  zaman TEXT,
  seviye TEXT,           -- bilgi, uyari, alarm
  kaynak TEXT,
  mesaj TEXT
);

CREATE TABLE kullanici (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ad TEXT UNIQUE,
  sifre_hash TEXT,
  rol TEXT               -- yonetici, izleyici
);

CREATE TABLE raf (
  raf_no TEXT PRIMARY KEY,
  dolu INTEGER,
  urun_id INTEGER
);
```

---

## 12. Web arayüzü

**Sayfalar:**
- Giriş (kullanıcı adı ve şifre)
- Genel durum paneli: ürün sayısı, hatalı oranı, bant durumu, tampon durumu, raf doluluğu
- Kontrol: bant başlat/durdur/hız, pres bas, kol komutları (yetkili kullanıcı)
- Kamera ve YOLOv8: anlık görüntü, son tespit sonuçları
- Enerji: akım/gerilim/güç grafiği
- Server ve ortam: sıcaklık, nem, kapı durumu
- Yangın ve güvenlik: sensör durumu, alarm geçmişi
- Olay günlüğü

**Güvenlik (ders için bonus):** Fiziksel komutlar (pres, kol, bant) yetkili kullanıcıya açık olmalı. Şifreler hash'lenerek saklanmalı.

---

## 13. YOLOv8 notları

- Hazır COCO modeli sizin ürünlerinizi tanımaz. **Kendi veri setinizi** hazırlayın.
- Her sınıf için (OK ürün, hatalı ürün türleri) yaklaşık 100-300 fotoğraf. Farklı ışık ve açı.
- Etiketleme: Roboflow gibi bir araç.
- Eğitim: Google Colab ücretsiz GPU ile. `yolov8n` (nano) model hızlı ve hafif.
- Çıkarım: PC'de, webcam kareleriyle. Sonuç `fabrika/konveyor/karar` konusuna yayınlanır.
- Aydınlatma sabit olsun (LED bant). Kamera ürüne sabit mesafede ve açıda durmalı.

---

## 14. Güvenlik ve dikkat edilecekler

- Maket amaçlıdır. Gerçek yangın alarmı veya endüstriyel güvenlik sistemi yerine geçmez.
- 220 V ile doğrudan çalışmayın. Tüm devreler 5 V ve 12 V.
- Gerçek alev kullanmayın. Maket içinde ahşap ve elektronik var.
- Pil kullanılırsa: LiPo kutup yönüne dikkat, TP4056 şarj modülü, kısa devre koruması.
- ESP32'de GPIO34-39 sadece giriş ve pull-up yok. Switch'ler için harici direnç.
- Aynı I2C hattında adres çakışması olmasın (INA219 için 0x41).
- Kolların çalışma alanları kesişmemeli. Yazılımda ayrı bölgeler tanımlanmalı.

---

## 15. Simülasyon için öneriler

3D simülasyon (Three.js, Unity, Godot, Blender, vb.) kurarken:

1. **Sahne:** Bölüm 6'daki koordinat tablosunu doğrudan kullanın. 1 birim = 1 cm.
2. **Durum makinesi:** Ürünün her adımı (besleme, bant, kamera, karar, kapı, Kol A, tampon, Kol B, raf) bir durum olarak tanımlayın.
3. **Hareketli parçalar:** Bölüm 6'daki listeyi baz alın.
4. **Zamanlama:** Bant hızı, kol hareket süresi, pres süresi parametre olsun.
5. **Olaylar:** Yangın alarmı, hatalı ürün, tampon dolu gibi senaryolar tetiklenebilsin.
6. **Veri akışı:** Simülasyon MQTT mesajlarını (Bölüm 10) taklit edebilirse, aynı web arayüzü hem simülasyonla hem gerçek donanımla çalışır.
7. **Bu sohbette üretilen dosyalar:**
   - `fabrika_maket_teknik_cizim.svg` (2D üstten görünüm; eski 80x40 yerleşim, güncel değil)
   - `fabrika_3d.html` (Three.js ile statik 3D model, güncel 70x40 yerleşim)

---

## 16. Açık kararlar

- Sunucu: mini PC / Raspberry Pi 5 / mevcut PC
- Ürün girişi: manuel mi, magazin ve itici ile otomatik mi
- Kol türü: kendi yaptığınız iskelet mi, hazır kit mi
- Raf sayısı ve hücre boyutları
- Ürün şekli ve boyutu (küp, silindir vb.) ve "hatalı" ürünün tanımı (renk, çizik, eksik parça)
