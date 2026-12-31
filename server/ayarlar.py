"""Sunucunun bütün ayarları. Başka dosyada sihirli sayı kullanılmaz."""
import os
from pathlib import Path

# Dosyalar. FABRIKA_VERI ortam değişkeni veri klasörünü değiştirir (testler için).
VERI_KLASORU = Path(os.environ.get("FABRIKA_VERI") or Path(__file__).resolve().parent / "veri")
VERITABANI = VERI_KLASORU / "fabrika.db"
SIM_VERITABANI = VERI_KLASORU / "sim.db"
GIZLI_ANAHTAR_DOSYASI = VERI_KLASORU / "gizli_anahtar"
GIZLI_ANAHTAR_BAYT = 32

# Web
WEB_ADRES = "127.0.0.1"
WEB_PORT = 5000
IZINLI_HOSTLAR = ["127.0.0.1", "localhost"]
AZAMI_ISTEK_BAYT = 16 * 1024
OTURUM_SAAT = 12

# Giriş
EN_KISA_SIFRE = 8
AZAMI_AD = 40
GIRIS_DENEME_SINIRI = 5
GIRIS_BEKLEME_SN = 60
AZAMI_DENEME_KAYDI = 1000

# Mosquitto: app.py kendi alt süreci olarak başlatır (Windows hizmetinden ayrı)
MOSQUITTO_KLASORU = Path(os.environ.get("FABRIKA_MOSQUITTO") or r"C:\Program Files\Mosquitto")
MQTT_KIMLIK_DOSYASI = VERI_KLASORU / "mqtt.json"
MQTT_KULLANICI = "fabrika"
MQTT_SIFRE_BAYT = 24
MQTT_PORT = int(os.environ.get("FABRIKA_MQTT_PORT") or 1884)
MQTT_DINLEME = os.environ.get("FABRIKA_MQTT_DINLE") or ""   # boş: bütün ağlar (kartlar Wi-Fi'den bağlanır)
MQTT_ISTEMCI_ADRES = "127.0.0.1"
MQTT_CANLI_TUTMA_SN = 30
ARACI_ACILIS_SN = 5.0
ARACI_KAPANIS_SN = 3.0
ARACI_TEKRAR_SN = 5.0            # aracı düşerse bu aralıkla yeniden başlatılır
GIZLI_H = Path(__file__).resolve().parent.parent / "firmware" / "libraries" / "FabrikaAg" / "gizli.h"

# MQTT konuları
K_BANT_DURUM = "fabrika/konveyor/durum"
K_BANT_KOMUT = "fabrika/konveyor/komut"
K_KARAR = "fabrika/konveyor/karar"
K_TAMPON = "fabrika/tampon/durum"
K_KOL_KOMUT = "fabrika/depo/komut"
K_KOL_DURUM = "fabrika/depo/durum"
K_ODA = "fabrika/server/sensor"
K_ENERJI = "fabrika/enerji/olcum"
K_ALARM = "fabrika/yangin/alarm"
HAT_KONULARI = (K_BANT_DURUM, K_TAMPON, K_KOL_DURUM)
ODA_KONULARI = (K_ODA, K_ENERJI)
KARTTAN_PCYE = HAT_KONULARI + ODA_KONULARI + (K_ALARM,)

# Hat kuralları
KARAR_SURESI_SN = 5.0
ON_KARAR_SURESI_SN = 60.0        # önceden verilen panel kararı bu süre içinde gelen ilk ürüne uygulanır
KARAR_YEDEK_PAYI_SN = 1.0        # kart susarsa zaman aşımını sunucu yazar
KOL_YANIT_SN = 5.0               # hazne komutuna yanıt gelmezse yeniden gönderilir
HAZNE_GOZLERI = ("H1", "H2", "H3", "H4")
SENSOR_KAYIT_SN = 1.0
VERI_ESKIME_SN = 10.0            # bu süre mesaj gelmeyen kart bağlı sayılmaz
ALARM_TEKRAR_SN = 2.0            # alarmda duran hat bunu bildirmezse alarm bu aralıkla yinelenir
BAKIM_ARALIK_SN = 0.5

# API
AKIS_ENAZ_ARALIK_SN = 0.25       # saniyede en çok 4 durum
AKIS_YORUM_SN = 15.0
AKIS_OLAY_BELLEK = 200
GECMIS_AZAMI_NOKTA = 300
GECMIS_AZAMI_DAKIKA = 24 * 60
URUN_AZAMI = 500
OLAY_AZAMI = 500
URETIM_AZAMI_SAAT = 24
KAMERA_KARE_SN = 0.1
KAMERA_KESINTI_SN = 5.0          # bu süre kare gelmezse akış kapanır

# Benzetim (yalnız --sim)
SIM_ADIM_SN = 0.1
SIM_CANLI_SN = 2.0
SIM_SENSOR_SN = 1.0
SIM_URUN_ARASI_SN = 6.0
SIM_IR_SN = 0.5
SIM_DENETIM_SN = 1.5
SIM_ITICI_SN = 0.8
SIM_KOL_ALMA_SN = 2.0
SIM_KOL_BIRAKMA_SN = 2.0
SIM_KARARSIZ_ORAN = 0.1          # görüntü karar veremez, zaman aşımı görünür
SIM_OK_ORAN = 0.8
SIM_VARSAYILAN_HIZ = 50
