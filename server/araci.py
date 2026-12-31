"""Şifreli Mosquitto aracısı: ayar ve şifre dosyaları, alt süreç yönetimi."""
import json
import logging
import os
import secrets
import socket
import subprocess
import time

import ayarlar as A

log = logging.getLogger("araci")
AYAR_ADI, SIFRE_ADI, GUNLUK_ADI = "mosquitto.conf", "mosquitto_sifre", "mosquitto.log"


def _yaz(yol, metin):
    """Yarım dosya kalmasın: geçiciye yaz, sonra yerine koy."""
    gecici = yol.with_name(yol.name + ".yeni")
    gecici.write_text(metin, encoding="utf-8", newline="\n")
    os.replace(gecici, yol)


def kimlik_hazirla():
    """MQTT kullanıcı/şifresi: varsa korunur, yoksa rastgele üretilir. Mosquitto dosyalarını da yazar."""
    klasor = A.VERI_KLASORU
    klasor.mkdir(parents=True, exist_ok=True)
    try:
        kimlik = json.loads(A.MQTT_KIMLIK_DOSYASI.read_text(encoding="utf-8"))
    except FileNotFoundError:
        kimlik = {"kullanici": A.MQTT_KULLANICI, "sifre": secrets.token_urlsafe(A.MQTT_SIFRE_BAYT)}
        (klasor / SIFRE_ADI).unlink(missing_ok=True)
        _yaz(A.MQTT_KIMLIK_DOSYASI, json.dumps(kimlik))
    if not (klasor / SIFRE_ADI).exists():
        # Şifre komut satırında görünmesin: düz yazılır, mosquitto_passwd -U yerinde özetler.
        gecici = klasor / (SIFRE_ADI + ".yeni")
        try:
            gecici.write_text(f"{kimlik['kullanici']}:{kimlik['sifre']}\n", encoding="utf-8", newline="\n")
            subprocess.run([str(A.MOSQUITTO_KLASORU / "mosquitto_passwd.exe"), "-U", gecici.name],
                           cwd=klasor, check=True, capture_output=True)
            os.replace(gecici, klasor / SIFRE_ADI)
        finally:
            gecici.unlink(missing_ok=True)
    # Göreli yollar: süreç bu klasörde çalışır, klasör adındaki Türkçe harf sorun olmaz.
    _yaz(klasor / AYAR_ADI, f"listener {A.MQTT_PORT} {A.MQTT_DINLEME}".rstrip() + f"\nallow_anonymous false\npassword_file {SIFRE_ADI}\n"
                            f"persistence false\nlog_dest file {GUNLUK_ADI}\nlog_type error\nlog_type warning\n"
                            "log_type notice\n")
    return kimlik


class Araci:
    def __init__(self):
        self._surec = None
        self._istenen = False
        self._son_deneme = 0.0

    def _dinliyor(self):
        with socket.socket() as s:
            s.settimeout(0.5)
            return s.connect_ex((A.MQTT_ISTEMCI_ADRES, A.MQTT_PORT)) == 0

    def basla(self):
        self._istenen = True
        self._son_deneme = time.monotonic()
        if self._dinliyor():
            # Önceki çalışmadan kalmış olabilir; bizim başlatmadığımız süreç kapatılmaz.
            log.warning("%s portunda zaten bir aracı var, o kullanılacak", A.MQTT_PORT)
            return
        try:
            self._surec = subprocess.Popen(
                [str(A.MOSQUITTO_KLASORU / "mosquitto.exe"), "-c", AYAR_ADI], cwd=A.VERI_KLASORU,
                stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except OSError as e:
            log.error("Mosquitto başlatılamadı: %s", e)
            return
        son = time.monotonic() + A.ARACI_ACILIS_SN
        while time.monotonic() < son and self._surec.poll() is None:
            if self._dinliyor():
                log.info("Mosquitto %s portunda", A.MQTT_PORT)
                return
            time.sleep(0.1)
        log.error("Mosquitto açılmadı, ayrıntı: %s", A.VERI_KLASORU / GUNLUK_ADI)

    def bakim(self):
        """Kendi başlattığımız süreç düştüyse yeniden başlatır."""
        if (self._istenen and self._surec is not None and self._surec.poll() is not None
                and time.monotonic() - self._son_deneme >= A.ARACI_TEKRAR_SN):
            log.warning("Mosquitto durmuş, yeniden başlatılıyor")
            self._surec = None
            self.basla()

    def dur(self):
        self._istenen = False
        if self._surec is not None and self._surec.poll() is None:
            self._surec.terminate()
            try:
                self._surec.wait(A.ARACI_KAPANIS_SN)
            except subprocess.TimeoutExpired:
                self._surec.kill()
