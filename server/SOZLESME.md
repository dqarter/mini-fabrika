# Sunucu, panel ve ESP32 arasındaki sözleşme

Bu dosya ortak kaynaktır: backend, arayüz, görüntü modülü ve ESP32 kodu buna göre yazılır. Konu adları ve veri tabanı şeması `fabrika_maketi_proje.md` Bölüm 10 ve 11'den alınır, değiştirilmez. Teslim 31 Aralık 2026 saat 12:00: sade ve çalışır olan tercih edilir.

## Akış (değişti: kartlar Wi-Fi kullanır, USB yalnız kod yüklemek içindir)

```
ESP32 #1 (hat+kol) --Wi-Fi--+
                            +--> Mosquitto :1884 (şifreli) <--> server/app.py (Flask) <--> tarayıcı
ESP32 #2 (oda) ----Wi-Fi---+                                  server/kamera.py (webcam, YOLO)
```

- Aracı: app.py, Mosquitto'yu kendi alt süreci olarak başlatır (`C:\Program Files\Mosquitto\mosquitto.exe`), tek dinleyici: port 1884, `allow_anonymous false`, password_file. Ayar ve şifre dosyaları server/veri/ altında üretilir. Windows hizmetine (127.0.0.1:1883) ve dijital ikizin aracısına (9001) dokunulmaz.
- Panel yalnız 127.0.0.1:5000'dedir. İnternet gerekmez: CDN, dış yazı tipi, dış görsel yok.
- `py server/ag_kur.py`: ağ adını sorar, ağ şifresini getpass ile alır, rastgele MQTT kullanıcı/şifresi üretir (varsa korur), Mosquitto password_file'ı `mosquitto_passwd` ile yazar ve `firmware/libraries/FabrikaAg/gizli.h` dosyasını oluşturur. Birden çok ağ eklenebilir. Şifre ekrana yazılmaz.

gizli.h biçimi (metinler C kaçışlı yazılır):

```c
#pragma once
#define MQTT_PORT 1884
#define MQTT_USER "..."
#define MQTT_PASS "..."
// {ağ adı, ağ şifresi, sunucu IP}; IP boşsa ağ geçidi kullanılır (Windows mobil etkin nokta: sunucu = ağ geçidi)
static const WifiNet WIFI_NETS[] = {{"...", "...", ""}};
```

## Bağlantı durumu

- Kart mesajları doğrudan MQTT'den gelir. `hat` bağlıdır: konveyor/durum, tampon/durum ya da depo/durum son 10 sn içinde geldiyse. `oda` bağlıdır: server/sensor ya da enerji/olcum son 10 sn içinde geldiyse.
- Hat kartı 2 sn'de bir konveyor/durum'u `"canli":true` alanıyla yineler. Bu yineleme yalnız son_veri'yi ve anlık değerleri tazeler; olay, ürün ya da karar süresi BAŞLATMAZ.
- Bütün durumlar değişim anında işlenir: aynı durumun tekrarı ikinci ürün ya da olay açmaz.
- Alarm aktifken bir kart yeniden bağlanırsa backend `yangin/alarm` aktif mesajını yeniden yayınlar. Mesajlar retain edilmez.

## Mesajlar (hepsinin önünde `fabrika/` var)

| Konu | İçerik |
|---|---|
| konveyor/durum | `{"durum","bant":"calisiyor"\|"durdu","hiz":0-100,"ir":bool}`. durum: `calisiyor`, `durdu`, `ir_algiladi`, `istasyonda_durdu`, `cep_dolu_bekliyor`, `itici_ileri`, `itici_hazir`, `karar_zaman_asimi`, `alarm_durdu`. `hiz` motor gücü yüzdesidir |
| konveyor/komut | `{"komut":"baslat"\|"durdur"\|"sifirla"}` ve/veya `{"hiz":0-100}` |
| konveyor/karar | `{"sonuc":"OK"\|"HATALI","guven":0-1 veya null,"urun_id":int,"kaynak":"yolo"\|"panel"\|"renk"}` |
| tampon/durum | `{"durum":"bos"\|"dolu","cepIr":bool}` (IR pini 0 = küp var; `cepIr` true = küp var) |
| depo/komut | `{"kol":"A","hedef":"hazne"\|"bekleme"}` ya da `{"kol":"A","komut":"basla"\|"kapat"}` |
| depo/durum | `{"kol":"A","durum":"kapali"\|"hazir"\|"mesgul"\|"urun_tutuldu"\|"tamam"\|"tekrar_deniyor"\|"ariza"\|"alarm_durdu","neden"?,"hedefSlot"?}` |
| server/sensor | `{"sicaklik":C,"nem":%,"titresimG":g}` (fan ve kapı sensörü takılı değil: `fan`, `kapi` gelmez, panel uydurmaz) |
| enerji/olcum | `{"gerilim":V,"akim":A,"guc":W}` (yalnız bant motorunun 12 V hattı) |
| yangin/alarm | `{"durum":"aktif","tip":"yangin"\|"deprem","kaynak":"panel"\|"ADXL345","ivmeG"?}` ya da `{"durum":"normal","kaynak":"panel"}` |

Bilinmeyen alan yok sayılır, eksik alan hata vermez.

## Kurallar

- İstasyona ürün gelince (`istasyonda_durdu`) backend `urun` satırı açar ve urun_id verir. Karar gelince sonuc ve guven yazılır. 5 sn içinde karar gelmezse kart `karar_zaman_asimi` yayınlar, ürün HATALI sayılır (guven NULL).
- `tampon/durum` dolu olunca backend `depo/komut {"kol":"A","hedef":"hazne"}` gönderir, ama yalnızca kol `hazir` ya da `tamam` ise. `depo/durum tamam` gelince `depolama_zamani` ve `raf_no` (hazne gözü `H1`..`H4`) yazılır.
- Alarm aktifken backend `baslat` ve kol komutlarını reddeder (HTTP 409).
- `yangin/alarm` normal, yalnızca yetkili kullanıcının düğmesiyle gönderilir.
- Kart bağlı değilse ya da veri eskiyse (10 sn) panel bunu açıkça gösterir, son değeri canlıymış gibi sunmaz.
- Sahte veri yok. Benzetim (`--sim`) ayrı veri tabanı kullanır ve panelde sürekli "SİMÜLASYON" yazar.

## HTTP

Oturum çerezli (Flask session). Değiştiren her istek JSON gövdeli POST'tur ve `X-CSRF-Token` başlığı ister. Hata: `{"hata":"metin"}` ve uygun kod (400, 401, 403, 409, 503). Roller: `yonetici` (komut verir), `izleyici` (yalnız bakar).

| Yöntem ve yol | İş |
|---|---|
| GET /giris, POST /giris, POST /cikis | giriş sayfası (form: `ad`, `sifre`, `csrf_token`), çıkış |
| GET / | panel (tek sayfa, giriş ister) |
| GET /api/ben | `{"ad","rol","csrf","sim":bool}` |
| GET /api/durum | tam anlık durum (aşağıda) |
| GET /api/akis | SSE. `event: durum` + `/api/durum` ile aynı JSON (değişince, en çok saniyede 4), `event: olay` + olay satırı, 15 sn'de bir yorum satırı |
| GET /api/gecmis?tip=sicaklik\|nem\|titresim\|gerilim\|akim\|guc&dakika=30 | `{"tip","noktalar":[[iso_zaman,deger],...]}` en çok 300 nokta |
| GET /api/urunler?limit=50 | `{"urunler":[{"id","giris_zamani","sonuc","guven","raf_no","depolama_zamani"}]}` |
| GET /api/uretim?saat=12 | `{"dilimler":[{"saat":"14:00","ok":n,"hatali":n}]}` |
| GET /api/olaylar?limit=100&seviye= | `{"olaylar":[{"id","zaman","seviye","kaynak","mesaj"}]}` |
| POST /api/komut/bant | `{"komut"?,"hiz"?}` |
| POST /api/komut/kol | `{"hedef"}` ya da `{"komut"}` |
| POST /api/komut/karar | `{"sonuc":"OK"\|"HATALI"}` (elle karar, kaynak `panel`) |
| POST /api/komut/alarm | `{"durum":"aktif"\|"normal"}` (yangın alarmı) |
| GET /api/kamera/akis | MJPEG; kamera yoksa 503 |

`/api/durum`:

```json
{
  "zaman": "2026-12-31T06:00:00",
  "sim": false,
  "baglanti": {"mqtt": true, "hat": {"bagli": true, "son_veri": "iso|null"}, "oda": {"bagli": false, "son_veri": null}},
  "bant": {"durum": "calisiyor", "bant": "calisiyor", "hiz": 50, "ir": false},
  "tampon": {"durum": "bos"},
  "kol": {"durum": "hazir", "neden": null},
  "oda": {"sicaklik": 23.6, "nem": 62.2, "titresimG": 0.02},
  "enerji": {"gerilim": 12.0, "akim": 0.18, "guc": 2.2},
  "alarm": {"aktif": false, "tip": null, "kaynak": null, "zaman": null},
  "uretim": {"toplam": 12, "ok": 9, "hatali": 3, "hatali_oran": 0.25, "depoda": 8},
  "hazne": [{"raf_no": "H1", "adet": 2}],
  "kamera": {"acik": false, "model": false, "son_karar": {"sonuc": "OK", "guven": 0.93, "kaynak": "yolo", "zaman": "iso"}}
}
```

Hiç gelmemiş değerler `null`'dır.

## Python modül arayüzleri

- Seri köprü (`kopru.py`) artık yok.
- `kamera.py`: `class Kamera(karar_ver)`, `.basla()`, `.dur()`, `.durum() -> {"acik", "model"}`, `.jpeg() -> bytes | None` (son kare, kutular çizili), `.denetim_iste(urun_id)`. İstasyona ürün gelince app.py `denetim_iste` çağırır; kamera karar bulursa bir kez `karar_ver({"sonuc","guven","urun_id","kaynak":"yolo"})` çağırır. Model dosyası yoksa yalnız görüntü verir, karar üretmez.

## Dosya sahipliği

| Kim | Dosyalar |
|---|---|
| Backend | `server/*.py` (kamera.py hariç), `server/tests/`, `server/requirements.txt`, `server/README.md` |
| Arayüz | `server/templates/`, `server/static/` |
| Görüntü | `server/kamera.py`, `server/tests/test_kamera.py`, `vision/` |
| Ana oturum | `firmware/`, bu dosya |
