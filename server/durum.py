"""Hattın anlık durumu ve kuralları. Flask'tan ve MQTT kitaplığından bağımsızdır."""
import logging
import math
import threading
import time
from collections import deque

import ayarlar as A
from veritabani import simdi

log = logging.getLogger("durum")

BANT_DURUMLARI = {"calisiyor", "durdu", "ir_algiladi", "istasyonda_durdu", "cep_dolu_bekliyor",
                  "itici_ileri", "itici_hazir", "karar_zaman_asimi", "alarm_durdu"}
KOL_DURUMLARI = {"kapali", "hazir", "mesgul", "urun_tutuldu", "tamam", "tekrar_deniyor", "ariza", "alarm_durdu"}
KOL_BOSTA = ("hazir", "tamam")
ALARM_ADLARI = {"yangin": "Yangın", "deprem": "Deprem"}
KART_ADLARI = {"hat": "Hat kartı", "oda": "Oda kartı"}
METIN_AZAMI = 120


class KomutHatasi(Exception):
    """Kullanıcıya gösterilebilir hata; kod HTTP durumudur."""

    def __init__(self, kod, mesaj):
        super().__init__(mesaj)
        self.kod, self.mesaj = kod, mesaj


def sayi(v, alt=-math.inf, ust=math.inf):
    """Sonlu ve aralıktaysa sayı, değilse None (bool sayı sayılmaz)."""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    return v if alt <= v <= ust and math.isfinite(v) else None


def _secenek(v, izinli):
    return v if isinstance(v, str) and v in izinli else None


def _metin(v):
    return str(v)[:METIN_AZAMI] if v not in (None, "") else None


class Durum:
    def __init__(self, vt, yayinla, mqtt_bagli=lambda: True, kamera_durumu=None, denetim_iste=None,
                 sim=False, saat=time.monotonic):
        """yayinla(konu, veri) -> bool; denetim_iste(urun_id) kameraya ürün bildirir."""
        self._vt, self._yayinla, self._mqtt_bagli = vt, yayinla, mqtt_bagli
        self._kamera_durumu = kamera_durumu or (lambda: {"acik": False, "model": False})
        self._denetim_iste = denetim_iste or (lambda urun_id: None)
        self._sim, self._saat = sim, saat
        self._kilit = threading.RLock()

        self._bant = {"durum": None, "bant": None, "hiz": None, "ir": None}
        self._tampon = {"durum": None}
        self._kol = {"durum": None, "neden": None}
        self._oda = {"sicaklik": None, "nem": None, "titresimG": None}
        self._enerji = {"gerilim": None, "akim": None, "guc": None}
        self._alarm = {"aktif": False, "tip": None, "kaynak": None, "zaman": None}
        self._alarm_yayin_ani = -math.inf
        self._son_karar = None
        self._kart_ani = {"hat": None, "oda": None}      # son mesajın anı
        self._kart_zamani = {"hat": None, "oda": None}   # aynı anın ISO metni

        self._on_karar = None        # {"sonuc", "an", "kim"}: ürün gelmeden verilen panel kararı
        self._istasyon = None        # {"id", "an", "karar"}: istasyondaki ürün
        self._istasyon_dolu = False
        self._son_ok = vt.son_depolanmamis_ok()   # cebe doğru giden ürün
        self._cepteki = None
        self._koldaki = None
        self._hazne_ani = None       # yanıt beklenen hazne komutunun anı
        self._hedef_goz = None

        self._alan_ani = {}
        self._kayit_ani = {}
        self._onceki_disari = None

        # SSE: sürüm ya da olay numarası artınca bekleyenler uyanır
        self._degisim = threading.Condition()
        self._surum = 0
        self._olay_no = 0
        self._olaylar = deque(maxlen=A.AKIS_OLAY_BELLEK)

        vt.yarim_kalanlari_kapat()
        self._ozeti_yenile()

    # --- SSE ve dışa açık okuma ---
    def degisti(self):
        with self._degisim:
            self._surum += 1
            self._degisim.notify_all()

    def bekle(self, surum, olay_no, sure):
        """Yeni sürüm ya da olay gelene dek bekler: (sürüm, son olay no, yeni olaylar)."""
        with self._degisim:
            self._degisim.wait_for(lambda: self._surum != surum or self._olay_no != olay_no, sure)
            return self._surum, self._olay_no, [o for n, o in self._olaylar if n > olay_no]

    def konum(self):
        with self._degisim:
            return self._surum, self._olay_no

    def olay(self, seviye, kaynak, mesaj):
        satir = self._vt.olay_ekle(seviye, kaynak, mesaj)
        with self._degisim:
            self._olay_no += 1
            self._olaylar.append((self._olay_no, satir))
            self._degisim.notify_all()

    def _bagli(self, kart):
        an = self._kart_ani[kart]
        return self._mqtt_bagli() and an is not None and self._saat() - an < A.VERI_ESKIME_SN

    def anlik(self):
        k = self._kamera_durumu()
        with self._kilit:
            return {
                "zaman": simdi(), "sim": self._sim,
                "baglanti": {"mqtt": self._mqtt_bagli(),
                             **{ad: {"bagli": self._bagli(ad), "son_veri": self._kart_zamani[ad]}
                                for ad in KART_ADLARI}},
                "bant": dict(self._bant), "tampon": dict(self._tampon), "kol": dict(self._kol),
                "oda": dict(self._oda), "enerji": dict(self._enerji), "alarm": dict(self._alarm),
                "uretim": dict(self._uretim), "hazne": list(self._hazne),
                "kamera": {"acik": bool(k.get("acik")), "model": bool(k.get("model")),
                           "son_karar": self._son_karar},
            }

    def _ozeti_yenile(self):
        self._uretim, self._hazne = self._vt.ozet(), self._vt.hazne()

    # --- karttan gelen mesajlar ---
    def isle(self, konu, veri):
        isleyici = {A.K_BANT_DURUM: self._bant_geldi, A.K_TAMPON: self._tampon_geldi,
                    A.K_KOL_DURUM: self._kol_geldi, A.K_ODA: self._oda_geldi,
                    A.K_ENERJI: self._enerji_geldi, A.K_ALARM: self._alarm_geldi}.get(konu)
        if isleyici is None or not isinstance(veri, dict):
            return
        with self._kilit:
            self._kart_goruldu(konu)
            yeni_urun = isleyici(veri)
        if yeni_urun is not None and not self._on_karari_uygula():
            # Kilit dışında: kamera kendi iş parçacığından karar() çağırır.
            try:
                self._denetim_iste(yeni_urun)
            except Exception:
                log.exception("Denetim istenemedi")
        self.degisti()

    def _on_karari_uygula(self):
        with self._kilit:
            on, self._on_karar = self._on_karar, None
        if on is None or self._saat() - on["an"] >= A.ON_KARAR_SURESI_SN:
            return False
        try:
            self.karar({"sonuc": on["sonuc"]}, on["kim"])
        except KomutHatasi:
            return False
        return True

    def _kart_goruldu(self, konu):
        kart = "hat" if konu in A.HAT_KONULARI else "oda" if konu in A.ODA_KONULARI else None
        if kart is None:
            return
        geri_geldi = not self._bagli(kart)
        self._kart_ani[kart], self._kart_zamani[kart] = self._saat(), simdi()
        if geri_geldi and self._alarm["aktif"]:
            self._alarmi_yay()     # kart alarm sırasında yoktu: alarmı bilmiyor

    def _bant_geldi(self, v):
        d = _secenek(v.get("durum"), BANT_DURUMLARI)
        ir = v.get("ir")
        for ad, deger in (("durum", d), ("bant", _secenek(v.get("bant"), ("calisiyor", "durdu"))),
                          ("hiz", sayi(v.get("hiz"), 0, 100)), ("ir", ir if isinstance(ir, bool) else None)):
            if ad in v:
                self._bant[ad] = deger
        if (self._alarm["aktif"] and d not in (None, "alarm_durdu")
                and self._saat() - self._alarm_yayin_ani >= A.ALARM_TEKRAR_SN):
            self._alarmi_yay()     # kısa kopmada alarmı kaçırmış olabilir
        if d in ("calisiyor", "ir_algiladi", "itici_hazir", "karar_zaman_asimi"):
            self._istasyon_dolu = False
        if v.get("canli") is True:
            return None            # yineleme: ürün ya da olay başlatmaz
        if d == "istasyonda_durdu" and not self._istasyon_dolu:
            self._istasyon_dolu = True
            no = self._vt.urun_ac()
            self._istasyon = {"id": no, "an": self._saat(), "karar": False}
            return no
        if d == "karar_zaman_asimi":
            self._zaman_asimi()
        elif d in ("calisiyor", "ir_algiladi", "itici_ileri", "itici_hazir") \
                and self._istasyon and self._istasyon["karar"]:
            self._istasyon = None  # kart kararı uyguladı
        return None

    def _zaman_asimi(self):
        """Kart zaman aşımı dediyse itici hareket etmemiştir: karar yetişmiş sayılmaz."""
        u, self._istasyon = self._istasyon, None
        if u is None:
            return
        self._vt.urun_karar(u["id"], "HATALI", None)
        if self._son_ok == u["id"]:
            self._son_ok = None
        self._ozeti_yenile()
        self.olay("uyari", "denetim", f"Ürün {u['id']}: süresinde karar gelmedi, HATALI sayıldı")

    def _tampon_geldi(self, v):
        d = _secenek(v.get("durum"), ("bos", "dolu"))
        if d is None:
            return
        if d == "dolu" and self._tampon["durum"] != "dolu" and self._son_ok is not None:
            self._cepteki, self._son_ok = self._son_ok, None
        self._tampon["durum"] = d
        self._hazneye_gonder()

    def _kol_geldi(self, v):
        d = _secenek(v.get("durum"), KOL_DURUMLARI)
        if d is None or v.get("kol", "A") != "A":
            return
        onceki, neden = self._kol["durum"], _metin(v.get("neden"))
        self._kol = {"durum": d, "neden": neden}
        goz = v.get("hedefSlot")     # kart 1..4 yollar
        if sayi(goz, 1, len(A.HAZNE_GOZLERI)) is not None and int(goz) == goz:
            self._hedef_goz = A.HAZNE_GOZLERI[int(goz) - 1]
        if d != onceki:
            if d == "tamam" and self._hazne_ani is not None:
                self._depolandi()
            elif d in ("hazir", "kapali", "ariza"):
                self._hazne_ani = self._koldaki = self._hedef_goz = None
            if d == "ariza":
                self.olay("uyari", "kol", "Kol arızası" + (f": {neden}" if neden else ""))
            elif d == "tekrar_deniyor":
                self.olay("uyari", "kol", "Kol ürünü tutamadı, yeniden deniyor")
        self._hazneye_gonder()

    def _depolandi(self):
        no, goz = self._koldaki, self._hedef_goz
        self._hazne_ani = self._koldaki = self._hedef_goz = None
        if no is None:
            self.olay("bilgi", "kol", "Kol hazneye bıraktı (kayıtlı ürün eşleşmedi)")
            return
        if goz is None:   # kart göz bildirmediyse en az dolu göz
            goz = min(self._hazne, key=lambda h: h["adet"])["raf_no"]
        self._vt.urun_depola(no, goz)
        if self._cepteki == no:
            self._cepteki = None
        self._ozeti_yenile()
        self.olay("bilgi", "kol", f"Ürün {no} hazneye kondu ({goz})")

    def _hazneye_gonder(self):
        """Cep dolu ve kol boştaysa hazne komutu. Yanıt gelmezse KOL_YANIT_SN sonra yinelenir."""
        if (self._alarm["aktif"] or self._tampon["durum"] != "dolu" or self._kol["durum"] not in KOL_BOSTA
                or not self._bagli("hat")):
            return
        if self._hazne_ani is not None and self._saat() - self._hazne_ani < A.KOL_YANIT_SN:
            return
        if self._yayinla(A.K_KOL_KOMUT, {"kol": "A", "hedef": "hazne"}):
            self._hazne_ani, self._koldaki = self._saat(), self._cepteki

    def _alanlar(self, hedef, v, sinirlar):
        """Gelen alanları yazar; uzun süredir gelmeyen alan None olur."""
        an, gelen = self._saat(), {}
        for ad, (alt, ust) in sinirlar.items():
            if ad in v:
                hedef[ad] = sayi(v[ad], alt, ust)
                self._alan_ani[ad] = an
                if hedef[ad] is not None:
                    gelen[ad] = hedef[ad]
            elif an - self._alan_ani.get(ad, an) > A.VERI_ESKIME_SN:
                hedef[ad] = None
        return gelen

    def _kaydet(self, kaynak, degerler):
        """Aynı tür ölçüm en çok SENSOR_KAYIT_SN'de bir kez yazılır."""
        an = self._saat()
        yaz = {t: d for t, d in degerler.items()
               if an - self._kayit_ani.get(t, -math.inf) >= A.SENSOR_KAYIT_SN}
        if yaz:
            self._kayit_ani.update(dict.fromkeys(yaz, an))
            self._vt.olcum_ekle(kaynak, yaz)

    def _oda_geldi(self, v):
        g = self._alanlar(self._oda, v, {"sicaklik": (-40, 125), "nem": (0, 100), "titresimG": (0, 100)})
        if "titresimG" in g:
            g["titresim"] = g.pop("titresimG")
        self._kaydet("server", g)

    def _enerji_geldi(self, v):
        self._kaydet("enerji", self._alanlar(
            self._enerji, v, {"gerilim": (-50, 50), "akim": (-20, 20), "guc": (-1000, 1000)}))

    # --- alarm ---
    def _alarm_geldi(self, v):
        # "normal" yalnız panel düğmesiyle olur; karttan gelirse yok sayılır.
        if v.get("durum") == "aktif":
            self._alarm_ac(_secenek(v.get("tip"), ALARM_ADLARI), _metin(v.get("kaynak")), sayi(v.get("ivmeG")))

    def _alarm_ac(self, tip, kaynak, ivme=None, kim=None):
        if self._alarm["aktif"] and self._alarm["tip"] == tip:
            return
        self._alarm = {"aktif": True, "tip": tip, "kaynak": kaynak, "zaman": simdi()}
        self._alarm_yayin_ani = self._saat()
        mesaj = f"{ALARM_ADLARI.get(tip, 'Türü bilinmeyen')} alarmı"
        if ivme is not None:
            mesaj += f" ({ivme:.2f} g)"
        self.olay("alarm", kaynak or "kart", mesaj + (f" ({kim})" if kim else ""))

    def _alarmi_yay(self):
        a = self._alarm
        self._alarm_yayin_ani = self._saat()
        return self._yayinla(A.K_ALARM, {"durum": "aktif", "tip": a["tip"] or "yangin",
                                         "kaynak": a["kaynak"] or "panel"})

    # --- kullanıcı ve kamera komutları ---
    def _mqtt_sart(self):
        if not self._mqtt_bagli():
            raise KomutHatasi(503, "Mesaj sunucusuna (MQTT) bağlantı yok")

    def _hat_sart(self):
        self._mqtt_sart()
        if not self._bagli("hat"):
            raise KomutHatasi(503, "Hat kartı bağlı değil")

    def _gonder(self, konu, veri):
        if not self._yayinla(konu, veri):
            raise KomutHatasi(503, "Komut gönderilemedi")

    def _alarm_yoksa(self):
        if self._alarm["aktif"]:
            raise KomutHatasi(409, "Alarm etkin: önce alarm kapatılmalı")

    def bant_komutu(self, v, kim):
        mesaj = {}
        if "komut" in v:
            mesaj["komut"] = _secenek(v["komut"], ("baslat", "durdur", "sifirla"))
            if mesaj["komut"] is None:
                raise KomutHatasi(400, "Geçersiz bant komutu")
        if "hiz" in v:
            if sayi(v["hiz"], 0, 100) is None:
                raise KomutHatasi(400, "Hız 0 ile 100 arasında olmalı")
            mesaj["hiz"] = round(v["hiz"])
        if not mesaj:
            raise KomutHatasi(400, "Komut ya da hız gerekli")
        with self._kilit:
            if mesaj.get("komut") == "baslat":
                self._alarm_yoksa()
            self._hat_sart()
            self._gonder(A.K_BANT_KOMUT, mesaj)
            self.olay("bilgi", "bant", f"Bant komutu: {', '.join(f'{k}={d}' for k, d in mesaj.items())} ({kim})")

    def kol_komutu(self, v, kim):
        if ("hedef" in v) == ("komut" in v):
            raise KomutHatasi(400, "Hedef ya da komut, yalnız biri gerekli")
        alan, izinli = ("hedef", ("hazne", "bekleme")) if "hedef" in v else ("komut", ("basla", "kapat"))
        deger = _secenek(v[alan], izinli)
        if deger is None:
            raise KomutHatasi(400, f"Geçersiz kol {alan}i" if alan == "hedef" else "Geçersiz kol komutu")
        with self._kilit:
            self._alarm_yoksa()
            self._hat_sart()
            self._gonder(A.K_KOL_KOMUT, {"kol": "A", alan: deger})
            if deger == "hazne" and self._hazne_ani is None:
                self._hazne_ani, self._koldaki = self._saat(), self._cepteki
            self.olay("bilgi", "kol", f"Kol komutu: {deger} ({kim})")

    def karar(self, v, kim=None):
        """Kamera (kim=None) ya da panel kararı. Ürün başına ilk geçerli karar geçer."""
        sonuc, guven = _secenek(v.get("sonuc"), ("OK", "HATALI")), sayi(v.get("guven"), 0, 1)
        kaynak = "panel" if kim else _secenek(v.get("kaynak"), ("yolo", "renk")) or "yolo"
        if sonuc is None:
            raise KomutHatasi(400, "Sonuç OK ya da HATALI olmalı")
        with self._kilit:
            self._alarm_yoksa()
            u = self._istasyon
            if (u is None or u["karar"] or self._saat() - u["an"] >= A.KARAR_SURESI_SN
                    or v.get("urun_id", u["id"]) != u["id"]):
                if not (kim and v.get("siradaki") is True):
                    raise KomutHatasi(409, "Karar bekleyen ürün yok")
                self._hat_sart()
                self._on_karar = {"sonuc": sonuc, "an": self._saat(), "kim": kim}
                self.olay("bilgi", "denetim", f"Sıradaki ürün için karar: {sonuc} ({kim})")
                return
            self._hat_sart()
            self._gonder(A.K_KARAR, {"sonuc": sonuc, "guven": guven, "urun_id": u["id"], "kaynak": kaynak})
            u["karar"] = True
            self._vt.urun_karar(u["id"], sonuc, guven)
            if sonuc == "OK":
                self._son_ok = u["id"]
            self._son_karar = {"sonuc": sonuc, "guven": guven, "kaynak": kaynak, "zaman": simdi()}
            self._ozeti_yenile()
            self.olay("bilgi", "denetim", f"Ürün {u['id']}: {sonuc} ({kim or 'kamera'})")
        self.degisti()

    def alarm_komutu(self, v, kim):
        durum = _secenek(v.get("durum"), ("aktif", "normal"))
        if durum is None:
            raise KomutHatasi(400, "Durum aktif ya da normal olmalı")
        with self._kilit:
            self._mqtt_sart()
            if durum == "aktif":
                self._on_karar = None
                self._gonder(A.K_ALARM, {"durum": "aktif", "tip": "yangin", "kaynak": "panel"})
                self._alarm_ac("yangin", "panel", kim=kim)
            else:
                self._gonder(A.K_ALARM, {"durum": "normal", "kaynak": "panel"})
                if self._alarm["aktif"]:
                    self.olay("bilgi", "panel", f"Alarm kapatıldı ({kim})")
                self._alarm = {"aktif": False, "tip": None, "kaynak": None, "zaman": None}
        self.degisti()

    # --- düzenli bakım ---
    def bakim(self):
        """BAKIM_ARALIK_SN'de bir: susan kartın zaman aşımı, komut yineleme, bağlantı değişimi."""
        k = self._kamera_durumu()
        with self._kilit:
            u = self._istasyon
            if u and not u["karar"] and self._saat() - u["an"] >= A.KARAR_SURESI_SN + A.KARAR_YEDEK_PAYI_SN:
                self._zaman_asimi()
            self._hazneye_gonder()
            disari = {"MQTT": self._mqtt_bagli(), **{KART_ADLARI[ad]: self._bagli(ad) for ad in KART_ADLARI},
                      "Kamera": bool(k.get("acik")), "Görüntü modeli": bool(k.get("model"))}
            onceki, self._onceki_disari = self._onceki_disari, disari
        if onceki is None or onceki == disari:
            return
        for ad, var in disari.items():
            if onceki[ad] != var:
                self.olay("bilgi" if var else "uyari", "baglanti", f"{ad}: {'bağlandı' if var else 'bağlantı yok'}")
        self.degisti()
