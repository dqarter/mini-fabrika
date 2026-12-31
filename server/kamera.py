"""Webcam görüntüsü ve YOLO denetimi (arayüz: SOZLESME.md, "Python modül arayüzleri").

İki iş parçacığı vardır:
  okuyucu  webcam'i okur; kamera yoksa ya da koparsa TEKRAR_S aralıkla yeniden dener.
  denetçi  modeli arka planda yükler ve yalnız denetim istenince çıkarım yapar, boşta uyur.

Karar kuralı vision/decision.py içindedir. Model yoksa vision/renk.py kuralı kullanılır (kaynak "renk").
Kamerayı aynı anda tek program açabilir: capture.py çalışırken sunucu kapalı olmalıdır.
"""
import importlib
import logging
import os
import sys
import threading
import time
from pathlib import Path

import cv2

# ultralytics çalışırken paket kurmasın, internete çıkmasın.
os.environ.setdefault("YOLO_AUTOINSTALL", "false")
os.environ.setdefault("YOLO_OFFLINE", "true")

log = logging.getLogger("kamera")

VISION = Path(__file__).resolve().parents[1] / "vision"
_NAMES = ("config", "decision", "detect", "renk")


def _load_vision():
    """vision modüllerini yükler; sunucunun olası `config` modülüyle ad çakışmasını önler."""
    saved = {n: sys.modules.pop(n) for n in _NAMES if n in sys.modules}
    sys.path.insert(0, str(VISION))
    try:
        return [importlib.import_module(n) for n in _NAMES]
    finally:
        sys.path.remove(str(VISION))
        for n in _NAMES:
            sys.modules.pop(n, None)
        sys.modules.update(saved)


C, decision, detect, renk = _load_vision()

KARAR_SURESI_S = 4.0        # kart 5 sn bekler; bu süreyi aşan karar gönderilmez
TEKRAR_S = 3.0              # kamera yeniden deneme aralığı
OKUMA_ARALIGI_S = 1 / 15    # en çok 15 kare/sn
HATA_SINIRI = 10            # art arda bu kadar boş okumada kamera kopmuş sayılır
KARE_OMRU_S = 2.0           # bundan eski kare canlıymış gibi gösterilmez
KUTU_OMRU_S = 2.0           # tespit kutuları bu kadar süre çizili kalır
MODEL_KONTROL_S = 3.0       # model dosyası bu aralıkla yoklanır (yeni eğitim sunucuyu kapatmadan alınır)
JPEG_GENISLIK = 960
JPEG_KALITE = 75


def _open_camera(index):
    cap = cv2.VideoCapture(index, cv2.CAP_DSHOW)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, C.FRAME_W)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, C.FRAME_H)
    return cap


def _load_model(path):
    from ultralytics import YOLO   # ağır import (birkaç saniye), denetçi iş parçacığında
    return YOLO(str(path))


class Kamera:
    def __init__(self, karar_ver, indeks=None, kamera_ac=_open_camera, model_yukle=_load_model,
                 model_yolu=None, renk_kurali=True):
        self._karar_ver = karar_ver
        self._index = C.CAMERA_INDEX if indeks is None else indeks
        self._open = kamera_ac
        self._renk = renk_kurali
        self._load = model_yukle
        self._model_path = Path(model_yolu or C.MODEL_OUT)
        self._cond = threading.Condition()     # aşağıdaki alanları korur
        self._stop = threading.Event()
        self._threads = []
        self._frame, self._seq, self._frame_t = None, 0, 0.0
        self._model, self._model_mtime = None, None
        self._job = None                       # (urun_id, son_an, istek_anındaki_kare_no)
        self._last_id = None
        self._dets, self._sonuc, self._dets_t = [], None, 0.0
        self._jpeg_lock = threading.Lock()
        self._jpeg, self._jpeg_seq = None, -1

    # --- dış arayüz ---

    def basla(self):
        if self._threads:
            return
        self._stop.clear()
        self._threads = [threading.Thread(target=f, name=n, daemon=True)
                         for f, n in ((self._read_loop, "kamera-okuyucu"), (self._inspect_loop, "kamera-denetci"))]
        for t in self._threads:
            t.start()

    def dur(self):
        self._stop.set()
        with self._cond:
            self._cond.notify_all()
        for t in self._threads:
            t.join(timeout=3)
        self._threads = []

    def durum(self):
        with self._cond:
            return {"acik": self._fresh(), "model": self._model is not None}

    def jpeg(self):
        """Son kare (tespit kutularıyla). Kamera yoksa ya da görüntü eskiyse None."""
        with self._jpeg_lock:                  # birden çok izleyici aynı kareyi bir kez kodlar
            with self._cond:
                if not self._fresh():
                    return None
                frame, seq = self._frame, self._seq
                show = time.monotonic() - self._dets_t < KUTU_OMRU_S
                dets, sonuc = (self._dets, self._sonuc) if show else ([], None)
            if seq != self._jpeg_seq:
                h, w = frame.shape[:2]
                scale = min(1.0, JPEG_GENISLIK / w)
                img = cv2.resize(frame, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA)
                ok, buf = cv2.imencode(".jpg", detect.draw(img, dets, sonuc),
                                       [cv2.IMWRITE_JPEG_QUALITY, JPEG_KALITE])
                if not ok:
                    return None
                self._jpeg, self._jpeg_seq = buf.tobytes(), seq
            return self._jpeg

    def denetim_iste(self, urun_id):
        """İstasyona ürün geldi. Aynı ürün için yinelenen istek yok sayılır."""
        with self._cond:
            if urun_id is not None and urun_id == self._last_id:
                return
            self._last_id = urun_id
            self._job = (urun_id, time.monotonic() + KARAR_SURESI_S, self._seq)
            self._cond.notify_all()

    # --- iş parçacıkları ---

    def _fresh(self):
        return self._frame is not None and time.monotonic() - self._frame_t < KARE_OMRU_S

    def _read_loop(self):
        warned = False
        while not self._stop.is_set():
            cap = None
            try:
                cap = self._open(self._index)
                if cap.isOpened():
                    log.info("Kamera %s açıldı", self._index)
                    warned = False
                    self._read_frames(cap)
                    if not self._stop.is_set():
                        log.warning("Kamera koptu, yeniden denenecek")
                elif not warned:
                    log.warning("Kamera %s açılamadı, %s sn'de bir denenecek", self._index, TEKRAR_S)
                    warned = True
            except Exception:
                log.exception("Kamera hatası")
            finally:
                if cap is not None:
                    cap.release()
                with self._cond:
                    self._frame = None
            self._stop.wait(TEKRAR_S)

    def _read_frames(self, cap):
        failures = 0
        while not self._stop.is_set() and failures < HATA_SINIRI:
            t0 = time.monotonic()
            ok, frame = cap.read()
            if ok and frame is not None:
                failures = 0
                with self._cond:
                    self._frame, self._frame_t = frame, time.monotonic()
                    self._seq += 1
                    self._cond.notify_all()
            else:
                failures += 1
            self._stop.wait(max(0.0, OKUMA_ARALIGI_S - (time.monotonic() - t0)))

    def _inspect_loop(self):
        while not self._stop.is_set():
            self._refresh_model()
            with self._cond:
                if self._job is None and not self._stop.is_set():
                    self._cond.wait_for(lambda: self._job is not None or self._stop.is_set(), MODEL_KONTROL_S)
                job = self._job
            if job is None or self._stop.is_set():
                continue
            try:
                self._inspect(job)
            except Exception:
                log.exception("Denetim hatası, ürün %s için karar yok", job[0])
            finally:
                with self._cond:
                    if self._job is job:       # bu sırada yeni ürün gelmediyse
                        self._job = None

    def _refresh_model(self):
        """Model dosyası ilk kez geldiyse ya da değiştiyse yükler."""
        try:
            mtime = self._model_path.stat().st_mtime_ns
        except OSError:
            mtime = None
        if mtime == self._model_mtime:
            return
        self._model_mtime = mtime              # bozuk dosya her turda yeniden denenmez
        model = None
        if mtime is not None:
            try:
                model = self._load(self._model_path)
                names = [model.names[i] for i in range(len(model.names))]
                if names != C.CLASSES:
                    raise ValueError(f"model sınıfları {names}, beklenen {C.CLASSES}")
                import numpy as np             # ilk çıkarım yavaştır, ürün beklerken yapılmasın
                model.predict(np.zeros((C.FRAME_H, C.FRAME_W, 3), np.uint8), conf=C.CONF_MIN, verbose=False)
                log.info("Model yüklendi: %s", self._model_path)
            except Exception:
                log.exception("Model yüklenemedi: %s", self._model_path)
                model = None
        with self._cond:
            self._model = model

    def _inspect(self, job):
        urun_id, deadline, seq = job
        model = self._model
        if model is None and not self._renk:
            log.info("Model yok, ürün %s için karar üretilmedi", urun_id)
            return
        stab = decision.Stabilizer()

        def ready():
            return self._stop.is_set() or self._job is not job or (self._frame is not None and self._seq > seq)

        while True:
            with self._cond:
                got = self._cond.wait_for(ready, max(0.0, deadline - time.monotonic()))
                if self._stop.is_set() or self._job is not job:
                    return
                if not got or time.monotonic() >= deadline:
                    break
                frame, seq = self._frame, self._seq
            if model is None:
                dets, guven = [], 0.0
                sonuc, oran, _ = renk.incele(frame)
            else:
                dets = detect.to_dets(model.predict(frame, conf=C.CONF_MIN, verbose=False)[0])
                sonuc, guven = decision.frame_decision(dets)
            out = stab.push(sonuc, guven)
            with self._cond:
                self._dets, self._sonuc, self._dets_t = dets, out and out["sonuc"], time.monotonic()
                if self._job is not job:
                    return
            if time.monotonic() >= deadline:
                break
            if out:
                if model is None:              # kuralın güven skoru yoktur, uydurulmaz
                    log.info("Renk kuralı: ürün %s %s, beyaz payı %.3f", urun_id, out["sonuc"], oran)
                    out["guven"] = None
                self._karar_ver({**out, "urun_id": urun_id, "kaynak": "yolo" if model is not None else "renk"})
                return
        log.warning("Ürün %s için %.0f sn içinde karar çıkmadı", urun_id, KARAR_SURESI_S)
