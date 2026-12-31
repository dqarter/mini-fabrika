# Panel sunucusu

Kartlar Wi-Fi ile bağlanır; ortak kurallar `SOZLESME.md` dosyasındadır.

## İlk kurulum

```bash
py -m pip install --user -r server/requirements.txt
py server/kullanici_ekle.py <ad>                    # yönetici ekler, şifreyi sorar
py server/kullanici_ekle.py <ad> --rol izleyici     # yalnız bakar
py server/ag_kur.py                                 # ağ adı ve şifresi, gizli.h üretir
```

`ag_kur.py` çalıştıktan sonra iki kartın kodu (hat, oda) USB ile bir kez yeniden yüklenir. ESP32 yalnız **2,4 GHz** ağa bağlanır; WPA2 kullanın.

- Bilgisayarın mobil etkin noktası: IP boş bırakılır.
- Ev ağı ya da telefon paylaşımı: bilgisayarın o ağdaki IPv4 adresi yazılır (`ipconfig`). Adres değişirse `ag_kur.py` yeniden çalıştırılır ve kod yeniden yüklenir.

Mosquitto `C:\Program Files\Mosquitto` klasöründe olmalıdır. Sunucu onu kendisi başlatır (port 1884, şifreli); Windows hizmeti olan 1883 ayrıdır.

## Güvenlik duvarı

Kartlar bağlanabilsin diye Windows'un `mosquitto.exe` için gelen bağlantıya izin vermesi gerekir. Program bu kuralı kendisi eklemez.

1. İlk çalıştırmada Windows sorarsa **Özel ağlar** kutusunu işaretleyip izin verin.
2. Sormazsa: Windows Güvenliği > Güvenlik duvarı ve ağ koruması > Bir uygulamanın güvenlik duvarını geçmesine izin ver > Ayarları değiştir. `mosquitto` satırında **Özel** kutusunu işaretleyin. Satır yoksa "Başka bir uygulamaya izin ver" ile `C:\Program Files\Mosquitto\mosquitto.exe` dosyasını seçin.
3. Bağlı olduğunuz ağ "Ortak" görünüyorsa Özel izni işe yaramaz: Ayarlar > Ağ ve İnternet > ağın özellikleri > **Özel ağ** seçin. Bunu yalnız güvendiğiniz ağda yapın.

## Çalıştırma

```bash
py server/app.py            # gerçek maket: http://127.0.0.1:5000
py server/app.py --sim      # donanımsız benzetim, ayrı veri tabanı
```

Durdurmak için pencerede Ctrl+C. `--sim` hiçbir MQTT mesajı yayınlamaz; aynı kullanıcılarla girilir.

Veriler `server/veri/` klasöründedir ve depoya girmez: veri tabanı, oturum anahtarı, MQTT kimliği, `mosquitto.log`.

| Ortam değişkeni | İş |
|---|---|
| `FABRIKA_VERI` | veri klasörü |
| `FABRIKA_MQTT_PORT` | aracı portu (varsayılan 1884; kartlar `gizli.h` içindekini kullanır) |
| `FABRIKA_MQTT_DINLE` | aracının dinlediği adres (boş: bütün ağlar) |
| `FABRIKA_MOSQUITTO` | Mosquitto klasörü |

## Sorun giderme

- **Kart bağlanmıyor:** kartın USB günlüğüne bakın (`# wifi=... sunucu=...`), sonra `server/veri/mosquitto.log`. Günlükte hiç bağlantı denemesi yoksa güvenlik duvarı ya da IP yanlıştır; "not authorised" varsa `gizli.h` eskidir, kodu yeniden yükleyin.
- **"5000 portunda zaten bir sunucu çalışıyor":** önceki pencereyi kapatın.
- **Bütün MQTT kimliğini yenilemek:** `server/veri/mqtt.json` dosyasını silin, `ag_kur.py` çalıştırın, kodları yükleyin.

## Dosyalar

`app.py` web uçları ve başlatma, `durum.py` kurallar, `veritabani.py` SQLite, `araci.py` Mosquitto, `mqtt_istemci.py` MQTT, `sim.py` benzetim, `ayarlar.py` ayarlar, `kamera.py` görüntü.

## Testler

```bash
py -m unittest discover -s server/tests
```
