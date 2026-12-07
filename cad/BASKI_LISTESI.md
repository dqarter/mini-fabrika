# Baskı listesi (arkadaşa gönderilecek)

Yazıcı: Ender 3 V3 serisi, tabla 22 x 22 cm. Malzeme PLA, 0,4 mm meme. Süreler **tahmin**dir; kesin süre dilimleyicide (Creality Print, Cura, Orca) görünür.

## Ayarlar

| Parça grubu | Katman | Duvar | Doluluk | Destek |
|---|---|---|---|---|
| Kol gövdesi ve kolları | 0,2 mm | 3 | %40 | yalnızca 006 horarm (dilimleyici başka yerde isterse orada da) |
| Dişliler (010, 011) | 0,2 mm | 4 | %60 | yok |
| Tutucu (014-019) | 0,2 mm | 3 | %40 | yok |
| Bant ve istasyon parçaları | 0,2 mm | 2-3 | %20 | parçaya göre |

Büyük parçalarda (001, 012) kenar (brim) önerilir: köşeler kalkmasın. Delikler bilerek dar çizilmiş; montajda 4 mm matkapla açılır.

## Robot kol: EEZYbotARM MK2 (STL'ler hazır, `cad/vendor/` içindeki iki zip)

| Plaka | Parçalar | Tahmini süre |
|---|---|---|
| 0 (önce bu) | `cad/stl/servo_test.stl` + tutucu seti 014-019 | 1-1,5 saat |
| 1 | 001 base | 5-7 saat |
| 2 | 012 mainbase + 013 lower base | 5-7 saat |
| 3 | 002 mainarm + 003 varm + 004 link135 + 005 link135angled | 4-6 saat |
| 4 | 006 horarm + horarm_plate (destekli) + 007 + 008 + 009 | 4-6 saat |
| 5 | 010 gearservo **25 diş** (22 dişliyi basma) + 011 gearmast | 2-3 saat |

**Kol toplamı: yaklaşık 370 g PLA.** Süre yazıcıya göre değişir:
- Ender 3 V3 SE, standart profil: yaklaşık **20-28 saat**
- Ender 3 V3 KE veya V3, hızlı profil: yaklaşık **12-18 saat**
- Eski tip yavaş profil: 25-35 saat

Plaka 0 basılınca dur: deneme parçası MG996R'a ve tutucu 3 cm küpe uyuyor mu bakılır. Uymazsa ölçü düzeltilip öyle devam edilir (bir gün kaybettirir, ama kolun tamamını boşa basmaktan iyidir).

## Bant ve istasyon parçaları (henüz çizilmedi)

Bunlar `cad/` altında çizilecek, STL'ler sonra gönderilecek: bant makaraları (2), motor yuvası ve rulman yatakları, itici (MG90S yuvası, krank, kürek), alma cebi, sağlam haznesi, bozuk kutusu, IR tutucuları, kamera direği. Toplam yaklaşık 215 g, 15-20 saat (V3 SE).

## Toplam

| | Filament | Süre (V3 SE) |
|---|---|---|
| Kol | 370 g | 20-28 saat |
| Bant ve istasyon | 215 g | 15-20 saat |
| Yeniden baskı payı (%25) | | 9-12 saat |
| **Toplam** | **yaklaşık 600 g (1 kg makara yeter)** | **yaklaşık 45-60 saat** |
