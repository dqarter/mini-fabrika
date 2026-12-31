# CLAUDE.md

## Proje

Fabrika maketi (70 x 40 cm) için 3D simülasyon. Bitirme projesi: üretim hattı, YOLOv8 denetimi, iki robot kol ile lojistik ve depolama, web arayüzlü kontrol, enerji ve yangın izleme.

Ana spesifikasyon: `fabrika_maketi_proje.md`. Görev tanımı: `SIMULASYON_GOREVI.md`. Bu iki dosya doğrudur. Çelişki varsa spesifikasyon geçerlidir. Değiştirmeden önce kullanıcıya sorun.

## Dil

Kullanıcıyla Türkçe konuşun. Kod, değişken ve dosya adları İngilizce, yorumlar ve arayüz metinleri Türkçe olabilir. MQTT konu isimleri spesifikasyondaki gibi Türkçe kalır (`fabrika/konveyor/durum`).

## Birimler ve koordinatlar

- 1 birim = 1 cm. Merkez (0, 0, 0).
- X: -35 ile 35, Z: -20 ile 20, Y: yukarı.
- Üst kenar Z eksi, alt kenar Z artı.
- Tüm nesne yerleşimleri `fabrika_maketi_proje.md` Bölüm 2A.4'teki kompakt tablodan alınır (Bölüm 6 eski tam tesis tasarımıdır). Tabloyu değiştirirseniz spesifikasyonu da güncelleyin.

## Mimari kuralları

- Simülasyon çekirdeği (durum makinesi, zamanlama, olay veriyolu) 3D sahneden bağımsız olmalı ve `three` import etmemeli.
- Ölçüler, hızlar, süreler ve eşikler yalnızca `src/config.js` içinde tanımlanır. Kodda sihirli sayı kullanmayın.
- Olay veriyolu konu isimleri MQTT konularıyla birebir aynı olmalı. Böylece aynı arayüz gerçek donanımla çalışır.
- Kollar aynı anda tampon bölgesine girmemeli. Bu kural testle korunur.
- Gereksiz bağımlılık eklemeyin. Yeni paket gerekiyorsa nedenini belirtin.

## Kullanıcı kararları (2026-11-09, spesifikasyonda yok)

- Modeller detaylı, gerçekçi maket görünümünde olacak (renkli küp değil). Kodla üretilen geometri, PBR malzeme, doku. Hazır model dosyası şimdilik yok.
- Simülasyon gerçek olacak: fizik motoru (`@dimforge/rapier3d-compat`), gerçek ters kinematik (servo açı ve hız limitleri), gerçek zamanlı ve ölçekli süreler (cm/s, derece/s, simülasyon hızı ayarlanabilir), gerçekçi sensör ve donanım (eşik, gürültü, MQTT gecikmesi, arıza).
- Fizik motoru ve three yalnızca sahne katmanında kullanılır. Çekirdek (`src/core`) ikisini de import etmez.
- Sıra: önce Aşama 1 sahnesi detaylandırılır, sonra hareket aşamaları gelir.
- Kullanıcı tasarım kararlarını Claude'a bırakmıştır ("üretkenlik sende fikir bende"). Spesifikasyon tutarsızlığı düzeltilirse değişiklik spesifikasyona da yazılır ve raporlanır.

## Komutlar

```bash
npm install        # bağımlılıkları kur
npm run dev        # geliştirme sunucusu (Vite)
npm run build      # üretim derlemesi
npm test           # testler
npm --prefix dijital-ikiz run broker   # Mosquitto (WebSocket 9001, yalnız bu bilgisayar)
npm --prefix dijital-ikiz run dev      # dijital ikiz: /  durum sayfası: /durum.html
py cad/servo_test.py   # 3D baskı parçası üret (önce: py -m pip install --user -r cad/requirements.txt)
py vision/capture.py   # YOLOv8 veri seti: çekim, sonra autolabel.py, train.py, detect.py (bkz. vision/README.md)
py server/app.py       # web paneli: http://127.0.0.1:5000 (donanımsız: --sim; ilk kurulum: server/README.md)
py -m unittest discover -s server/tests   # sunucu testleri
```

3D baskı parçaları `cad/` altında Python ile üretilir; ölçüler `cad/params.py` içindedir (bkz. `cad/README.md`).

Komutlar proje kurulumundan sonra gerçeğe uymuyorsa bu bölümü güncelleyin.

## Çalışma şekli

- Aşamaları `SIMULASYON_GOREVI.md` sırasıyla yapın. Her aşama çalışır halde bitmeli.
- Her aşamanın sonunda çalıştırıp doğrulayın, sonra commit edin. Küçük, anlamlı commit mesajları yazın.
- Değişiklikten sonra testleri çalıştırın. Geçmeyen test varsa bildirin, gizlemeyin.
- Tarayıcıda görsel doğrulama gerekiyorsa ekran görüntüsü alıp sonucu açıkça belirtin. Doğrulayamadığınız şeyi "çalışıyor" diye raporlamayın.
- Belirsiz bir tasarım kararında, tek bir öneriyle birlikte kullanıcıya kısaca sorun.

## Yapılmayacaklar

- Gerçek donanım kodu (ESP32) artık kapsamdadır (2026-12-04 kararı), yalnızca spesifikasyon Bölüm 2A'daki modüller için. 3D simülasyon (dijital ikiz, M6) 2026-12-08'de kapsamdan çıkarılmış, 2026-12-10'da hoca onayıyla geri alınmıştır: raporda yer alır, gerçek maketi MQTT ile canlı yansıtır, bağlantı yokken çevrimdışı simülasyon çalışır. Yapay zekâ yardımıyla yapıldığı raporda açıkça belirtilir.
- Spesifikasyondaki ölçüleri, konu isimlerini ve veri tabanı şemasını izinsiz değiştirmeyin.
- `fabrika_maket_teknik_cizim.svg` eski (80x40) yerleşimdir. Referans olarak kullanmayın.
- Gizli bilgi, şifre veya anahtar koda yazmayın.

## Güvenlik notları (donanım aşamasına geçilirse)

- Maket düşük gerilimle (5 V, 12 V) çalışır. 220 V ile doğrudan çalışılmaz.
- Web arayüzünde fiziksel komutlar (pres, kol, bant) giriş korumalı olmalı, şifreler hash'lenmeli.
- Gerçek alev kullanılmaz, yangın sensörü ısı kaynağı veya videoyla test edilir.
