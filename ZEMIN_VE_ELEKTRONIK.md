# Zemin ve elektronik yerleşimi

Güncelleme: 2026-12-08. Koordinatlar spesifikasyon 2A.4, pinler 2A.3. Ölçüler cm (zemin üstten bakış: x sağa, z aşağı; üst kenar bant tarafı).

## 1. Zemin

```
  x=-35                                                        x=35
  ┌───────────────────────────────────────────────────┬─────────┐ z=-20
  │   [kamera]  [itici]                               │         │
  │ ══════════ BANT (x -25..15) ═══════════► [bozuk]  │ KONTROL │
  │               [cep]                               │  ODASI  │
  │ [sağlam                                           │ x 23-34.5│
  │  haznesi]                                         │ (ESP32  │
  │                                                   │ #1, #2, │
  │                   ( KOL )                         │  güç)   │
  └───────────────────────────────────────────────────┴─────────┘ z=20
```

**Katmanlar (alttan üste):**

1. **Çerçeve:** 2 x 2 cm çıta; dış çevre (2 x 70 cm, 2 x 36 cm) ve ortada bir enine çıta (36 cm). Ahşap tutkalı ve 3,5 x 25 mm vidayla tabana bağlanır. Altına 4 kauçuk ayak. Zemin masadan 2 cm yükselir; kablolar bu boşluktan geçer.
2. **Taban:** 70 x 40 cm, 6-9 mm kontrplak. Hırdavatta ölçüye kestirilir.
3. **Kablo delikleri:** her cihazın yanına ø10 mm delik. Kablo aşağı iner, altta yapışkanlı kablo bağı tabanlarıyla kontrol odasına götürülür, odanın altındaki delikten yukarı çıkar. Üstte kablo görünmez.

| Delik | Yaklaşık yer (x, z) | Geçen kablo |
|---|---|---|
| Kol | -5, 19 (tabanın arkası) | 4 servo kablosu |
| İtici | -5, -19 | 1 servo kablosu |
| İstasyon IR | -1, -19 | 1 IR kablosu |
| Cep IR | -1.5, -6 | 1 IR kablosu |
| Bant motoru | 14, -6 | 2 telli motor kablosu |
| Kontrol odası | 25, 0 ve 25, -14 | hepsi buradan çıkar |
| Webcam | -10, -19 | USB, doğrudan PC'ye (odaya gitmez) |

4. **Yüzey:**
   - Açık gri akrilik boya ya da sprey.
   - Bölge sınırları ve bant çevresi: sarı-siyah ikaz bandı (yer işaretleme bandı).
   - Bölge adları: etiket yazıcısı ya da çıktı.
5. **Kenar (önerilen):** 3 mm MDF şeritler, 4 cm yüksek, dış kenara yapıştırılır. Küp masaya düşmez, maket bitmiş görünür.

## 2. Kontrol odası (elektroniğin hepsi burada)

Kutu: 3 mm MDF; iç ölçü yaklaşık 11 x 37 cm, yükseklik 6,4 cm. Üst kapak 2-3 mm şeffaf pleksi, sökülebilir (4 vida). Batı duvarında kapı (z 8-12) ve kapıda reed + mıknatıs.

```
  kuzey (z=-19)                                             güney (z=19)
  ┌──────────────────────────────────────────────────────────────────┐
  │ DC jak  anahtar  sigorta  klemens │ XL4016   LM2596 LM2596  L298N │  güç yarısı
  │                                   │                               │
  │ ESP32 #1 (pertinaks)   INA219     │ ESP32 #2 (pertinaks)  ADXL345 │  kontrol yarısı
  └──────────────────────────────────────────────────────────────────┘
  kapakta: fan (DHT22 yanında), OLED, buzzer, kırmızı LED
```

Modüller zemine M3 naylon ara parçalarla (10 mm) vidalanır; altlarına kısa devre olmasın diye boşluk kalır. ESP32'ler pertinakstaki dişi pin header'lara takılır, bozulursa çıkarılıp değiştirilir.

## 3. Güç dağıtımı

```
 12 V 5 A adaptör ─► DC jak ─► anahtar ─► 5 A sigorta ─► klemens (12 V dağıtım)
                                                          │
         ┌───────────────┬────────────────┬───────────────┼────────────────┐
         ▼               ▼                ▼               ▼                ▼
   INA219 (seri) ─► L298N    MOSFET ─► fan   XL4016 ─► 5 V   LM2596 #1 ─► 5 V  LM2596 #2 ─► 5 V
                   └► N20 motor              kol servoları   itici + IR'lar    iki ESP32 (VIN)
                                             + 1000 µF       + 1000 µF         + OLED, sensörler
 Tüm GND'ler tek klemenste birleşir (adaptör, regülatörler, L298N, iki ESP32).
```

- Regülatörler servo bağlanmadan önce multimetreyle **5,0 V**'a ayarlanır.
- ESP32'ler çalışırken LM2596 #2'den VIN pininden beslenir (3V3 pinine 5 V verilmez). Programlarken USB takılır ve VIN kablosu çıkarılır: bazı klon kartlarda VIN ile USB arasında koruma diyotu yoktur, iki besleme birbirine karışabilir. GND bağlı kalır.
- 1000 µF kondansatörler servo besleme klemensine, artı-eksi yönüne dikkat edilerek takılır.

## 4. Sinyal kabloları

Kontrol odası ile sahadaki cihazlar arası 30-60 cm. Uzatma için 30 cm jumper kullanılır (40'lı ayrılabilen paket, 3'erli gruplar).

**Kol servolarının beslemesi jumper'dan geçmez.** MG996R kalkışta 1,5-2,5 A çeker; ince jumper (26-28 AWG) 60 cm'de yaklaşık 0,5 V düşürür, servo titrer, ESP32 resetlenebilir. Bu yüzden:
- XL4016 çıkışından kol tabanının altına **18-20 AWG kırmızı-siyah** tek hat çekilir.
- Kol tabanının altında küçük bir pertinaks veya klemens 5 V ve GND'yi 4 servoya dağıtır; 680 µF kondansatör de buraya takılır.
- ESP32'den kola yalnızca 4 PWM sinyal teli ve bir GND teli jumper ile gider.

| Cihaz | Kart / pin | Kablo |
|---|---|---|
| Kol taban, omuz, dirsek, tutucu | #1: 17, 18, 19, 23 | sinyal: jumper; 5 V ve GND: kol altındaki dağıtım noktasından (yukarıda) |
| İtici SG92R | #1: 16 | 3'lü jumper (küçük servo, akımı düşük) |
| İstasyon IR, cep IR | #1: 34, 35 (22K bölücüyle) | 3'lü jumper |
| N20 motor | L298N OUT1/OUT2 | motora lehimlenen 2 telli kablo, yaklaşık 60 cm |
| DHT22, reed, buzzer, LED, fan, OLED, ADXL345, INA219 | #2 | oda içinde kısa jumper |

Gerilim bölücüler (IR çıkışı 5 V → 3,3 V) ESP32 #1 pertinaksına lehimlenir.

## 5. Kurulum sırası

1. Tabanı kestir, çerçeveyi yapıştır, boyayı yap (boya kururken baskılar sürer).
2. Kontrol odası kutusunu yap; modülleri yerleştir, güç hattını kur, **servo bağlamadan** gerilimleri ölç.
3. ESP32 #1 ve bant: motor dönüyor mu, IR görüyor mu.
4. Kolu monte et, tabana vidala, servo kablolarını delikten geçir.
5. İtici, cep, hazneler, kamera direği.
6. Kabloları altta topla, etiketle (her kablonun iki ucuna aynı numara).
