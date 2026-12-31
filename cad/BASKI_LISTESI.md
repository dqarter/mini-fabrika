# Baskı listesi (arkadaşa gönderilecek)

Yazıcılar: kol ve bant arkadaşın yazıcısında basıldı (ABS); kalanlar kullanıcının Ender 3 V4 Combo yazıcısında, Hyper PLA (tabla 22 x 22 cm, 0,4 mm meme). Süreler **tahmin**dir; kesin süre dilimleyicide (Creality Print, Cura, Orca) görünür.

Doluluk: 15 Aralık’ta %40’tan %25’e indirildi. Mukavemeti dolgudan çok duvar sayısı verir; tasarımcı da %30 kullanmış. Vida deliği çevresi duvarlardan dolu çıkar.

## Ayarlar

| Parça grubu | Katman | Duvar | Doluluk | Destek |
|---|---|---|---|---|
| Kol gövdesi ve kolları | 0,2 mm | 3 | %25 | yalnızca 006 horarm (dilimleyici başka yerde isterse orada da) |
| Dişliler (010, 011) | 0,2 mm | 4 | %30 | yok |
| Tutucu (014-019) | 0,2 mm | 3 | %25 | yok |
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
| bant_yatagi.stl | 1 | **ayrı tabla** (206 x 206 mm, dosyadaki gibi çapraz): iki plaka birlikte, 3 mm kalın. 27 Aralık: MDF yerine |

Ayar: hepsi %25 doluluk, 3 duvar. Destek gerekmez. Toplam yaklaşık 60-70 g, **3,5-5 saat** (V3 SE). `montaj_onizleme.stl` basılmaz, yalnızca nasıl birleştiğini gösterir.

Kolun plaka 0'ı ile aynı gün basılabilir: makara rulmana ve N20 miline oturuyor mu, aynı anda denenir.

## İstasyon ve depolama: `cad/stl/istasyon/`

Klasör yoksa: `py cad/station.py`. Hepsi desteksiz; çizim kuralları `cad/README.md`. Ayar: 2 duvar, %15 doluluk, 0,2 mm katman. Yalnızca itici kolu 3 duvar, %25.

| Dosya | Adet | Ölçü (mm) | Yön | Not |
|---|---|---|---|---|
| itici_kol.stl | 1 | 160 x 20 x 33 | dosyadaki gibi | **önce bu**: korna cebi tablada, kürek yukarı. Korna cebe oturuyor mu bak |
| itici_yuva_deneme.stl | 1 | 23 x 43 x 18 | dosyadaki gibi | direkten önce: servo ve kablosu yuvaya giriyor mu bak |
| itici_direk.stl | 1 | 192 x 74 x 42 | dosyadaki gibi | yan yatık; servo yuvası yukarı bakar. 24 Aralık: mil tarafına ucu açık kablo yarığı eklendi, eski STL basılmaz. O taraftaki kulak kablo bağıyla tutulur |
| ir_ayak.stl | 1 | 32 x 30 x 42 | dosyadaki gibi | |
| alma_cebi.stl | 1 | 114 x 61 x 36 | dosyadaki gibi | IR kartı doğudaki yatağa kablo bağıyla bağlanır |
| saglam_haznesi.stl | 1 | 134 x 95 x 50 | dosyadaki gibi | |
| bozuk_kutusu.stl | 1 | 70 x 94 x 35 | dosyadaki gibi | rampa bandın ucuna bakar |
| kamera_direk.stl | 1 | 155 x 27 x 30 | dosyadaki gibi | webcam klipsiyle tepeye takılır |

Toplam yaklaşık 200 g (tahmin; dilimleyicide bakılır). `montaj_onizleme.stl` basılmaz, yalnızca yerleşimi gösterir.

Montaj donanımı: 3 x 12 sunta vidası 15 adet, 4 kablo bağı (IR kartları). İtici kol servonun kendi mil vidasıyla kornaya bağlanır. Servo yuvaya kendi iki küçük vidasıyla takılır. Başka vida yok.

## Burçlar: `cad/stl/burc/` (rulman yerine)

`burc_plakasi.stl`: 4 adet 624 burcu (bant makaraları, 3 + 1 yedek) ve 2 adet 606 burcu (kol tablası, 1 + 1 yedek), tek tabla, yaklaşık 5 g, 20-30 dakika. Ayar: 0,2 mm katman, 4 duvar, %100 doluluk (küçük parça, dolu olsun), destek yok.

Takma:
- Burç makaradaki rulman yuvasına elle bastırılır. Gevşek kalırsa bir damla Japon yapıştırıcısı sür, ama yapıştırıcıyı deliğe kaçırma.
- Mil deliğine biraz vazelin sür. Mil burcun içinde serbest dönmeli. Sıkıysa 4 mm (606 için 6 mm) matkap ucunu elle çevirerek deliği aç.
- Yalnızca gergi makarasındaki iki burç ve sürücü makaranın motorsuz ucundaki burç kullanılır.

`bilye_halkasi.stl`: kol tablasındaki 40 bilyenin yerine tek parça halka (ø68 x 4,2 mm, yaklaşık 6 g). Ayar: 4 duvar, %100, destek yok, düz yatar. Alt tabanın (013) oluğuna konur, üstüne dönen tabla dişlisi (011) oturur; ikisinin arasında bilyeyle aynı boşluk kalır (STL'ler üzerinde hesaplandı). Yuvarlanmaz, kayar: oluğa vazelin sür. Tabla zor dönerse halkanın üst ve altını ince zımparayla düzelt; yine olmazsa 6 mm airsoft BB'ye geç.

## Tutucu uzatma uçları: `cad/stl/tutucu_uzatma/`

Kol cepte yaklaşık 5 cm yukarıda kaldığı için (ölçüldü, 28 Aralık) parmakların altına 50 mm uzatma takılır.

| Dosya | Adet | Not |
|---|---|---|
| uc_sag.stl, uc_sol.stl | 1 + 1 | bacak yukarı, dosyadaki yönde; destek yok |
| kapak_sag.stl, kapak_sol.stl | 1 + 1 | düz yatar; destek yok |

Ayar: 0,2 mm katman, 4 duvar, uçlar %40, kapaklar %100 doluluk. Montaj: parmak uçtaki yuvaya oturur, kapak üstten 2 adet M3 x 10 ile sıkılır (toplam 4 vida).

## Kontrol odası: `cad/stl/oda/`

Ayar: 0,2 mm katman, 2 duvar, %15 doluluk, destek yok. Dosyadaki yönde basılır. Toplam en fazla yaklaşık 200 g.

| Sıra | Dosya | Tabla (mm) | Not |
|---|---|---|---|
| 1 | oda_tabani.stl | 212 x 111 x 17 | **önce bu**: elektronik buna bağlanır, tek başına yeter |
| 2 | oda_kapagi.stl | 216 x 115 x 6 | üst yüzü tablada; fan, OLED, buzzer, LED yeri |
| 3 | oda_kutusu.stl | 216 x 115 x 61 | duvar, ters durur; kablolama bitince üstten geçer |
| 4 | oda_kapisi.stl | 38 x 43 x 6 | menteşe yok: bantla tutturulur |

Montaj: taban zemine 4 sunta vidası (3,5 x 12). Modüller yarıklardan geçen kablo bağıyla bağlanır. Duvar tabana yandan 2 adet M3 x 10. Zeminde kablo geçişi iki yerde: soldan 59,6 / önden 20,5 cm ve soldan 60,2 / önden 33,8 cm.

## Toplam

| | Filament | Süre (V3 SE) |
|---|---|---|
| Kol | 370 g | 20-28 saat |
| Bant | 65 g | 3,5-5 saat |
| İstasyon ve depolama | 200 g | 8-12 saat (V4, hızlı profil) |
| Yeniden baskı payı (%25) | | 9-12 saat |
| **Toplam** | **yaklaşık 600 g (1 kg makara yeter)** | **yaklaşık 45-60 saat** |
