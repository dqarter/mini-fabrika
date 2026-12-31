"""Küçük MQTT sarmalayıcı. MQTT 5 noLocal: istemci kendi yayınını geri almaz."""
import json
import logging

import paho.mqtt.client as mqtt
from paho.mqtt.subscribeoptions import SubscribeOptions

import ayarlar as A

log = logging.getLogger("mqtt")


def json_coz(ham):
    """JSON nesnesi döndürür; bozuksa None."""
    try:
        veri = json.loads(ham)
    except (ValueError, RecursionError):
        return None
    return veri if isinstance(veri, dict) else None


class MqttIstemci:
    def __init__(self, kimlik, konular, mesaj_geldi, durum_degisti=lambda: None):
        self._konular = konular
        self._mesaj_geldi, self._durum_degisti = mesaj_geldi, durum_degisti
        self._bagli = False
        c = self._c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, protocol=mqtt.MQTTv5)
        c.username_pw_set(kimlik["kullanici"], kimlik["sifre"])
        c.on_connect, c.on_disconnect, c.on_message = self._baglandi, self._koptu, self._mesaj

    def basla(self):
        self._c.connect_async(A.MQTT_ISTEMCI_ADRES, A.MQTT_PORT, A.MQTT_CANLI_TUTMA_SN)
        self._c.loop_start()

    def dur(self):
        self._c.disconnect()
        self._c.loop_stop()

    @property
    def bagli(self):
        return self._bagli

    def yayinla(self, konu, veri):
        # QoS 0 ve kopukken yayın yok: eski komut sonradan karta gitmesin.
        if not self._bagli:
            return False
        sonuc = self._c.publish(konu, json.dumps(veri, ensure_ascii=False), qos=0)
        return sonuc.rc == mqtt.MQTT_ERR_SUCCESS

    def _baglandi(self, c, _u, _f, neden, _o):
        if neden.is_failure:
            log.warning("MQTT bağlantısı reddedildi: %s", neden)
            return
        c.subscribe([(k, SubscribeOptions(qos=0, noLocal=True)) for k in self._konular])
        self._bagli = True
        self._durum_degisti()

    def _koptu(self, *_):
        self._bagli = False
        self._durum_degisti()

    def _mesaj(self, _c, _u, m):
        veri = json_coz(m.payload)
        if veri is None:
            log.warning("Bozuk mesaj yok sayıldı: %s", m.topic)
            return
        try:
            self._mesaj_geldi(m.topic, veri)
        except Exception:
            log.exception("Mesaj işlenemedi: %s", m.topic)
