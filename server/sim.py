"""Donanımsız benzetim (--sim). Süreç içinde çalışır, MQTT'ye hiçbir şey yayınlamaz."""
import queue
import random
import threading

import ayarlar as A


class Sim:
    """İki kartın yerine geçer: gonder() komut alır, mesaj(konu, veri) kart mesajı üretir."""

    def __init__(self, mesaj, karar_ver, rastgele=None):
        self._mesaj, self._karar_ver = mesaj, karar_ver
        self._r = rastgele or random.Random()
        self._komutlar = queue.Queue()
        self._bitti = threading.Event()
        self._t = self._canli_ani = self._sensor_ani = 0.0
        self.alarm = False
        self.hiz, self.calisiyor = A.SIM_VARSAYILAN_HIZ, False
        self.hat, self.hat_bitis = "durdu", 0.0
        self.karar = None
        self.denetim = None                # (an, urun_id)
        self.cep = False
        self.kol, self.kol_bitis = "hazir", 0.0
        self.goz = 0

    def basla(self):
        threading.Thread(target=self._dongu, name="sim", daemon=True).start()

    def dur(self):
        self._bitti.set()

    def gonder(self, konu, veri):
        self._komutlar.put((konu, veri))
        return True

    def denetim_iste(self, urun_id):
        self._komutlar.put(("denetim", urun_id))

    def _dongu(self):
        self._cep_yay()
        self._kol_yay()
        while not self._bitti.wait(A.SIM_ADIM_SN):
            self.adim(A.SIM_ADIM_SN)

    # --- yayın ---
    def _bant_yay(self, canli=False):
        doner = self.hat in ("calisiyor", "ir_algiladi")
        veri = {"durum": self.hat, "bant": "calisiyor" if doner else "durdu", "hiz": self.hiz,
                "ir": self.hat in ("ir_algiladi", "istasyonda_durdu", "cep_dolu_bekliyor")}
        self._mesaj(A.K_BANT_DURUM, {**veri, "canli": True} if canli else veri)

    def _hat_gec(self, durum, sure=0.0):
        self.hat, self.hat_bitis = durum, self._t + sure
        self._bant_yay()

    def _kol_gec(self, durum, sure=0.0):
        self.kol, self.kol_bitis = durum, self._t + sure
        self._kol_yay()

    def _kol_yay(self):
        veri = {"kol": "A", "durum": self.kol}
        if self.kol in ("mesgul", "urun_tutuldu", "tamam"):
            veri["hedefSlot"] = self.goz + 1
        self._mesaj(A.K_KOL_DURUM, veri)

    def _cep_yay(self):
        self._mesaj(A.K_TAMPON, {"durum": "dolu" if self.cep else "bos", "cepIr": self.cep})

    # --- davranış ---
    def _komut(self, konu, v):
        if konu == "denetim":
            if self._r.random() >= A.SIM_KARARSIZ_ORAN:
                self.denetim = (self._t + A.SIM_DENETIM_SN, v)
        elif konu == A.K_ALARM:
            aktif = v["durum"] == "aktif"
            if aktif != self.alarm:
                self.alarm, self.calisiyor, self.karar = aktif, False, None
                self._hat_gec("alarm_durdu" if aktif else "durdu")
                if self.kol != "kapali":
                    self._kol_gec("alarm_durdu" if aktif else "hazir")
        elif self.alarm:
            return
        elif konu == A.K_KARAR:
            self.karar = v["sonuc"]
        elif konu == A.K_BANT_KOMUT:
            self.hiz = v.get("hiz", self.hiz)
            komut = v.get("komut")
            if komut == "baslat" and not self.calisiyor:
                self.calisiyor = True
                self._hat_gec("calisiyor", A.SIM_URUN_ARASI_SN)
            elif komut in ("durdur", "sifirla"):
                self.calisiyor = False
                self._hat_gec("durdu")
            else:
                self._bant_yay(canli=True)
        elif konu == A.K_KOL_KOMUT:
            if v.get("komut") == "kapat":
                self._kol_gec("kapali")
            elif v.get("komut") == "basla":
                self._kol_gec("hazir")
            elif self.kol in ("hazir", "tamam") and v.get("hedef") == "hazne" and self.cep:
                self._kol_gec("mesgul", A.SIM_KOL_ALMA_SN)

    def _hat_adim(self):
        dolu = self._t >= self.hat_bitis
        if self.hat == "calisiyor" and dolu and self.hiz > 0:
            self._hat_gec("ir_algiladi", A.SIM_IR_SN)
        elif self.hat == "ir_algiladi" and dolu:
            self.karar = None
            self._hat_gec("istasyonda_durdu", A.KARAR_SURESI_SN)
        elif self.hat == "istasyonda_durdu":
            if self.karar == "OK" and self.cep:
                self._hat_gec("cep_dolu_bekliyor")
            elif self.karar == "OK":
                self._hat_gec("itici_ileri", A.SIM_ITICI_SN)
            elif self.karar == "HATALI":
                self._hat_gec("calisiyor", A.SIM_URUN_ARASI_SN)
            elif dolu:
                self._hat_gec("karar_zaman_asimi", A.SIM_IR_SN)
        elif self.hat == "cep_dolu_bekliyor" and not self.cep:
            self._hat_gec("itici_ileri", A.SIM_ITICI_SN)
        elif self.hat == "itici_ileri" and dolu:
            self.cep = True
            self._cep_yay()
            self._hat_gec("itici_hazir", A.SIM_IR_SN)
        elif self.hat in ("itici_hazir", "karar_zaman_asimi") and dolu:
            self._hat_gec("calisiyor", A.SIM_URUN_ARASI_SN)

    def _kol_adim(self):
        if self._t < self.kol_bitis:
            return
        if self.kol == "mesgul":
            self.cep = False
            self._kol_gec("urun_tutuldu", A.SIM_KOL_BIRAKMA_SN)
            self._cep_yay()
        elif self.kol == "urun_tutuldu":
            self._kol_gec("tamam")
            self.goz = (self.goz + 1) % len(A.HAZNE_GOZLERI)

    def _sensor_yay(self):
        r = self._r
        doner = self.hat in ("calisiyor", "ir_algiladi")
        volt = round(12.0 + r.uniform(-0.08, 0.08), 2)
        amper = round((0.10 + 0.0016 * self.hiz + r.uniform(-0.01, 0.01)) if doner else 0.0, 3)
        self._mesaj(A.K_ODA, {"sicaklik": round(23.5 + r.uniform(-0.3, 0.3), 1),
                              "nem": round(55 + r.uniform(-1, 1), 1),
                              "titresimG": round(0.02 + r.uniform(0, 0.02), 3)})
        self._mesaj(A.K_ENERJI, {"gerilim": volt, "akim": amper, "guc": round(volt * amper, 2)})

    def adim(self, dt):
        self._t += dt
        while True:
            try:
                self._komut(*self._komutlar.get_nowait())
            except queue.Empty:
                break
        if self.denetim and self._t >= self.denetim[0]:
            no, self.denetim = self.denetim[1], None
            ok = self._r.random() < A.SIM_OK_ORAN
            self._karar_ver({"sonuc": "OK" if ok else "HATALI", "guven": round(self._r.uniform(0.75, 0.98), 2),
                             "urun_id": no, "kaynak": "yolo"})
        if not self.alarm:
            self._hat_adim()
            self._kol_adim()
        if self._t >= self._canli_ani:
            self._canli_ani = self._t + A.SIM_CANLI_SN
            self._bant_yay(canli=True)
        if self._t >= self._sensor_ani:
            self._sensor_ani = self._t + A.SIM_SENSOR_SN
            self._sensor_yay()
