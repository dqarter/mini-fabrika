# 3D baskı parçaları

Parçalar Python betikleriyle parametrik üretilir. Ölçüler `params.py` içindedir.

```powershell
py -m pip install --user -r cad/requirements.txt
py cad/servo_test.py
```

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
