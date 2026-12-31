"""Backend testleri:  py -m unittest discover -s server/tests"""
import json
import random
import socket
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import paho.mqtt.client as mqtt
from jinja2 import DictLoader
from werkzeug.security import generate_password_hash

import ag_kur
import araci
import ayarlar as A
from app import uygulama_olustur
from durum import Durum, KomutHatasi
from mqtt_istemci import MqttIstemci
from sim import Sim
from veritabani import Veritabani

SABLON = {"giris.html": "{{ csrf_token }}|{{ hata or '' }}", "panel.html": "panel"}
SIFRE = "deneme-sifresi"


class Ortak(unittest.TestCase):
    def setUp(self):
        self.klasor = tempfile.TemporaryDirectory()
        self.addCleanup(self.klasor.cleanup)
        self.vt = Veritabani(Path(self.klasor.name) / "t.db")
        self.addCleanup(self.vt.kapat)
        self.an = 1000.0
        self.giden, self.denetim, self.mqtt = [], [], True
        self.durum = self.durum_kur()

    def durum_kur(self):
        return Durum(self.vt, lambda k, v: self.giden.append((k, v)) or True, lambda: self.mqtt,
                     denetim_iste=self.denetim.append, saat=lambda: self.an)

    def bant(self, durum, **ek):
        self.durum.isle(A.K_BANT_DURUM, {"durum": durum, "bant": "durdu", "hiz": 50, "ir": True, **ek})

    def kol(self, durum, **ek):
        self.durum.isle(A.K_KOL_DURUM, {"kol": "A", "durum": durum, **ek})

    def tampon(self, durum):
        self.durum.isle(A.K_TAMPON, {"durum": durum, "cepIr": durum == "dolu"})

    def hazne_komutlari(self):
        return [v for k, v in self.giden if k == A.K_KOL_KOMUT]

    def alarmlar(self):
        return [v for k, v in self.giden if k == A.K_ALARM]


class DurumTesti(Ortak):
    def test_urun_akisi_kayda_gecer(self):
        self.kol("hazir")
        self.bant("istasyonda_durdu")
        self.assertEqual(self.denetim, [1])
        self.durum.karar({"sonuc": "OK", "guven": 0.9, "urun_id": 1})
        self.assertEqual(self.giden[-1], (A.K_KARAR, {"sonuc": "OK", "guven": 0.9, "urun_id": 1, "kaynak": "yolo"}))
        self.bant("itici_ileri")
        self.tampon("dolu")
        self.assertEqual(self.hazne_komutlari(), [{"kol": "A", "hedef": "hazne"}])
        self.kol("mesgul", hedefSlot=3)
        self.tampon("bos")
        self.kol("urun_tutuldu", hedefSlot=3)
        self.kol("tamam", hedefSlot=3)
        u = self.vt.urunler(5)[0]
        self.assertEqual((u["sonuc"], u["guven"], u["raf_no"]), ("OK", 0.9, "H3"))
        self.assertIsNotNone(u["depolama_zamani"])
        self.assertEqual(self.durum.anlik()["uretim"]["depoda"], 1)
        self.assertEqual(len(self.hazne_komutlari()), 1)

    def test_canli_ve_tekrar_urun_acmaz(self):
        self.bant("istasyonda_durdu", canli=True)
        self.assertEqual(self.vt.urunler(5), [])
        self.assertEqual(self.durum.anlik()["bant"]["durum"], "istasyonda_durdu")
        self.assertTrue(self.durum.anlik()["baglanti"]["hat"]["bagli"])
        self.bant("istasyonda_durdu")
        self.bant("istasyonda_durdu", canli=True)
        self.bant("istasyonda_durdu")
        self.assertEqual(len(self.vt.urunler(5)), 1)
        self.bant("calisiyor")
        self.bant("istasyonda_durdu")
        self.assertEqual(len(self.vt.urunler(5)), 2)

    def test_zaman_asimi(self):
        self.bant("istasyonda_durdu")
        self.an += A.KARAR_SURESI_SN
        with self.assertRaises(KomutHatasi) as h:      # geç kalan karar geçmez
            self.durum.karar({"sonuc": "OK", "guven": 0.9, "urun_id": 1})
        self.assertEqual(h.exception.kod, 409)
        self.bant("karar_zaman_asimi")
        u = self.vt.urunler(1)[0]
        self.assertEqual((u["sonuc"], u["guven"]), ("HATALI", None))

    def test_kart_susarsa_zaman_asimini_sunucu_yazar(self):
        self.bant("istasyonda_durdu")
        self.durum.bakim()
        self.assertIsNone(self.vt.urunler(1)[0]["sonuc"])
        self.an += A.KARAR_SURESI_SN + A.KARAR_YEDEK_PAYI_SN
        self.durum.bakim()
        self.assertEqual(self.vt.urunler(1)[0]["sonuc"], "HATALI")

    def test_hazne_komutu_yalniz_kol_bostayken(self):
        self.kol("mesgul")
        self.tampon("dolu")
        self.assertEqual(self.hazne_komutlari(), [])
        self.kol("hazir")
        self.durum.bakim()
        self.assertEqual(len(self.hazne_komutlari()), 1)
        self.an += A.KOL_YANIT_SN                      # yanıt yok: yinelenir
        self.durum.bakim()
        self.assertEqual(len(self.hazne_komutlari()), 2)

    def test_alarm_kurallari(self):
        self.kol("hazir")
        self.bant("calisiyor")
        self.durum.isle(A.K_ALARM, {"durum": "aktif", "tip": "deprem", "kaynak": "ADXL345", "ivmeG": 0.4})
        self.durum.isle(A.K_ALARM, {"durum": "aktif", "tip": "deprem", "kaynak": "ADXL345", "ivmeG": 0.5})
        self.durum.isle(A.K_ALARM, {"durum": "normal"})   # karttan gelen normal geçmez
        self.assertTrue(self.durum.anlik()["alarm"]["aktif"])
        self.assertEqual(len(self.vt.olaylar(50, "alarm")), 1)
        self.tampon("dolu")
        self.assertEqual(self.hazne_komutlari(), [])
        self.durum.alarm_komutu({"durum": "normal"}, "t")
        self.durum.bakim()
        self.assertEqual(len(self.hazne_komutlari()), 1)

    def test_alarmda_geri_gelen_karta_alarm_yinelenir(self):
        self.bant("calisiyor")
        self.durum.alarm_komutu({"durum": "aktif"}, "t")
        self.bant("alarm_durdu")
        self.assertEqual(len(self.alarmlar()), 1)
        self.an += A.VERI_ESKIME_SN
        self.assertFalse(self.durum.anlik()["baglanti"]["hat"]["bagli"])
        self.bant("durdu", canli=True)
        self.assertEqual(self.alarmlar()[1:], [{"durum": "aktif", "tip": "yangin", "kaynak": "panel"}])
        self.durum.isle(A.K_ODA, {"titresimG": 0.02})
        self.assertEqual(len(self.alarmlar()), 3)
        # Kart alarmı hâlâ uygulamadıysa aralıkla yinelenir
        self.bant("durdu", canli=True)
        self.assertEqual(len(self.alarmlar()), 3)
        self.an += A.ALARM_TEKRAR_SN
        self.bant("durdu", canli=True)
        self.assertEqual(len(self.alarmlar()), 4)

    def test_bozuk_mesaj(self):
        for v in ({}, {"durum": []}, {"durum": "x", "hiz": float("nan")}, {"kol": 3}, {"tip": {}, "durum": "aktif"}):
            for konu in A.KARTTAN_PCYE:
                self.durum.isle(konu, v)
        self.durum.isle(A.K_ODA, {"sicaklik": "sıcak", "nem": 500})
        json.dumps(self.durum.anlik(), allow_nan=False)
        self.assertEqual(self.durum.anlik()["oda"]["sicaklik"], None)

    def test_sim_kendi_basina_uretir(self):
        sim = Sim(lambda k, v: d.isle(k, v), lambda v: d.karar(v), random.Random(1))
        d = Durum(self.vt, sim.gonder, denetim_iste=sim.denetim_iste, sim=True, saat=lambda: sim._t)
        sim._kol_yay()
        sim.adim(0.1)
        d.bant_komutu({"komut": "baslat"}, "t")
        for _ in range(3000):
            sim.adim(0.1)
            d.bakim()
        u = d.anlik()["uretim"]
        self.assertGreater(u["ok"], 5)
        self.assertGreater(u["hatali"], 0)
        self.assertGreaterEqual(u["depoda"], u["ok"] - 2)


class ApiTesti(Ortak):
    @classmethod
    def setUpClass(cls):
        cls.ozet = generate_password_hash(SIFRE)

    def setUp(self):
        super().setUp()
        for ad, rol in (("yon", "yonetici"), ("izl", "izleyici")):
            self.vt.kullanici_kaydet(ad, self.ozet, rol)
        self.app = uygulama_olustur(self.durum, self.vt, self.vt, b"x" * 32)
        self.app.jinja_loader = DictLoader(SABLON)
        self.app.jinja_env.loader = self.app.jinja_loader
        self.i = self.app.test_client()

    def gir(self, ad="yon", sifre=SIFRE, istemci=None):
        i = istemci or self.i
        token = i.get("/giris").text.split("|")[0]
        return i.post("/giris", data={"ad": ad, "sifre": sifre, "csrf_token": token})

    def komut(self, yol, veri, token=None):
        token = token or self.i.get("/api/ben").json["csrf"]
        return self.i.post(f"/api/komut/{yol}", json=veri, headers={"X-CSRF-Token": token})

    def test_giris_ve_cikis(self):
        self.assertEqual(self.i.get("/").headers["Location"], "/giris")
        for yol in ("ben", "durum", "akis", "gecmis", "urunler", "uretim", "olaylar", "kamera/akis"):
            self.assertEqual(self.i.get(f"/api/{yol}").status_code, 401, yol)
        self.assertEqual(self.i.post("/api/komut/bant", json={}).status_code, 401)
        self.assertEqual(self.gir(sifre="yanlis").status_code, 401)
        y = self.gir()
        self.assertEqual(y.status_code, 302)
        self.assertIn("HttpOnly", y.headers["Set-Cookie"])
        self.assertIn("SameSite=Lax", y.headers["Set-Cookie"])
        self.assertEqual(self.i.get("/").text, "panel")
        self.assertEqual(self.i.post("/cikis", json={}).status_code, 403)
        token = self.i.get("/api/ben").json["csrf"]
        self.assertEqual(self.i.post("/cikis", json={}, headers={"X-CSRF-Token": token}).status_code, 200)
        self.assertEqual(self.i.get("/api/ben").status_code, 401)

    def test_giris_csrf_ve_deneme_siniri(self):
        self.assertEqual(self.i.post("/giris", data={"ad": "yon", "sifre": SIFRE}).status_code, 400)
        for _ in range(A.GIRIS_DENEME_SINIRI):
            self.assertEqual(self.gir(sifre="yanlis").status_code, 401)
        self.assertEqual(self.gir().status_code, 429)

    def test_csrf_ve_rol(self):
        self.gir()
        self.bant("durdu")
        self.assertEqual(self.i.post("/api/komut/bant", json={"komut": "baslat"}).status_code, 403)
        self.assertEqual(self.komut("bant", {"komut": "baslat"}, "yanlış").status_code, 403)
        self.assertEqual(self.giden, [])
        self.assertEqual(self.komut("bant", {"komut": "baslat", "hiz": 40}).status_code, 200)
        self.assertEqual(self.giden, [(A.K_BANT_KOMUT, {"komut": "baslat", "hiz": 40})])
        self.i = self.app.test_client()
        self.gir("izl")
        self.assertEqual(self.i.get("/api/durum").status_code, 200)
        self.assertEqual(self.komut("bant", {"komut": "baslat"}).status_code, 403)

    def test_girdi_dogrulama_ve_baglanti(self):
        self.gir()
        self.assertEqual(self.komut("bant", {"komut": "baslat"}).status_code, 503)   # kart yok
        self.bant("durdu")
        for yol, v in (("bant", {}), ("bant", {"komut": "uc"}), ("bant", {"hiz": 101}), ("bant", {"hiz": True}),
                       ("bant", []), ("kol", {}), ("kol", {"hedef": "x"}), ("kol", {"hedef": "hazne", "komut": "basla"}),
                       ("karar", {"sonuc": "belki"}), ("alarm", {"durum": ["aktif"]})):
            self.assertEqual(self.komut(yol, v).status_code, 400, (yol, v))
        self.assertEqual(self.komut("karar", {"sonuc": "OK"}).status_code, 409)
        self.mqtt = False
        self.assertEqual(self.komut("alarm", {"durum": "aktif"}).status_code, 503)
        self.assertEqual(self.i.get("/api/kamera/akis").status_code, 503)

    def test_onceden_karar(self):
        self.gir()
        self.durum.isle(A.K_BANT_DURUM, {"durum": "calisiyor", "canli": True})
        self.assertEqual(self.komut("karar", {"sonuc": "OK", "siradaki": True}).status_code, 200)
        self.durum.isle(A.K_BANT_DURUM, {"durum": "istasyonda_durdu"})
        kararlar = [v for k, v in self.giden if k == A.K_KARAR]
        self.assertEqual([k["sonuc"] for k in kararlar], ["OK"])
        self.durum.isle(A.K_BANT_DURUM, {"durum": "calisiyor"})
        self.durum.isle(A.K_BANT_DURUM, {"durum": "istasyonda_durdu"})   # tek ürüne uygulanır
        self.assertEqual(len([1 for k, _ in self.giden if k == A.K_KARAR]), 1)

    def test_panel_karari(self):
        self.gir()
        self.bant("istasyonda_durdu")
        self.assertEqual(self.komut("karar", {"sonuc": "HATALI"}).status_code, 200)
        self.assertEqual(self.giden[-1][1], {"sonuc": "HATALI", "guven": None, "urun_id": 1, "kaynak": "panel"})
        self.assertEqual(self.komut("karar", {"sonuc": "OK"}).status_code, 409)

    def test_alarmda_409(self):
        self.gir()
        self.kol("hazir")
        self.bant("durdu")
        self.assertEqual(self.komut("alarm", {"durum": "aktif"}).status_code, 200)
        self.assertEqual(self.komut("bant", {"komut": "baslat"}).status_code, 409)
        self.assertEqual(self.komut("kol", {"hedef": "bekleme"}).status_code, 409)
        self.assertEqual(self.komut("bant", {"komut": "durdur"}).status_code, 200)
        self.assertEqual(self.komut("alarm", {"durum": "normal"}).status_code, 200)
        self.assertEqual(self.komut("bant", {"komut": "baslat"}).status_code, 200)

    def test_gecmis_uclari(self):
        self.gir()
        for _ in range(3):
            self.durum.isle(A.K_ODA, {"sicaklik": 23.5, "nem": 60, "titresimG": 0.02})
        self.assertEqual(self.vt._oku("SELECT COUNT(*) n FROM sensor_olcum")[0]["n"], 3)   # saniyede bir
        y = self.i.get("/api/gecmis?tip=sicaklik&dakika=30").json
        self.assertEqual((y["tip"], len(y["noktalar"]), y["noktalar"][0][1]), ("sicaklik", 1, 23.5))
        # Bir günlük veri de 300 noktayı geçmez
        with self.vt._b:
            self.vt._b.execute(
                "WITH RECURSIVE s(i) AS (SELECT 0 UNION ALL SELECT i+5 FROM s WHERE i<86000) "
                "INSERT INTO sensor_olcum (zaman, kaynak, tip, deger) "
                "SELECT strftime('%Y-%m-%dT%H:%M:%S', 'now', 'localtime', '-'||i||' seconds'), 'enerji', 'guc', i FROM s")
        n = self.i.get("/api/gecmis?tip=guc&dakika=1440").json["noktalar"]
        self.assertTrue(250 < len(n) <= A.GECMIS_AZAMI_NOKTA, len(n))
        self.assertEqual([z for z, _ in n], sorted(z for z, _ in n))
        self.assertEqual(self.i.get("/api/gecmis?tip=sifre").status_code, 400)
        self.assertEqual(self.i.get("/api/gecmis?tip=nem&dakika=x").status_code, 400)

        self.bant("istasyonda_durdu")
        self.durum.karar({"sonuc": "OK", "guven": 0.9})
        self.assertEqual(set(self.i.get("/api/urunler").json["urunler"][0]),
                         {"id", "giris_zamani", "sonuc", "guven", "raf_no", "depolama_zamani"})
        d = self.i.get("/api/uretim?saat=12").json["dilimler"]
        self.assertEqual((len(d), sum(x["ok"] for x in d)), (12, 1))
        self.assertRegex(d[-1]["saat"], r"^\d\d:00$")
        o = self.i.get("/api/olaylar?seviye=bilgi").json["olaylar"]
        self.assertEqual(set(o[0]), {"id", "zaman", "seviye", "kaynak", "mesaj"})

    def test_akis(self):
        self.gir()
        y = self.i.get("/api/akis")
        parcalar = iter(y.response)
        self.assertTrue(next(parcalar).decode().startswith("event: durum\ndata: {"))
        self.durum.olay("bilgi", "test", "merhaba")
        self.assertIn("event: olay", next(parcalar).decode())
        y.close()


class AgKurTesti(unittest.TestCase):
    def test_gizli_h_yazilir_ve_geri_okunur(self):
        with tempfile.TemporaryDirectory() as k:
            yol = Path(k) / "alt" / "gizli.h"
            aglar = [("Ev Ağı", 'a"b\\c??/1234', "192.168.1.5"), ("Nokta", "12345678", "")]
            ag_kur.gizli_h_yaz(yol, {"kullanici": "u", "sifre": "p"}, aglar)
            metin = yol.read_text(encoding="utf-8")
            self.assertIn('#define MQTT_USER "u"\n#define MQTT_PASS "p"\n', metin)
            self.assertIn('{"Nokta", "12345678", ""}', metin)
            self.assertEqual(ag_kur.aglari_oku(yol), aglar)
            self.assertEqual(ag_kur.ag_ekle(aglar, "Nokta", "87654321", ""), [aglar[0], ("Nokta", "87654321", "")])
        self.assertEqual(ag_kur.aglari_oku(yol), [])

    def test_ag_dogrulama(self):
        self.assertIsNone(ag_kur.ag_hatasi("a", "", ""))
        for a in (("", "12345678", ""), ("a", "kisa", ""), ("a", "12345678", "999.1.1.1")):
            self.assertIsNotNone(ag_kur.ag_hatasi(*a))


def bekle(kosul, sure=8):
    son = time.monotonic() + sure
    while not kosul() and time.monotonic() < son:
        time.sleep(0.05)
    return kosul()


@unittest.skipUnless((A.MOSQUITTO_KLASORU / "mosquitto.exe").exists(), "Mosquitto kurulu değil")
class AraciTesti(unittest.TestCase):
    """Gerçek Mosquitto'yu geçici klasörde ve boş bir portta çalıştırır."""

    def setUp(self):
        self.klasor = tempfile.TemporaryDirectory()
        self.addCleanup(self.klasor.cleanup)
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        k = Path(self.klasor.name)
        for ad, deger in (("VERI_KLASORU", k), ("MQTT_KIMLIK_DOSYASI", k / "mqtt.json"), ("MQTT_PORT", port),
                          ("MQTT_DINLEME", "127.0.0.1")):   # güvenlik duvarı sorusu çıkmasın
            y = mock.patch.object(A, ad, deger)
            y.start()
            self.addCleanup(y.stop)

    def _dene(self, ad=None, sifre=None):
        sonuc, geldi = [], threading.Event()
        c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
        if ad:
            c.username_pw_set(ad, sifre)
        c.on_connect = lambda _c, _u, _f, neden, _o: (sonuc.append(neden.is_failure), geldi.set())
        c.connect("127.0.0.1", A.MQTT_PORT)
        c.loop_start()
        geldi.wait(5)
        c.disconnect()
        c.loop_stop()
        return "ret" if sonuc and sonuc[0] else "kabul" if sonuc else "yanit yok"

    def test_sifresiz_baglanti_reddedilir(self):
        kimlik = araci.kimlik_hazirla()
        self.assertEqual(araci.kimlik_hazirla(), kimlik)       # varsa korunur
        ozet = (A.VERI_KLASORU / araci.SIFRE_ADI).read_text()
        self.assertNotIn(kimlik["sifre"], ozet)
        a = araci.Araci()
        self.addCleanup(a.dur)
        a.basla()
        self.assertEqual(self._dene(), "ret")
        self.assertEqual(self._dene(kimlik["kullanici"], "yanlis"), "ret")
        self.assertEqual(self._dene(kimlik["kullanici"], kimlik["sifre"]), "kabul")

        gelen, kendi = [], []
        kart = MqttIstemci(kimlik, [A.K_ALARM], lambda k, v: gelen.append(v))
        sunucu = MqttIstemci(kimlik, [A.K_ALARM], lambda k, v: kendi.append(v))
        for c in (kart, sunucu):
            c.basla()
            self.addCleanup(c.dur)
        self.assertTrue(bekle(lambda: kart.bagli and sunucu.bagli))
        time.sleep(0.2)                                          # abonelik otursun
        self.assertTrue(sunucu.yayinla(A.K_ALARM, {"durum": "aktif"}))
        self.assertTrue(bekle(lambda: gelen == [{"durum": "aktif"}]))
        self.assertEqual(kendi, [])                              # kendi yayını geri gelmez
        a.dur()
        self.assertTrue(bekle(lambda: not sunucu.bagli))
        self.assertFalse(sunucu.yayinla(A.K_ALARM, {"durum": "aktif"}))


if __name__ == "__main__":
    unittest.main()
