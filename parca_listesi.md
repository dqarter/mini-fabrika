# Parça listesi (teslim kapsamı, spesifikasyon Bölüm 2A)

Güncelleme: 2026-12-08 (Robolink sepeti güncellendi; yerleşim: ZEMIN_VE_ELEKTRONIK.md). Fiyatlar robolinkmarket.com sepetinden (TL). Sipariş durumu bilinmiyor; fiyat ve stok değişebilir.

## 7 Aralık kontrolü: siparişten önce eklenecekler

**8 Aralık durumu:** Robolink'te bulunanlar sepete eklendi (yedek MG996R, pertinaks ve header'lar, anahtar; uzatma kablosu yerine 30 cm jumper). Başka yerden alınacaklar: 624ZZ, MDF, çıta, pleksi, sigorta.

Sepet kompakt düzene (spesifikasyon 2A.4) göre denetlendi. Kartlar, sensörler, servolar ve güç zinciri tamam; 12 V 5 A adaptör yeterli (servoların tepe akımı 5 V'ta yaklaşık 4 A, 12 V tarafında 2 A civarı). Eksikler:

| Parça | Adet | Tahmini TL | Neden | Öncelik |
|---|---|---|---|---|
| Servo uzatma kablosu, 30 cm | 10 | 100-200 | ESP32'ler kontrol odasında; 5 servo + 2 IR sensör (IR20 de 3 pinli) + tutucuya ikinci uzatma + yedek | zorunlu |
| 624ZZ rulman (4 x 13 x 5 mm) | 4 | 40-80 | Bant makaraları M4 mil üstünde döner (koldaki M4 saplamadan kesilir). Aşağıdaki "makara mili ve küçük rulman" satırının yerine | zorunlu |
| 3 mm MDF levha 70 x 40 cm, hırdavatta kesim listesine göre kestirilir (aşağıda) | 1 | 80-150 | Bant yatağı, kontrol odası duvarları, kenar bordürü | zorunlu |
| 2 x 2 cm ahşap çıta | 3 m | 50-100 | Tabanın altına çerçeve (kablo boşluğu, taban eğilmesin) | zorunlu |
| Şeffaf pleksi 2-3 mm, yaklaşık 12 x 38 cm | 1 | 50-100 | Kontrol odasının kapağı (içi görünsün) | önerilen |
| Yedek MG996R | 1 | 406,50 | Taban servosu dişli sıyırırsa kol durur, teslim tehlikeye girer | önerilen |
| Delikli pertinaks + erkek/dişi pin header | 2 + 2 | 40-80 | Breadboard taşınırken kablolar çıkar; son montaj lehimli olur | önerilen |
| 12 V hat için açma kapama anahtarı + 5 A cam sigorta ve yuvası | 1 + 1 | 30-60 | Kısa devrede adaptörü ve kartları korur | önerilen |

## 8 Aralık: zemin ve elektronik için yan ihtiyaçlar

Yerleşim ve kablolama: `ZEMIN_VE_ELEKTRONIK.md`. Ara parça (metal aralayıcı olarak), dişi header, izole bant ve lehim teli Robolink sepetine eklendi; kalanlar hırdavat, nalbur veya kırtasiyeden.

| Parça | Adet | Tahmini TL | Nerede kullanılır |
|---|---|---|---|
| M3 naylon ara parça (spacer) seti, 10 mm, vida ve somunlu | 1 set | 80-150 | Modüller kontrol odası zeminine |
| Dişi pin header (40'lı) | 2 | 20-40 | ESP32'ler pertinaksa takılıp çıkarılır (pertinaks satırına ek) |
| Yapışkanlı kablo bağı tabanı + kablo bağı (100'lü) | 20 + 1 paket | 50-100 | Tabanın altında kablo toplama |
| İzole bant | 1 | 15-30 | |
| Ahşap tutkalı | 1 küçük | 40-80 | Çerçeve, oda kutusu, kenarlar |
| 3,5 x 25 mm sunta vidası | 15 | 15-30 | Çerçeve tabana |
| Kauçuk ayak (yapışkanlı) | 4 | 20-40 | Tabanın altı |
| Açık gri akrilik boya veya sprey | 1 | 80-200 | Zemin yüzeyi |
| Sarı-siyah ikaz bandı (yer işaretleme) | 1 rulo | 40-100 | Bant çevresi, bölge sınırları |
| Lehim teli (ince, 0,8 mm) | 1 | 50-100 | Havya evde varsa bile teli bitebilir |

**3 mm MDF kesim listesi (70 x 40 levhadan, mm):** kenar bordürü 700 x 40 (2), 400 x 40 (2); oda uzun duvarları 380 x 64 (2); oda kısa duvarları 109 x 64 (2); bant yatağı 348 x 54 (1). Hepsi tek levhaya sığar.

**Taban ve çerçeve:** kontrplak 700 x 400 (aşağıda listede), çıta 2 x 2 cm: 700 (2), 360 (3). Kontrplak ve çıtayı aldığın yerde kestirirsen testere gerekmez.

**Alet (yoksa ödünç):** matkap ve uçlar (3, 4, 10 mm), havya, multimetre, **dijital kumpas** (150 mm, 150-300 TL; servo, motor ve bant ölçümleri buna bağlı), maket bıçağı, yan keski.

Bant montajı için ayrıca (hırdavattan, toplam 50-80 TL): 3 x 12 mm sunta vidası (20), M4 x 20 vida + somun (1), M4 saplama 70 mm (koldaki saplamadan kesilebilir), cırt kelepçe. Ayrıntı: cad/README.md bölüm 3.

Zorunlular yaklaşık 230-450 TL, önerilenlerle birlikte yaklaşık 760-1.100 TL ekler.

Kontrol edilecekler (parçalar gelince): MG996R'ların 180 derece olduğu, eldeki ESP32'nin WROOM-32 ve OLED'in SSD1306 olduğu, N20 motor milinin 3 mm D mil olduğu (sürücü makara buna göre basılır).

## Robolink siparişi (verildi 2026-12-08, teslim alındı 2026-12-10)

Sipariş tutarı 4.887,28 TL (hizmet bedeli ve indirim dahil). Aşağıdaki sepet listesinden iki fark var:
- ESP32: 582 TL'lik kart yerine 462 TL'lik ESP32-WROOM ESP32S 38 pin alındı (aynı WROOM-32 modülü; pin planı değişmez). Eldekiyle toplam 2 kart.
- Pertinaks: 2 x 6x13 yerine 1 x 13x25 cm (6x13 tükendi); ikiye kesilerek kullanılır.

Diğer 30 kalem sepetteki gibi, adetler tutuyor.

### Sepet (sipariş öncesi hali)


Revizyon 2026-12-08: sepet kullanıcının Robolink hesabında; sipariş verilmedi. Stokta olmayanlar: ESP32-WROOM-32D (yerine 38 pin ESP32, 582 TL), SG90, MG90S, MPU6050, 1000 µF kondansatör, 30 cm servo uzatma kablosu, 5 A cam sigorta, 20 AWG kablo, dijital kumpas. Yerlerine:
- SG90 (tutucu) ve MG90S (itici) → 2 x SG92R (SG90 boyutunda, daha güçlü)
- MPU6050 → ADXL345 (I2C 0x53; spesifikasyon 2A.3 güncellendi)
- 1000 µF → 680 µF 35 V
- Servo uzatma kablosu → 40'lı ayrılabilen erkek-erkek jumper 30 cm, 3'erli gruplar; pertinaksta dişi header

Elde mevcut (alınmayacak): 1 ESP32, 1 OLED ekran, 2 breadboard.

| Parça | Adet | Toplam TL |
|---|---|---|
| ESP32 38 pin micro USB (klasik WROOM-32; 32D tükendi; eldekiyle toplam 2 kart) | 1 | 582,00 |
| MG996R servo (kol, yedeksiz) | 3 | 1.224,00 |
| SG92R mikro servo (tutucu, itici) | 2 | 390,00 |
| L298N motor sürücü | 1 | 102,00 |
| 12 V 100 RPM N20 redüktörlü motor | 1 | 229,50 |
| IR20 kızılötesi sensör, 5 V | 3 | 148,50 |
| ADXL345 ivme sensörü (deprem) | 1 | 255,00 |
| INA219 | 1 | 114,00 |
| DHT22 | 1 | 157,50 |
| IC-228 reed switch + neodyum mıknatıs 4x4 mm | 1+1 | 45,00 |
| Aktif buzzer modülü | 1 | 27,00 |
| 5 mm kırmızı LED (10'lu) | 1 | 13,50 |
| 12 V fan 40x40x20 | 1 | 82,50 |
| MOSFET anahtarlama modülü (fan) | 1 | 27,00 |
| LM2596 regülatör | 2 | 168,00 |
| XL4016E1 regülatör (kol 5 V) | 1 | 213,00 |
| IC-134C açma-kapama anahtarı | 1 | 18,00 |
| 680 µF 35 V kondansatör | 3 | 18,00 |
| Jumper 40'lı: erkek-erkek 30 cm, dişi-erkek 20 cm, dişi-dişi 10 cm | 3 | 160,50 |
| 6x13 delikli pertinaks | 2 | 81,00 |
| 40 pin dişi header | 4 | 36,00 |
| 1x40 erkek pin header | 2 | 18,00 |
| M3x8 metal aralayıcı (dişi-erkek) | 16 | 96,00 |
| M3x6 plastik vida (10'lu) | 2 | 36,00 |
| Direnç 22K (2 paket), 220R (1 paket) | 3 | 18,00 |
| Vidasız klemens 4 giriş 4 çıkış | 2 | 90,00 |
| Klemensli DC jack, dişi | 2 | 21,00 |
| Makaron seti | 1 | 67,50 |

Kullanıcı sepetten çıkardı (2026-12-08; ihtiyaç halinde alınacak): 12 V 5 A adaptör, lehim teli, izole bant, yedek MG996R. **Adaptör zorunludur**: evde 12 V, en az 5 A, 5,5 x 2,1 mm jaklı bir adaptör yoksa ayrıca alınmalı.

Robolink'te olmayan, başka yerden: 624ZZ rulman (4, rulmancı), 5 A cam sigorta ve yuvası, 18-20 AWG kırmızı-siyah kablo, kablo bağı ve yapışkanlı tabanı, dijital kumpas.

## Sepet dışında gerekenler (fiyatlar tahmin, TL)

### Satın alınacak, zorunlu

| Parça | Adet | Tahmini TL | Not |
|---|---|---|---|
| [ ] Micro USB veri kablosu (eldeki ESP32'nin soketi farklıysa ona uygun) | 3 | 0-150 | Yalnızca şarj kablosu olmaz |
| [ ] Çok damarlı kablo, güç hattı için (yaklaşık 18-20 AWG, kırmızı/siyah) | 2 + 2 m | 50-100 | Jumper kablo servo akımına ince kalır |
| [ ] Kontrplak taban 70 x 40 cm | 1 | 100-250 | |
| [ ] Bant malzemesi, 4 cm eninde, yaklaşık 90 cm (kumaş, kauçuk veya bisiklet iç lastiği) | 1 | 0-150 | Uzunluk makara çapı belli olunca kesilir |
| [ ] M3 vida, somun (çeşitli boy) | | 100-200 | Boylar kol çiziminden sonra |
| [ ] PLA filament, yaklaşık 400-500 g | | 0-600 | Arkadaşta varsa 0 |
| [ ] 3 cm ahşap küp, iki renk (kırtasiye / hobi mağazası) | 10-20 | 30-100 | YOLOv8 veri seti hemen başlar, baskı beklenmez |
| [ ] İnce sünger bant veya kauçuk ped | 1 | 20-50 | Tutucu parmaklarına, ahşap küp kaymasın |
| [ ] EEZYbotARM MK2 donanımı: M4/M3/M6 vida ve nylon somun, M4 saplama, 606zz rulman, 6 mm bilye | | 100-250 | Liste `cad/KOL_EEZYBOTARM_MK2.md` Bölüm 3; nalbur ve rulmancı |

### Ödünç veya evde varsa alınmaz

| Parça | Not |
|---|---|
| [ ] Webcam veya telefon kamerası | Sabit tutulmalı |
| [ ] Havya | Modül pinleri, motor kabloları, pertinaks |
| [ ] Multimetre | Regülatör ayarı için zorunlu |
| [ ] Tornavida seti, yan keski, maket bıçağı | |
| [ ] Sıcak silikon, çift taraflı bant, kablo bağı | |
| [ ] Sabit ışık (masa lambası) | YOLOv8 için |
| [ ] Sunucu bilgisayar | Mevcut PC |

### 3D baskıyla yapılacaklar

Robot kol, bant makaraları ve motor yuvası, bant yan kılavuzları, itici, alma cebi, sağlam haznesi, bozuk kutusu, sensör tutucuları, kamera direği, test küpleri (sağlam ve hatalı örnekler).

Robot kol: EEZYbotARM MK2 (daGHIZmo, CC BY-NC) basılır; ayrıntı `cad/KOL_EEZYBOTARM_MK2.md`.

İsteğe bağlı: acil durdurma butonu, sigorta (yuva ve cam sigorta).

## Bağlantı notları

- Gerilim bölücü (IR20 çıkışı 5 V → 3.3 V): sinyal ile pin arası 22K, pin ile GND arası iki 22K seri.
- Pin planı spesifikasyon 2A.3'tedir (2 ESP32). IR sensörleri 34/35 (yalnız giriş) pinlerine; servolar açılış pinlerine (0, 2, 5, 12, 15) bağlanmaz.
- Servolar XL4016'dan beslenir, ESP32'den değil; tüm GND ortak.
- ADXL345 ve diğer küçük modüllerin pinleri lehimsiz gelebilir.
- Eldeki ESP32 klasik ESP32-WROOM-32, OLED 4 pinli I2C SSD1306 olmalı.
- 12 V adaptör: L298N (motor), fan, 2 x LM2596 ve XL4016'yı besler.
- Regülatör çıkışları servo bağlanmadan önce multimetreyle 5 V'a ayarlanır.
- MG996R kutusu gelince 180 derece olduğu kontrol edilir.
