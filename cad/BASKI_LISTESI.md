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

## Robot kol: EEZYbotARM MK2

Arkadaşa **`cad/stl/kol/` klasörünü** gönder; içinde her plaka ayrı klasörde (plaka0 ... plaka5). Klasör yoksa: `py cad/kol_stl.py`.

| Plaka | Parçalar | Tahmini süre |
|---|---|---|
| 0 (önce bu) | servo_test + tutucu seti 014-019 | 1-1,5 saat |
| 1 | 001 base | 5-7 saat |
| 2 | 012 mainbase + 013 lower base | 5-7 saat |
| 3 | 002 mainarm + 003 varm + 004 link135 + 005 link135angled | 4-6 saat |
| 4 | 006 horarm_plate + 007 + 008 + 009 | 4-6 saat |
| 5 | 010 gearservo (25 diş) + 011 gearmast | 2-3 saat |

006 için tasarımcı iki dosya koymuş; klasörde yalnızca `horarm_plate` var (aynı kol, altında baskıya yardımcı ince plaka). Dilimleyici yine destek isterse o parçada desteği aç. 22 dişli dişli ve `gearmast_full` alternatifleri bilerek konmadı.

**Kol toplamı: yaklaşık 370 g PLA.** Süre yazıcıya göre değişir:
- Ender 3 V3 SE, standart profil: yaklaşık **20-28 saat**
- Ender 3 V3 KE veya V3, hızlı profil: yaklaşık **12-18 saat**
- Eski tip yavaş profil: 25-35 saat

Plaka 0 basılınca dur: deneme parçası MG996R'a ve tutucu 3 cm küpe uyuyor mu bakılır. Uymazsa ölçü düzeltilip öyle devam edilir (bir gün kaybettirir, ama kolun tamamını boşa basmaktan iyidir).

## Bant: `cad/stl/bant/` (tek plaka)

| Dosya | Adet | Not |
|---|---|---|
| makara_gergi.stl | 1 | dik bas (bir ucu tablada) |
| makara_surucu.stl | 1 | dik bas, D delikli uç tablada |
| yatak_gergi.stl | 1 | taban plakası tablada |
| yatak_surucu.stl | 1 | taban plakası tablada; motor beşiği bunun üstünde |
| yatak_destegi.stl | **6** | taban plakası tablada |

Ayar: makaralar %40 doluluk, 3 duvar; diğerleri %25, 3 duvar. Destek gerekmez. Toplam yaklaşık 60-70 g, **3,5-5 saat** (V3 SE). `montaj_onizleme.stl` basılmaz, yalnızca nasıl birleştiğini gösterir.

Kolun plaka 0'ı ile aynı gün basılabilir: makara rulmana ve N20 miline oturuyor mu, aynı anda denenir.

## İstasyon ve depolama (sonraki hafta)

İtici (MG90S yuvası, krank, kürek), alma cebi, sağlam haznesi, bozuk kutusu, IR tutucuları, kamera direği. Kol ve bant bitince çizilecek; yaklaşık 150 g, 10-14 saat.

## Toplam

| | Filament | Süre (V3 SE) |
|---|---|---|
| Kol | 370 g | 20-28 saat |
| Bant | 65 g | 3,5-5 saat |
| İstasyon ve depolama | 150 g | 10-14 saat |
| Yeniden baskı payı (%25) | | 9-12 saat |
| **Toplam** | **yaklaşık 600 g (1 kg makara yeter)** | **yaklaşık 45-60 saat** |
