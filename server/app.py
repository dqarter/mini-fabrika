"""Fabrika paneli sunucusu.

    py server/app.py           gerçek maket (Mosquitto + MQTT + kamera)
    py server/app.py --sim     donanımsız benzetim (ayrı veri tabanı, MQTT yok)
"""
import argparse
import functools
import hmac
import json
import logging
import secrets
import socket
import sys
import threading
import time
from datetime import timedelta

from flask import Flask, Response, abort, g, jsonify, redirect, render_template, request, session, url_for
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

import ayarlar as A
from durum import Durum, KomutHatasi
from veritabani import Veritabani

log = logging.getLogger("app")
GECMIS_TIPLERI = ("sicaklik", "nem", "titresim", "gerilim", "akim", "guc")
SEVIYELER = ("bilgi", "uyari", "alarm")
HATA_METNI = {400: "Geçersiz istek", 401: "Giriş gerekli", 403: "Yetki yok", 404: "Bulunamadı",
              405: "Yöntem desteklenmiyor", 413: "İstek çok büyük"}


class DenemeSiniri:
    """Aynı ad + adres için art arda hatalı girişten sonra kısa süre bekletir."""

    def __init__(self, saat=time.monotonic):
        self._saat, self._kilit, self._kayit = saat, threading.Lock(), {}

    def izinli(self, anahtar):
        with self._kilit:
            adet, an = self._kayit.get(anahtar, (0, 0))
            if adet >= A.GIRIS_DENEME_SINIRI and self._saat() - an >= A.GIRIS_BEKLEME_SN:
                del self._kayit[anahtar]
                return True
            return adet < A.GIRIS_DENEME_SINIRI

    def hatali(self, anahtar):
        with self._kilit:
            if len(self._kayit) >= A.AZAMI_DENEME_KAYDI:
                self._kayit.pop(next(iter(self._kayit)))
            self._kayit[anahtar] = (self._kayit.get(anahtar, (0, 0))[0] + 1, self._saat())

    def basarili(self, anahtar):
        with self._kilit:
            self._kayit.pop(anahtar, None)


def _sse(olay, veri):
    return f"event: {olay}\ndata: {json.dumps(veri, ensure_ascii=False)}\n\n"


def durum_akisi(durum):
    """SSE metni üretir: değişince durum (en çok saniyede 4), olaylar, arada yorum satırı."""
    surum, olay_no = durum.konum()
    gonderilen = surum
    yield _sse("durum", durum.anlik())
    son_durum = son_yazi = time.monotonic()
    while True:
        an = time.monotonic()
        if surum != gonderilen:      # bekleyen değişiklik var: hız sınırı dolunca gönder
            sure = son_durum + A.AKIS_ENAZ_ARALIK_SN - an
        else:
            sure = son_yazi + A.AKIS_YORUM_SN - an
        surum, olay_no, olaylar = durum.bekle(surum, olay_no, max(0, sure))
        for o in olaylar:
            yield _sse("olay", o)
            son_yazi = time.monotonic()
        an = time.monotonic()
        if surum != gonderilen and an - son_durum >= A.AKIS_ENAZ_ARALIK_SN:
            gonderilen, son_durum, son_yazi = surum, an, an
            yield _sse("durum", durum.anlik())
        elif an - son_yazi >= A.AKIS_YORUM_SN:
            son_yazi = an
            yield ": canli\n\n"


def uygulama_olustur(durum, vt, kullanicilar, gizli_anahtar, kamera=None, sim=False):
    app = Flask(__name__)
    app.config.update(SECRET_KEY=gizli_anahtar, SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax",
                      PERMANENT_SESSION_LIFETIME=timedelta(hours=A.OTURUM_SAAT),
                      MAX_CONTENT_LENGTH=A.AZAMI_ISTEK_BAYT, TRUSTED_HOSTS=A.IZINLI_HOSTLAR)
    app.json.ensure_ascii = False
    app.json.sort_keys = False
    sinir = DenemeSiniri()
    bos_ozet = generate_password_hash(secrets.token_hex())   # ad yoksa da aynı süre geçsin

    # --- yardımcılar ---
    def kullanici():
        if "kullanici" not in g:
            no = session.get("kullanici_id")
            g.kullanici = kullanicilar.kullanici_no(no) if no is not None else None
        return g.kullanici

    def csrf():
        return session.setdefault("csrf", secrets.token_urlsafe(32))

    def csrf_gecerli(gelen):
        beklenen = session.get("csrf")
        return bool(gelen and beklenen) and hmac.compare_digest(gelen.encode(), beklenen.encode())

    def csrf_sart(gelen):
        if not csrf_gecerli(gelen):
            raise KomutHatasi(403, "Güvenlik anahtarı geçersiz, sayfayı yenileyin")

    def giris_ister(f):
        @functools.wraps(f)
        def sarili(*a, **k):
            if not kullanici():
                abort(401)
            return f(*a, **k)
        return sarili

    def komut(yol, islev):
        @giris_ister
        def gorunum():
            if kullanici()["rol"] != "yonetici":
                raise KomutHatasi(403, "Bu işlem için yönetici yetkisi gerekir")
            csrf_sart(request.headers.get("X-CSRF-Token"))
            veri = request.get_json(silent=True)
            if not isinstance(veri, dict):
                raise KomutHatasi(400, "JSON gövdesi gerekli")
            islev(veri, kullanici()["ad"])
            return jsonify(tamam=True)
        app.add_url_rule(f"/api/komut/{yol}", f"komut_{yol}", gorunum, methods=["POST"])

    def sayi_parametresi(ad, varsayilan, azami):
        try:
            deger = int(request.args.get(ad, varsayilan))
        except ValueError:
            deger = 0
        if not 1 <= deger <= azami:
            raise KomutHatasi(400, f"{ad} 1 ile {azami} arasında olmalı")
        return deger

    @app.errorhandler(KomutHatasi)
    def komut_hatasi(e):
        return jsonify(hata=e.mesaj), e.kod

    @app.errorhandler(HTTPException)
    def http_hatasi(e):
        if e.code is None or e.code < 400:   # yönlendirme
            return e
        return jsonify(hata=HATA_METNI.get(e.code, "Sunucu hatası")), e.code

    @app.errorhandler(Exception)
    def beklenmeyen(e):
        log.error("Beklenmeyen hata", exc_info=e)   # ayrıntı yalnız günlükte
        return jsonify(hata="Sunucu hatası"), 500

    @app.after_request
    def basliklar(y):
        y.headers["X-Content-Type-Options"] = "nosniff"
        y.headers["X-Frame-Options"] = "DENY"
        y.headers["Referrer-Policy"] = "same-origin"
        y.headers["Cache-Control"] = "no-cache" if request.endpoint == "static" else "no-store"
        return y

    # --- sayfalar ---
    def giris_sayfasi(hata=None, kod=200):
        return render_template("giris.html", hata=hata, csrf_token=csrf()), kod

    @app.get("/giris")
    def giris():
        return redirect(url_for("panel")) if kullanici() else giris_sayfasi()

    @app.post("/giris")
    def giris_yap():
        if not csrf_gecerli(request.form.get("csrf_token")):
            return giris_sayfasi("Oturum süresi doldu, yeniden deneyin", 400)
        ad, sifre = request.form.get("ad", "").strip()[:A.AZAMI_AD], request.form.get("sifre", "")
        anahtar = (request.remote_addr, ad)
        if not sinir.izinli(anahtar):
            return giris_sayfasi(f"Çok fazla hatalı deneme. {A.GIRIS_BEKLEME_SN} saniye bekleyin", 429)
        k = kullanicilar.kullanici(ad)
        if not check_password_hash(k["sifre_hash"] if k else bos_ozet, sifre) or not k:
            sinir.hatali(anahtar)
            # Ad yazılmaz: kullanıcı yanlışlıkla şifresini ad alanına girmiş olabilir.
            durum.olay("uyari", "giris", "Başarısız giriş denemesi")
            return giris_sayfasi("Kullanıcı adı ya da şifre hatalı", 401)
        sinir.basarili(anahtar)
        session.clear()
        session.permanent = True
        session["kullanici_id"] = k["id"]
        csrf()
        durum.olay("bilgi", "giris", f"Giriş yapıldı ({k['ad']})")
        return redirect(url_for("panel"))

    @app.post("/cikis")
    def cikis():
        baslik = request.headers.get("X-CSRF-Token")
        csrf_sart(baslik or request.form.get("csrf_token"))
        session.clear()
        return jsonify(tamam=True) if baslik else redirect(url_for("giris"))

    @app.get("/")
    def panel():
        return render_template("panel.html", sim=sim) if kullanici() else redirect(url_for("giris"))

    # --- okuma ---
    @app.get("/api/ben")
    @giris_ister
    def ben():
        return jsonify(ad=kullanici()["ad"], rol=kullanici()["rol"], csrf=csrf(), sim=sim)

    @app.get("/api/durum")
    @giris_ister
    def anlik():
        return jsonify(durum.anlik())

    @app.get("/api/akis")
    @giris_ister
    def akis():
        return Response(durum_akisi(durum), mimetype="text/event-stream")

    @app.get("/api/gecmis")
    @giris_ister
    def gecmis():
        tip = request.args.get("tip")
        if tip not in GECMIS_TIPLERI:
            raise KomutHatasi(400, "Geçersiz ölçüm tipi")
        return jsonify(tip=tip, noktalar=vt.gecmis(tip, sayi_parametresi("dakika", 30, A.GECMIS_AZAMI_DAKIKA)))

    @app.get("/api/urunler")
    @giris_ister
    def urunler():
        return jsonify(urunler=vt.urunler(sayi_parametresi("limit", 50, A.URUN_AZAMI)))

    @app.get("/api/uretim")
    @giris_ister
    def uretim():
        return jsonify(dilimler=vt.uretim(sayi_parametresi("saat", 12, A.URETIM_AZAMI_SAAT)))

    @app.get("/api/olaylar")
    @giris_ister
    def olaylar():
        seviye = request.args.get("seviye") or None
        if seviye and seviye not in SEVIYELER:
            raise KomutHatasi(400, "Geçersiz seviye")
        return jsonify(olaylar=vt.olaylar(sayi_parametresi("limit", 100, A.OLAY_AZAMI), seviye))

    @app.get("/api/kamera/akis")
    @giris_ister
    def kamera_akisi():
        ilk = kamera.jpeg() if kamera else None
        if ilk is None:
            raise KomutHatasi(503, "Kamera kapalı")

        def uret():
            kare, son = ilk, time.monotonic()
            while time.monotonic() - son < A.KAMERA_KESINTI_SN:
                if kare:
                    son = time.monotonic()
                    yield (b"--kare\r\nContent-Type: image/jpeg\r\nContent-Length: "
                           + str(len(kare)).encode() + b"\r\n\r\n" + kare + b"\r\n")
                time.sleep(A.KAMERA_KARE_SN)
                kare = kamera.jpeg()
        return Response(uret(), mimetype="multipart/x-mixed-replace; boundary=kare")

    # --- komutlar ---
    komut("bant", durum.bant_komutu)
    komut("kol", durum.kol_komutu)
    komut("karar", lambda v, kim: durum.karar({"sonuc": v.get("sonuc"), "siradaki": v.get("siradaki")}, kim))
    komut("alarm", durum.alarm_komutu)
    return app


def gizli_anahtar_oku():
    """Oturum anahtarı ilk çalışmada rastgele üretilir."""
    yol = A.GIZLI_ANAHTAR_DOSYASI
    try:
        with open(yol, "xb") as f:
            f.write(secrets.token_bytes(A.GIZLI_ANAHTAR_BAYT))
    except FileExistsError:
        pass
    anahtar = yol.read_bytes()
    if len(anahtar) < A.GIZLI_ANAHTAR_BAYT:
        sys.exit(f"Oturum anahtarı bozuk, dosyayı silip yeniden başlatın: {yol}")
    return anahtar


def _kamera_kur(karar_ver):
    """kamera.py yoksa ya da açılamazsa sistem kamerasız sürer."""
    try:
        from kamera import Kamera
        k = Kamera(karar_ver)
        k.basla()
        return k
    except Exception as e:
        log.warning("Kamera kapalı: %s: %s", type(e).__name__, e)
        return None


def _port_dolu(port):
    with socket.socket() as s:
        s.settimeout(1)
        return s.connect_ex((A.WEB_ADRES, port)) == 0


def main():
    p = argparse.ArgumentParser(description="Fabrika paneli sunucusu")
    p.add_argument("--sim", action="store_true", help="donanımsız benzetim")
    p.add_argument("--port", type=int, default=A.WEB_PORT)
    a = p.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
    logging.getLogger("werkzeug").setLevel(logging.WARNING)
    # Windows aynı porta iki sunucuya izin verir; iki sunucu aynı ürüne iki kayıt açardı.
    if _port_dolu(a.port):
        sys.exit(f"{a.port} portunda zaten bir sunucu çalışıyor.")

    A.VERI_KLASORU.mkdir(parents=True, exist_ok=True)
    kullanicilar = Veritabani(A.VERITABANI)
    vt = Veritabani(A.SIM_VERITABANI) if a.sim else kullanicilar

    def karar_ver(veri):
        try:
            durum.karar(veri)
        except KomutHatasi as e:
            log.info("Kamera kararı kullanılmadı: %s", e.mesaj)

    araci = kamera = None
    if a.sim:
        from sim import Sim
        baglanti = Sim(lambda konu, veri: durum.isle(konu, veri), karar_ver)
        durum = Durum(vt, baglanti.gonder, denetim_iste=baglanti.denetim_iste, sim=True)
    else:
        from araci import Araci, kimlik_hazirla
        from mqtt_istemci import MqttIstemci
        try:
            kimlik = kimlik_hazirla()
        except Exception as e:
            sys.exit(f"MQTT kimliği hazırlanamadı ({type(e).__name__}). Mosquitto kurulu mu: {A.MOSQUITTO_KLASORU}")
        baglanti = MqttIstemci(kimlik, A.KARTTAN_PCYE, lambda k, v: durum.isle(k, v), lambda: durum.degisti())
        durum = Durum(vt, baglanti.yayinla, lambda: baglanti.bagli,
                      kamera_durumu=lambda: kamera.durum() if kamera else {"acik": False, "model": False},
                      denetim_iste=lambda no: kamera.denetim_iste(no) if kamera else None)
        araci = Araci()

    app = uygulama_olustur(durum, vt, kullanicilar, gizli_anahtar_oku(), sim=a.sim,
                           kamera=None if a.sim else (kamera := _kamera_kur(karar_ver)))
    bitti = threading.Event()

    def bakim():
        while not bitti.wait(A.BAKIM_ARALIK_SN):
            try:
                if araci:
                    araci.bakim()
                durum.bakim()
            except Exception:
                log.exception("Bakım hatası")

    calisanlar = [c for c in (baglanti, kamera, araci) if c]
    try:
        if araci:
            araci.basla()
        baglanti.basla()
        threading.Thread(target=bakim, name="bakim", daemon=True).start()
        print(f"Panel: http://{A.WEB_ADRES}:{a.port}" + ("  (SİMÜLASYON)" if a.sim else ""), flush=True)
        app.run(A.WEB_ADRES, a.port, debug=False, threaded=True, use_reloader=False)
    except KeyboardInterrupt:
        pass
    finally:
        bitti.set()
        for c in calisanlar:
            try:
                c.dur()
            except Exception:
                log.exception("Kapatma hatası")


if __name__ == "__main__":
    main()
