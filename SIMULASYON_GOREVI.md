# Simülasyon Görevi: Fabrika Maketi 3D Simülasyonu

Bu dosya, yeni bir Claude Code oturumuna verilecek görev tanımıdır. Projenin tüm kararları `fabrika_maketi_proje.md` dosyasındadır. Oradaki koordinat tablosu, ürün akışı, MQTT konuları ve veri tabanı şeması simülasyonun kaynağıdır. Bu dosya sadece "ne yapılacağını" tanımlar.

## Başlamadan önce

Proje klasörüne şu dosyaları koyun:
- `fabrika_maketi_proje.md` (ana spesifikasyon)
- `fabrika_3d.html` (statik 3D başlangıç modeli, güncel 70x40 yerleşim)
- `CLAUDE.md` (proje kuralları)

`fabrika_maket_teknik_cizim.svg` eski 80x40 yerleşimdir, güncel değildir. Kullanmayın.

## Hedef

Gerçek donanım olmadan, tarayıcıda çalışan, hareketli bir 3D fabrika simülasyonu. Aynı web arayüzü daha sonra gerçek donanımla (ESP32 + MQTT) çalışabilmeli. Bu yüzden simülasyon, donanımın yayınlayacağı MQTT mesajlarını taklit etmeli.

## Teknik tercihler (varsayılan, değiştirmeden önce sorun)

- **3D:** Three.js (npm paketi, Vite ile). CDN yerine yerel bağımlılık.
- **Dil:** JavaScript (ES modülleri). TypeScript istenirse sorun.
- **Mimari:** Simülasyon çekirdeği (durum makinesi, zamanlama) 3D görüntüden ayrı olmalı. Çekirdek tek başına test edilebilmeli.
- **Mesajlaşma:** İç olay veriyolu (event bus). İsteğe bağlı olarak `mqtt.js` ile Mosquitto'ya WebSocket üzerinden bağlanma. Varsayılan modda broker gerekmez.
- **Veri:** Başlangıçta bellekte tutulur. İsteğe bağlı olarak SQLite sunucusu sonraki aşamada eklenir.

## Önerilen klasör yapısı

```
fabrika-sim/
├── CLAUDE.md
├── fabrika_maketi_proje.md
├── package.json
├── index.html
├── src/
│   ├── main.js                 # giriş noktası
│   ├── config.js               # ölçüler, hızlar, zamanlamalar (tek yer)
│   ├── core/
│   │   ├── eventBus.js         # MQTT benzeri konu tabanlı veriyolu
│   │   ├── stateMachine.js     # ürün akışı durum makinesi
│   │   └── scenarios.js        # yangın, hatalı ürün, tampon dolu vb.
│   ├── scene/
│   │   ├── world.js            # taban, zeminler, ışık, kamera
│   │   ├── conveyor.js
│   │   ├── press.js
│   │   ├── gates.js
│   │   ├── arms.js             # Kol A ve Kol B (eklem açıları)
│   │   ├── racks.js
│   │   ├── serverRoom.js
│   │   └── energyFire.js
│   ├── ui/
│   │   ├── panel.js            # kontrol paneli
│   │   └── dashboard.js        # durum, grafik, olay günlüğü
│   └── mock/
│       └── sensors.js          # sahte sensör verisi (sıcaklık, akım...)
└── tests/
    └── stateMachine.test.js
```

## Aşamalar (sırayla yapın, her aşama çalışır halde bitmeli)

1. **Sahne:** `fabrika_maketi_proje.md` Bölüm 6'daki koordinat tablosunu birebir kullanarak statik sahneyi kurun (`fabrika_3d.html` başlangıç noktası). Ölçü ve renkler tabloyla uyumlu olsun.
2. **Konveyör ve ürün:** Ürün (3 x 2.4 x 3 cm küp) besleme magazininden çıkıp bant üstünde ilerlesin. IR sensör noktasında dursun.
3. **Denetim:** Kamera noktasında "YOLOv8" yerine sahte denetim çalışsın (rastgele OK/HATALI, oran ayarlanabilir). Sonuç `fabrika/konveyor/karar` konusuna yayınlansın.
4. **Kapılar ve kutular:** OK ve hatalı kapıları sonuca göre açılsın, ürün doğru kutuya gitsin.
5. **Kollar:** Kol A (bant sonu → tampon) ve Kol B (tampon → boş raf hücresi). Ters kinematik basit olabilir (3 eklem açısı, interpolasyon). Tutucu ürünü alıp bıraksın.
6. **Handshake:** Tampon "boş/dolu" durumuna göre kollar sıraya girsin. Kollar aynı anda tampon bölgesine girmesin.
7. **Pres:** Pres kafası aşağı yukarı hareket etsin, ürün presten geçerken tetiklensin.
8. **Server odası, enerji, yangın:** Fan dönsün, sıcaklık verisi sahte olarak değişsin, enerji değeri hesaplansın. Yangın senaryosunda alarm LED yanıp sönsün, buzzer görsel/işitsel olarak tetiklensin, hat durdurulsun.
9. **Panel:** Bant başlat/durdur/hız, pres, hatalı oranı, senaryo tetikleme butonları. Durum, sayaçlar ve olay günlüğü.
10. **MQTT köprüsü (isteğe bağlı):** Olay veriyolunu `fabrika/...` konularıyla gerçek bir MQTT broker'a bağlayın.

## Kabul ölçütleri

- `npm install && npm run dev` ile tek komutta açılır.
- Ürün akışı baştan sona (giriş → raf) otomatik tamamlanır, hatalı ürünler hatalı kutusuna gider.
- İki kol aynı anda tampon bölgesinde bulunmaz (testle doğrulanır).
- Tüm ölçüler ve zamanlamalar `config.js` içinde, kodda sihirli sayı yok.
- Konu isimleri `fabrika_maketi_proje.md` Bölüm 10 ile birebir aynı.
- Yangın senaryosu hattı durdurur, alarm olayı günlüğe yazılır.
- Durum makinesi için en az temel testler yazılmıştır ve geçer.
- Her aşamanın sonunda çalışır durumda commit edilir.

## Yapmayın

- Gerçek donanım kodu (ESP32, Arduino) yazmayın. Bu görev yalnızca simülasyondur.
- Spesifikasyondaki ölçüleri ve konu isimlerini sormadan değiştirmeyin.
- Gereksiz kütüphane eklemeyin.
- Tek dosyada her şeyi yazmayın, klasör yapısına uyun.

## Açık kararlar (başlamadan önce kullanıcıya sorun)

- Kol hareketi: basit eklem interpolasyonu mu, gerçek ters kinematik mi?
- Ürün şekli: sadece küp mü, farklı şekiller de olsun mu?
- Hatalı ürün görseli: renk farkı mı, deformasyon mu?
- İsteğe bağlı MQTT köprüsü ilk sürümde gerekli mi?
