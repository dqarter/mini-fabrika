# Görüntü denetimi (YOLOv8)

Bant üstündeki küpü kamera noktasında görüp **OK / HATALI** kararı verir. Karar yükü `fabrika/konveyor/karar` konusundakiyle aynıdır (`{"sonuc", "guven", "urun_id"}`). Sunucuda bu işi `server/kamera.py` yapar.

Ayarlar `config.py` içindedir: kamera, ilgi alanı (ROI), eşikler, eğitim parametreleri.

## Bugün hızlı yol

1. Bir kez: `yolov8n.pt` dosyasını `vision/` klasörüne koy (kaynak: `py vision/hizli_egitim.py` yazar). İndirmeden de olur: 5. adımda `--base yolov8n.yaml --epochs 40` ekle (sıfırdan eğitim, daha zayıf olabilir). Sunucu kapalı olsun, kamerayı tek program açabilir.
2. `py vision/capture.py --camera 1` (0 dahili kamera olabilir; numara sonraki betikler ve sunucu için hatırlanır). Webcam direkte, küp istasyonda, ışık sabit.
3. Küp yokken `b`, 3 kez. Sağlam küpü koy, elini çek, `o`; küpü biraz kaydır/çevir, yine `o`: **60 kare**.
4. `b` ile 2 arka plan daha, sonra hatalı küple aynısı `h` ile: **60 kare**. `q` ile çık.
5. `py vision/hizli_egitim.py`: etiketler, eğitir, rapor yazar, modeli kurar. Kareleri `vision/data/review/` içinde gözden geçir.
6. `py vision/detect.py` ile dene, sonra sunucuyu aç. "MODEL KURULMADI" derse daha çok fotoğraf çekip 5'i yinele.

## Kurulum

```powershell
py -m pip install --user -r vision/requirements.txt
```

## 1. Fotoğraf çekme

Hazırlık:
- Kamerayı sabitle: bandın üstünde, ürüne dik ya da hafif eğik, hep aynı yerde. Sonradan oynarsa yeni arka plan çekilir.
- Işık sabit olsun (masa lambası). Pencereden gelen gün ışığı değişir, mümkünse kapat.
- Bant hazır değilse, aynı renkte bir zemin (karton, kumaş) yeter.

```powershell
py vision/capture.py
```

| Tuş | İş |
|---|---|
| `b` | Arka plan: ürün yokken. Başta 2-3 tane, ışık değişirse yine |
| `o` | Sağlam ürün karesi |
| `h` | Hatalı ürün karesi |
| `a` | Otomatik çekim aç/kapa (son sınıfla, 0,4 saniyede bir). Bu sırada küpü elle kaydır ve çevir |
| `q` | Çıkış |

Hedef: **her sınıftan 150-200 kare.** Küpü yeşil çerçevenin farklı yerlerine koy, döndür, farklı yüzlerini göster. Her 50 karede bir `b` ile arka planı yenile. Elin kadrajda kalmasın; otomatik çekimde elini çekip bekle.

Kamera görünmüyorsa: `py vision/capture.py --camera 1`. Numara `data/kamera.txt` dosyasında hatırlanır; `FABRIKA_KAMERA` ortam değişkeni bunu geçersiz kılar.

## 2. Otomatik etiketleme

```powershell
py vision/autolabel.py
```

Her kareyi en yakın arka planla karşılaştırıp küpün kutusunu bulur. Elle kutu çizilmez. Sonra `vision/data/review/` klasörüne hızlıca bak: kutu küpü sarmıyorsa o kareyi `vision/data/raw/` içinden sil ve betiği yeniden çalıştır. Atlanan kareler nedenleriyle listelenir.

## 3. Eğitim

Başlangıç ağırlığı `vision/yolov8n.pt` yerelde olmalıdır; betikler kendiliğinden indirmez.

```powershell
py vision/train.py
```

CPU'da 300-400 kareyle 60 tur yaklaşık 30-60 dakika sürer (tahmin). Model `vision/models/urun_denetim.pt` dosyasına yazılır; sonunda sınıf başına kesinlik ve duyarlılık yazdırılır. Daha hızlı deneme için: `py vision/train.py --epochs 20 --imgsz 416`.

## 4. Canlı deneme

```powershell
py vision/detect.py
```

Pencerede tespitler ve karar görünür; her ürün için karar bir kez yazdırılır. Kural: hatalı tespiti varsa karar HATALI, yoksa OK; hiçbir şey görülmezse karar verilmez ve hat zaman aşımıyla ürünü bozuk kutusuna yollar.

Kayıtlı görüntülerle ölçüm: `py vision/detect.py --source <klasör>` (dosya adı `ok_` veya `hatali_` ile başlıyorsa doğruluk raporlanır).

## Testler

```powershell
py -m unittest discover -s vision -p "test_*.py"
```

Kamera yokken boru hattını denemek için sentetik kareler: `py vision/tools/synth.py <klasör>`. `FABRIKA_VISION_HOME` ortam değişkeni veri ve model klasörünü başka yere yönlendirir.

`vision/data`, `vision/runs`, `vision/models` git'e girmez (fotoğraflar ve ağırlıklar büyük).
