# 3D baskı parçaları

Parçalar Python betikleriyle parametrik üretilir. Ölçüler `params.py` içindedir.

```powershell
py -m pip install --user -r cad/requirements.txt
py cad/servo_test.py
```

## Çizim kuralları (15 Aralık, bundan sonraki parçalar)

Bu kurallar istasyon parçaları (itici, alma cebi, hazneler, IR tutucuları, kamera direği) ve yeniden çizilecek her parça için geçerlidir:

1. **Destek yok.** Parça tablaya düz bir yüzle yatar, çıkıntılar 45 dereceyi geçmez, köprüler kısa tutulur.
2. **Az malzeme.** Varsayılan ayar 2 duvar ve %15 doluluktur. Yük taşıyan parçalar 3 duvar ve %25 ile basılır; daha fazlasına gerek yoktur. Kalınlık ihtiyaca göre verilir: duvar 1,6-2,4 mm, taban 2 mm. İçi boş kutu, kaburgalı plaka.
3. **Az donanım.** Yalnızca iki çeşit bağlantı elemanı kullanılır: 3 x 12 sunta vidası (zemine) ve M3 vida ile somun (parçalar arası). Mümkünse geçme veya klips kullanılır; rulman, saplama ve özel vida yoktur.
4. **Tek plaka.** Bir grubun parçaları tek tablaya (22 x 22) sığar, tek seferde basılır.
5. **Toleranslar `params.py` FIT değerlerinden alınır.** Yeni yazıcıda önce `servo_test` basılıp ölçülür, gerekirse FIT güncellenir.

Çıktı `cad/stl/` klasörüne yazılır. Görüntülemek için `npm run dev`, sonra `http://localhost:5173/cad/viewer.html?f=servo_test`.

## 1. Deneme parçası: `stl/servo_test.stl`

66 x 90 x 3 mm plaka, tahmini 10-14 g PLA, yaklaşık 1 saat (tahmin).

**Baskı ayarı:** PLA, 0,4 mm meme, 0,2 mm katman, 3 duvar, %20 doluluk, destek yok, plaka düz yatar (noktalar üstte). Yazıcının diğer ayarları, sonraki parçalarda da kullanılacağı için **değiştirilmeden** not edilmeli.

**Plakada ne var** (sol üst köşe pahlı, noktalar üstte):

| Sıra | Test | İşaret |
|---|---|---|
| Alt | MG996R yuvası, gövde + 0,2 mm | 2 nokta |
| Orta | MG996R yuvası, gövde + 0,4 mm | 4 nokta |
| Üst sol | SG90 / MG90S yuvası, gövde + 0,3 mm | 3 nokta |
| Üst sağ | M3 somun yuvası, anahtar ağzı + 0,3 ve + 0,6 mm | 1 ve 2 nokta |
| En üst | M3 delikleri, soldan sağa 2,5 / 2,8 / 3,1 / 3,4 / 3,7 mm | en küçüğün yanında 1 nokta |

## 2. Ölçüm (servolar gelince)

1. **MG996R yuvaları:** servoyu iki yuvaya da yukarıdan it.
   - Hangisinde elle itince oturuyor ve sallanmıyor? (+0,2 sıkı, +0,4 boşluklu olabilir)
   - Hiçbirine girmiyorsa veya ikisinde de çok boşsa haber ver.
2. **Kulak delikleri:** servo yuvadayken kulak deliklerinden bakıp vidanın oval deliğin ortasına mı, iç ucuna mı, dış ucuna mı denk geldiğini not et.
3. **SG90 ve MG90S:** ikisini de küçük yuvaya dene (sıkı, iyi, boş).
4. **M3 delikleri:** vida hangi delikten rahat geçiyor, hangisinde dişi açarak sıkı giriyor?
5. **Somun yuvaları:** M3 somun hangisine elle oturuyor ve düşmüyor?
6. Kumpas varsa: MG996R gövdesinin eni ve boyu, kulak deliklerinin merkezden merkeze aralığı.

Sonuçları yaz veya fotoğrafını at; `params.py` içindeki `FIT` ve servo ölçüleri buna göre güncellenip kol parçaları çizilir.

## 3. Bant: `py cad/conveyor.py` → `stl/bant/`

Ölçüler `params.py` içindeki `BELT`, `ROLLER`, `N20`, `BED` bölümlerinde. Montaj önizlemesi: `py cad/conveyor_assembly.py`, sonra görüntüleyicide `?f=bant/montaj_onizleme`.

Basılmayan malzeme:
- 3 adet 624ZZ rulman (2 gergi makarasında, 1 sürücü makaranın motorsuz ucunda)
- M4 saplama 75 mm + 2 M4 fiberli somun + 4 M4 pul (gergi ekseni; yatak dış genişliği 57 mm + iki yanda pul ve somun + 1-2 mm diş taşması)
- M4 x 20 vida + M4 somun (sürücü makaranın rulman ekseni; yanağa diş açarak girer, somun kontra)
- 3 x 12 mm sunta vidası, 20 adet (yataklar ve destekler zemine)
- 1 cırt kelepçe (N20'yi beşiğe bağlar)
- Bant: 4 cm genişlik, kapalı halka çevresi yaklaşık 82,5 cm (+ ek bindirme payı)

Montaj:
1. Gergi yatağının merkezi x = -238 mm, sürücü yatağının merkezi x = 138 mm (bant ekseni boyunca), motor bandın kontrol odası tarafında (+y, simülasyonda +z).
2. Destek çiftleri x = -170, -110, +50 mm'de, bandın iki yanında; basılan iki yatak plakası (`bant_yatagi.stl`) iç basamaklara oturur. Kısa plaka gergi tarafına, uzun plaka motor tarafına; tablaya değen kaygan yüz üste gelir, tırnaklar desteğin dudağını iki yandan sarar, ek yeri orta desteğin (x = -110) üstünde kalır. Plakalar bant halkasının içinden geçirilir, yapıştırılmaz.
3. Sürücü yatağını vidala. Gergi yatağını bant takılıyken oval deliklerden dışa çekerek ger ve vidala.
4. Makara şişkin (ortası 0,6 mm kalın): bant gerilince kendiliğinden ortaya gelir. Kayarsa gergiyi biraz artır.

Doğrulanmamış varsayımlar (parçalar gelince ölçülecek): N20 redüktör kesiti 12 x 10 mm, mil 3 mm D ve 10 mm boy, bant kalınlığı 1 mm.

## Deneme parçası sonucu (2026-12-09)

Düz kenarlı yuvalar (servo, somun) ölçüye tam çıktı; yuvarlak delikler 0,2-0,3 mm dar çıktı. `params.py` içindeki yuvarlak delik değerleri buna göre büyütüldü, bant parçaları yeniden üretildi. Servo yuvası boşluğu servolar gelince gerçek servoyla denenecek. EEZYbotARM parçalarının delikleri de aynı şekilde dar çıkar: M4 delikler 4 mm matkapla, 606zz yatağı hafif zımparayla açılır.

## 4. İstasyon ve depolama: `py cad/station.py` → `stl/istasyon/`

Ölçüler `params.py` içindeki `PUSHER`, `POCKET`, `STATION_IR`, `GOOD_BIN`, `REJECT_BOX`, `CAMERA_MAST` bölümlerinde. Parçalar maket çerçevesinde (`STATION` notu) yerlerinde çizilir, STL baskı yönünde yazılır.

Denetim: `py cad/station_check.py`. Bu komut parçaları bant, MDF ve bant destekleriyle birlikte yerlerine koyar ve şunları hacim olarak ölçer: çakışmalar, itici kolun tüm salınımı, banttan geçen ve cebe itilen küp, cepteki tutucu parmakları (tahmini hacim), IR ışınlarının boşken neye çarptığı, kameradan küpün üstünün görünüp görünmediği, parçaların tablaya sığması. Önizleme: `?f=istasyon/montaj_onizleme`.

**Sarkaç itici:** SG92R yatay milli olarak direğin tepesinde durur, 150 mm'lik kol kornasına takılır. Servo yaklaşık 23 derece döner (geri ve ileri açılar `py cad/station.py` çıktısında), kürek bant üstünde 59 mm gider. Montaj:
1. Kornayı kolun cebine yerleştir.
2. Servoyu 90 dereceye getir. Kol dik dururken kornayı mile tak.
3. Servonun mil vidasını kolun batı yüzündeki havşadan geçirip sık.

**Ölçülecekler (tahmin, yanlışsa `params.py` düzeltilip yeniden basılır):**
- IR20 kartı: boy, en, LED ekseninin kart üstünden yüksekliği (`IR_MODULE`)
- SG92R: gövde tabanından takılı kornanın üst yüzüne yükseklik, kulakların tabandan yüksekliği (`MICRO_SERVO`)
- Tek kollu kornanın göbek çapı ve kol boyu (`HORN`)
- Tutucu parmaklarının basılmış koldaki gerçek yüksekliği (`station_check.py` içindeki parmak hacmi)
