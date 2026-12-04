# Parça listesi (teslim kapsamı, spesifikasyon Bölüm 2A)

Güncelleme: 2026-12-04. Fiyatlar robolinkmarket.com sepetinden (TL). Sipariş durumu bilinmiyor; fiyat ve stok değişebilir.

## Sepette (26 kalem, 3.894,00 TL, kargo ücretsiz)

Revizyon 2026-12-04 (eski sepet 29 kalem, 4.492,50 TL): 1 ESP32 (−369), MQ2 (−121,50), röle (−46,50) ve alev sensörü (−61,50) çıkarıldı. Sepet kullanıcının Robolink hesabındadır; sipariş verilmedi.

Elde mevcut (alınmayacak): 1 ESP32, 1 OLED ekran, 2 breadboard.

| Parça | Adet | Toplam TL |
|---|---|---|
| ESP32-WROOM-32D geliştirme modülü (eldekiyle toplam 2 kart) | 1 | 369,00 |
| MG996R servo (kol, yedeksiz) | 3 | 1.219,50 |
| SG90 servo (tutucu + 1 yedek) | 2 | 231,00 |
| MG90S servo (itici) | 1 | 195,00 |
| L298N motor sürücü (TB6612FNG tükendi) | 1 | 100,50 |
| 12 V 100 RPM N20 redüktörlü motor | 1 | 229,50 |
| IR20 kızılötesi sensör, 5 V | 3 | 148,50 |
| MPU6050 | 1 | 201,00 |
| INA219 | 1 | 112,50 |
| DHT22 modülü | 1 | 157,50 |
| IC-228 reed switch 14 mm + neodyum mıknatıs 4x4 mm | 1+1 | 43,50 |
| Aktif buzzer modülü | 1 | 27,00 |
| 5 mm kırmızı LED (10'lu) | 1 | 13,50 |
| 12 V fan 40x40x20 | 1 | 82,50 |
| MOSFET anahtarlama modülü (fan) | 1 | 25,50 |
| LM2596 regülatör (itici servo, oda 5 V) | 2 | 168,00 |
| XL4016E1 regülatör (kol 5 V) | 1 | 213,00 |
| Jumper kablo 40'lı (E-E, D-E, D-D) | 3 | 160,50 |
| Direnç 22K (2 paket), 220R (1 paket) | 3 | 18,00 |
| Vidasız klemens 4 giriş 4 çıkış | 2 | 90,00 |
| Klemensli DC jack, dişi | 2 | 21,00 |
| Makaron seti | 1 | 67,50 |

## Sepet dışında gerekenler (fiyatlar tahmin, TL)

### Satın alınacak, zorunlu

| Parça | Adet | Tahmini TL | Not |
|---|---|---|---|
| [ ] 12 V 5 A fişli adaptör, 5,5 x 2,1 mm DC jak | 1 | 200-400 | Kapalı gövde. Klemensli LED trafosu alınmaz |
| [ ] Micro USB veri kablosu (eldeki ESP32'nin soketi farklıysa ona uygun) | 3 | 0-150 | Yalnızca şarj kablosu olmaz |
| [ ] 1000 µF 16 V kondansatör | 3 | 15-30 | Servo besleme hattı |
| [ ] Çok damarlı kablo, güç hattı için (yaklaşık 18-20 AWG, kırmızı/siyah) | 2 + 2 m | 50-100 | Jumper kablo servo akımına ince kalır |
| [ ] Kontrplak taban 70 x 40 cm | 1 | 100-250 | |
| [ ] Bant malzemesi, 4 cm eninde, yaklaşık 90 cm (kumaş, kauçuk veya bisiklet iç lastiği) | 1 | 0-150 | Uzunluk makara çapı belli olunca kesilir |
| [ ] Makara mili (çubuk veya uzun vida) ve küçük rulman | 2 mil, 4 rulman | 50-150 | Ölçüler çizimden sonra |
| [ ] M3 vida, somun (çeşitli boy) | | 100-200 | Boylar kol çiziminden sonra |
| [ ] PLA filament, yaklaşık 400-500 g | | 0-600 | Arkadaşta varsa 0 |
| [ ] 3 cm ahşap küp, iki renk (kırtasiye / hobi mağazası) | 10-20 | 30-100 | YOLOv8 veri seti hemen başlar, baskı beklenmez |
| [ ] İnce sünger bant veya kauçuk ped | 1 | 20-50 | Tutucu parmaklarına, ahşap küp kaymasın |
| [ ] Açık kaynak kolun ek donanımı (vida, somun, rulman veya bilye) | | 50-200 | Seçilen STL setinin kendi parça listesinden; nalbur |

### Ödünç veya evde varsa alınmaz

| Parça | Not |
|---|---|
| [ ] Webcam veya telefon kamerası | Sabit tutulmalı |
| [ ] Havya, lehim | MPU6050 pinleri için |
| [ ] Multimetre | Regülatör ayarı için zorunlu |
| [ ] Tornavida seti, yan keski, maket bıçağı | |
| [ ] Sıcak silikon, çift taraflı bant, kablo bağı | |
| [ ] Sabit ışık (masa lambası) | YOLOv8 için |
| [ ] Sunucu bilgisayar | Mevcut PC |

### 3D baskıyla yapılacaklar

Robot kol, bant makaraları ve motor yuvası, bant yan kılavuzları, itici, alma cebi, sağlam haznesi, bozuk kutusu, sensör tutucuları, kamera direği, test küpleri (sağlam ve hatalı örnekler).

Robot kol sıfırdan çizilmez: MG996R için kanıtlanmış açık kaynak bir kol seçilip yalnızca tutucu ve taban uyarlanır. Seçilen tasarımın lisansı ve parça listesi kendi sayfasından kontrol edilir.

İsteğe bağlı: acil durdurma butonu, sigorta (yuva ve cam sigorta).

## Bağlantı notları

- Gerilim bölücü (IR20 çıkışı 5 V → 3.3 V): sinyal ile pin arası 22K, pin ile GND arası iki 22K seri.
- Pin planı spesifikasyon 2A.3'tedir (2 ESP32). IR sensörleri 34/35 (yalnız giriş) pinlerine; servolar açılış pinlerine (0, 2, 5, 12, 15) bağlanmaz.
- Servolar XL4016'dan beslenir, ESP32'den değil; tüm GND ortak.
- MPU6050 pinleri lehimsiz gelir.
- Eldeki ESP32 klasik ESP32-WROOM-32, OLED 4 pinli I2C SSD1306 olmalı.
- 12 V adaptör: L298N (motor), fan, 2 x LM2596 ve XL4016'yı besler.
- Regülatör çıkışları servo bağlanmadan önce multimetreyle 5 V'a ayarlanır.
- MG996R kutusu gelince 180 derece olduğu kontrol edilir.
