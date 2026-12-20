# Robot kol: EEZYbotARM MK2

Karar önerisi (2026-12-04): fiziksel maketteki tek kol olarak **EEZYbotARM MK2** basılır; sıfırdan çizilmez. Yalnızca tutucu (gerekirse) ve maket tabanına bağlantı uyarlanır.

Kaynaklar (4 Aralık 2026'da okundu):
- Thingiverse, orijinal dosyalar: https://www.thingiverse.com/thing:1454048
- Instructables, montaj adımları: https://www.instructables.com/EEZYbotARM-Mk2-3D-Printed-Robot/
- Kaynak CAD dosyaları tasarımcının Onshape hesabında (her iki sayfada bağlantı var). Onshape'ten STEP alınıp SolidWorks'te düzenlenebilir.

## 1. Neden bu kol

| Konu | Durum |
|---|---|
| Servolar | 3 büyük servo (tasarımcı MG995 veya MG946 diyor) + 1 SG90 tutucu. MG996R, MG995 ile aynı gövde ölçüsündedir. Sepetteki 3 MG996R + SG90 doğrudan uyar |
| Kinematik | ABB IRB460 paletleme robotunun 1:7 ölçekli bağlantısı. Paralel bağ tutucuyu yatay tutar; simülasyondaki kol (Aşama 5: 3 servo + paralel bağlı yatay tutucu) ile aynı yapı |
| Eksen sayısı | Taban dönüşü, omuz, dirsek, tutucu: spesifikasyon 2A.3'teki 4 servo pini ile birebir |
| Yazıcı | Tasarımcı yaklaşık 200 x 200 mm baskı alanı istiyor. Ender 3 V3 serisi (220 x 220) yeter |
| Kanıt | 21 binden fazla beğeni, Thingiverse'te 129, Instructables'ta 11 yapım paylaşımı |
| Lisans | Thingiverse: CC BY-NC; Instructables: CC BY-NC-SA 4.0. Ticari olmayan bitirme projesi için uygundur; **rapor ve sunumda tasarımcıya (daGHIZmo / theGHIZmo, EEZYrobots) atıf zorunlu**. Değiştirilen parçalar aynı lisansla paylaşılmalı |

Erişim, ölçüler ve gramaj STL'lerden ölçüldü: Bölüm 7.

## 2. Basılacak parçalar (21 STL)

| No | Dosya | Not |
|---|---|---|
| 001 | base | Taban |
| 002 | mainarm | Ana kol |
| 003 | varm | Dikey sürüş kolu |
| 004 | link135 | Bağ çubuğu |
| 005 | link135angled | Açılı bağ |
| 006 | horarm__ ve horarm_plate | Yatay kol; **destek gerekir** |
| 007 | trialink | Üçgen bağ |
| 008 | link147_new | Bağ çubuğu |
| 009 | trialinkfront | Ön üçgen bağ |
| 010 | gearservo (22 veya 25 dişli) | Taban servo dişlisi; iki diş sayısından **yalnızca biri**, taban basıldıktan sonra eksen mesafesine göre seçilir |
| 011 | gearmast | Dönen tabla dişlisi (`gearmast_full` alternatifi de var) |
| 012 | mainbase | Ana gövde |
| 013 | lower base | Alt taban |
| 014-019 | claw base, finger dx / sx, gear drive / driven, drive cover | SG90'lı tutucu (hızlı bağlantılı) |

Tasarımcının ayarı: 0,3 mm katman, %30 doluluk, gerekli parçalarda destek. PLA ile de çalıştığı yazıyor. Bizim plan (PROJE_DURUMU 6.1): 0,2 mm katman, kol parçaları %25 doluluk ve 3 duvar (15 Aralık: %40 gereksiz bulundu). Delikler bilerek dar çizilmiş; **4 mm matkap ucuyla** açılarak ayarlanır.

Önce servo yuvası deneme parçası (`cad/stl/servo_test.stl`) basılır; MG996R ana gövdeye (012) oturmazsa yuvayı genişletmek için bu ölçü kullanılır.

## 3. Basılmayan parçalar (nalbur / hırdavat)

Tasarımcının listesi, Türkçe:

| Parça | Adet | Nereden |
|---|---|---|
| MG995 / MG946 servo → **MG996R** | 3 | Sepette |
| SG90 servo | 1 | Sepette (2 adet var, biri yedek) |
| M6 x 25 vida + M6 kendinden kilitli (nylon) somun | 1 + 1 | Nalbur |
| M4 x 20 vida | 5 | Nalbur |
| M4 x 30 vida | 1 | Nalbur |
| M4 x 40 vida | 1 | Nalbur |
| M4 kendinden kilitli somun | 9 | Nalbur |
| M4 pul | 10 civarı | Nalbur |
| M4 saplama (dişli çubuk), 60 mm ve 32-33 mm | 1 + 1 | 1 m M4 saplama alınıp kesilir |
| M3 x 20 vida + M3 kendinden kilitli somun | 2 + 2 | Nalbur |
| M3 x 10 imbus başlı vida | 1 | Nalbur |
| 606zz rulman (6 x 17 x 6 mm) | 1 | Rulmancı / hırdavat |
| 6 mm bilye | 25 (yorumlara göre daha fazla) | 16 Aralık: yerine basılan bilye halkası (`cad/stl/burc/bilye_halkasi.stl`); 606zz yerine burç (`burc_606.stl`) |

**Toplu alım önerisi:** liste kısa olsa da montajda kayıp ve eksik çıkıyor. Alırken: M4 x 20'den 10, M4 nylon somundan 15, M3 x 10-20 karışık 10, M3 somun 10, 6 mm bilyeden 40 al. Tahmini toplam 100-250 TL.

## 4. Yapanların bildirdiği sorunlar (Instructables yorumları, doğrulanmadı)

| Bildirim | Önlem |
|---|---|
| Rulman yuvası 15 mm ölçülmüş, 606 rulmanın dış çapı 17 mm | İndirilen STL'de yuva 17,29 mm (`013_lower_base`); bu sürümde sorun görünmüyor. Basılınca yine kumpasla bakılır |
| Basılı dişli Onshape ölçüsünden büyük çıkmış | Tasarımcı 22 ve 25 dişli iki seçenek koymuş; eksen mesafesine uyan basılır |
| 25 bilye kanalı doldurmuyor | 40 bilye al |
| Taban ile dişli arasındaki vida 20 mm kısa | M3 x 25 de al |
| Servo kablosu yüzünden servo tabana zor giriyor | Servo arka kapağı açılmadan kablo yönü denenir |
| Talimattaki M3 vida sayısı (3) adımlardakiyle (5) uyuşmuyor | Karışık M3 seti al |

## 5. Bu projeye uyarlama

1. **Tutucu ağzı:** 3 cm küp için tutucu açıklığı STL indirilince ölçülecek. Yetmezse Thingiverse'teki CC BY lisanslı "Big gripper for EEZYbotARM MK2" (thing:2844323) veya kendi tutucumuz kullanılır. Parmaklara sünger ped cebi eklenir.
2. **Montaj:** kol tabanı (013) kontrplağa 3 vidayla sabitlenir. Konum: alma cebi ile sağlam haznesi kolun erişim dairesi içinde kalacak şekilde simülasyonda belirlenip spesifikasyon Bölüm 6'ya yazılır.
3. **Kontrol:** tasarımcı Pololu Maestro kullanmış, biz kullanmıyoruz. ESP32 #1 dört servoyu doğrudan sürer (pin 17, 18, 19, 23). Servo gücü XL4016'dan, ortak GND. Bir yorum da USB'den servo beslenemeyeceğini hatırlatıyor.
4. **Ters kinematik:** simülasyondaki IK, MK2'nin gerçek bağ uzunluklarıyla (STL ölçüsü) güncellenir; kayıtlı pozisyonlar (cep, hazne, bekleme) önce simülasyonda denenir.
5. **Servo orta konumu:** montajda her servo 90 dereceye getirilip kol yuvalarına hizalı takılır (tasarımcının adım J'si).

## 6. Sıradaki adımlar

- [x] STL paketi indirildi (`cad/vendor/`, git dışı) ve ölçüldü (Bölüm 7)
- [ ] Önce tutucu setini (014-018, yaklaşık 10 g) ve deneme parçasını basıp 3 cm küp ve MG996R ile denemek
- [ ] Baskı listesini ve sürelerini arkadaşa göndermek (destekli parça: 006)
- [ ] Nalbur listesini almak (Bölüm 3)
- [ ] Simülasyonda kolu MK2 ölçüleriyle güncelleyip yerleşimi belirlemek

SolidWorks çizimine gerek yok: kaynak model Onshape'te açık. Değişiklik gerekirse (tutucu, taban bağlantısı) STEP olarak alınıp orada düzenlenebilir.

## 7. Ölçüm sonuçları (STL, 2026-12-04)

`py cad/measure_stl.py "cad/vendor/<zip>"` ile ölçüldü. Paket: Thingiverse "Download all files" (2 zip, lisans dosyası CC BY-NC). Parça başına tam çıktı betik tekrar çalıştırılarak alınabilir.

### 7.1 Kinematik (delik merkezleri arası)

| Ölçü | Değer | Parça |
|---|---|---|
| Omuz - dirsek (ana kol) | **135,0 mm** | 002 mainarm; paralel bağ 004 link135 ve 005 link135angled da 135,0 |
| Dirsek - ön mafsal (yatay kol) | **147,1 mm** | 006 horarm; paralel bağ 008 link147 147,0 |
| Yatay kolun dirsek arkası uzantısı (sürüş noktası) | 56,9 mm | 006 horarm |
| Paralelkenar kısa kenarları | 42,9 / 43,0 / 43,1 mm | 001 base, 007 trialink, 009 trialinkfront |
| Taban dişlisi | modül yaklaşık 1,5; servo dişlisi 25 diş (ø40,5) veya 22 diş (ø35,8); tabla dişlisi yaklaşık 50 diş (ø79) | 010, 011 |

Sonuçlar:
- **Taban dönüşü yaklaşık 90 derece** (25 dişlide 2:1 oran, 180 derecelik MG996R ile; 22 dişlide yaklaşık 80 derece). Alma cebi ve sağlam haznesi kol ekseninden bakınca bu açı içinde olmalı. En önemli yerleşim kısıtı budur.
- Ön mafsalın teorik en uzak mesafesi omuzdan 282 mm (135 + 147). Tutucu ön mafsaldan yaklaşık 70-80 mm ileride. Tam açılmadan kaçınınca, **masa seviyesinde tutucu merkezi için tasarım aralığı kol ekseninden 150-250 mm** (tahmin; omuz yüksekliği ve eklem sınırları montajdan sonra kesinleşir). Bu değer simülasyonda gerçek bağ boylarıyla doğrulanacak.
- Kol taban izi: alt taban 86 x 82 mm, servo gövdesiyle ana taban 160 x 90 mm. Masaya 3 delikle (aralık 48 ve 81,5 mm) vidalanır. Delik ø3,4 ve 4,7 mm boyunda, üstünde ø6,5 x 3,3 mm vida başı havşası var (17 Aralık'ta yeniden ölçüldü; önceki "ø6,5" havşa çapıydı). Bu yüzden 3 x 12 sunta vidası kullanılır: 10 mm zemine yaklaşık 7 mm girer, alttan çıkmaz. 4 mm vida bu delikten geçmez.

### 7.2 Yuvalar ve delikler

| Yer | STL ölçüsü | Bizim parça | Sonuç |
|---|---|---|---|
| Taban servo yuvası (012) | 41,5 x 20,4 | MG996R 40,9 x 20,0 | +0,6 / +0,4, uygun |
| Omuz ve dirsek servo yuvaları (001) | 41,0 x 21,0 | MG996R 40,9 x 20,0 | **Boyda yalnızca +0,1: sıkı.** Deneme parçasındaki gerçek gövde boyuna göre eğe veya STL'de 0,3-0,5 mm büyütme gerekebilir |
| Tutucu servo yuvası (014) | 23,0 x 12,5 | SG90 22,8 x 12,2 | +0,2 / +0,3, uygun |
| 606 rulman yuvası (013) | ø17,29 | 606zz dış çap 17 | uygun |
| Mafsal delikleri | ø4,0 | M4 vida | Tasarımcının önerdiği gibi 4,0-4,2 mm matkapla açılır |
| Dikey eksen (011, 001) | ø6,0-6,2 ve ø10,5 | M6 vida | uygun |
| Taban servo dişlisinin göbeği (010) | ø20,8 (25 diş) / ø21,0 (22 diş) | MG996R yuvarlak kornası | Korna çapı servolar gelince ölçülür |
| Tutucu pimleri (014, 017, 018) | ø3,2 | M3 | uygun |

`003_varm` ve `015_claw_finger_dx` ağları küçük kusurlu (manifold değil); dilimleyiciler (Cura, Orca) bunu genelde otomatik onarır, dilimlerken kontrol edilir.

### 7.3 Tutucu

Parmaklar pimden uca yaklaşık 44-48 mm, iki pim arası 18,1 mm, uçlar içe kıvrık. SG90 dişlisi (ø17) parmak dişlisini (ø25) sürer. Parmak başına yaklaşık 27 derece açılma 3 cm küp için yaklaşık 40 mm ağız verir. Bu geometri olarak mümkün görünüyor ama parmak dayanma noktaları modelden kesin okunamadı. **Tutucu seti (014-018) yaklaşık 10 g ve 1 saat**; önce bu basılıp küple denenir. Yetmezse CC BY lisanslı "Big gripper" (thing:2844323) veya kendi tutucumuz kullanılır.

### 7.4 Filament ve süre

Gerekli 20 parçanın (alternatif dişlilerden biri) katı hacmi toplam yaklaşık **542 cm3**. %30 doluluk ve duvarlarla etkin oran 0,45-0,65 alınırsa **yaklaşık 300-440 g PLA**. Orta hızda **25-35 saat**. En ağır parçalar: 001 base (yaklaşık 145 cm3), 012 mainbase (94), 002 mainarm (67). Önceki planda kol 210 g sanılıyordu; plan buna göre güncellendi (PROJE_DURUMU Bölüm 6).

## 8. Fiziksel kalibrasyon ve güvenli açı sınırları (2026-12-19)

Montaj (tüm eklemler 90° hizalanarak) ve kalibrasyon sonrası kesin mekanik kısıt:

- **Dirsek (GPIO 19): güvenli açı aralığı kesinlikle `55° – 105°` olmalıdır.** Alt sınır `55°`, üst sınır `105°` (`108°`'de gövdeye çarpıp servo zorlanmaktadır). Tüm firmware ve arayüz kodlarında `dirsek` `55° – 105°` aralığına kilitlenir.
- **Bağlı kısıt (omuz–dirsek güvenlik zarfı):** `dirsek = 105°` iken `omuz` en az **`71°`** olabilir (`dirsek − omuz ≤ 34°`). Firmware bu kuralı hem hedef seçiminde hem de her 20 ms ara adımda zorunlu tutar.
- **Tutucu (GPIO 23, SG92R): güvenli açı aralığı `10° – 90°`** (maksimum üst sınır `90°`).
- Tutucu servosu SG90 yerine **SG92R** ile değiştirilmiştir.
