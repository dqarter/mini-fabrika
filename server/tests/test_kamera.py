"""Kamera modülü testleri: sahte kamera ve sahte model, donanım gerekmez.

Çalıştırma: py -m unittest server.tests.test_kamera   (ya da discover -s server/tests)
"""
import logging
import os
import sys
import tempfile
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import kamera  # noqa: E402

W, H = 1280, 720


class FakeCap:
    def __init__(self, opened=True, frames=None):
        self.opened, self.left, self.released = opened, frames, False

    def isOpened(self):
        return self.opened

    def read(self):
        if self.left is not None:
            if self.left <= 0:
                return False, None
            self.left -= 1
        return True, np.full((H, W, 3), 90, np.uint8)

    def release(self):
        self.released = True


class Box:
    def __init__(self, cls, conf, cx=0.5):
        self.cls, self.conf = cls, conf
        self.xyxy = np.array([[cx * W - 60, H / 2 - 60, cx * W + 60, H / 2 + 60]])


class FakeModel:
    names = {0: "ok", 1: "hatali"}

    def __init__(self, boxes=(), delay=0.0):
        self.boxes, self.delay, self.calls = list(boxes), delay, 0

    def predict(self, frame, **kw):
        self.calls += 1
        time.sleep(self.delay)
        return [SimpleNamespace(orig_shape=(H, W), boxes=self.boxes)]


def wait(cond, timeout=3.0):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if cond():
            return True
        time.sleep(0.01)
    return False


class KameraTest(unittest.TestCase):
    def setUp(self):
        logging.disable(logging.CRITICAL)
        self.addCleanup(logging.disable, logging.NOTSET)
        for name, value in (("KARAR_SURESI_S", 0.6), ("TEKRAR_S", 0.05), ("OKUMA_ARALIGI_S", 0.01),
                            ("MODEL_KONTROL_S", 0.05), ("KARE_OMRU_S", 0.5)):
            p = mock.patch.object(kamera, name, value)
            p.start()
            self.addCleanup(p.stop)
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "m.pt"
        self.kararlar = []

    def make(self, model=None, cap=FakeCap, start=True):
        if model:
            self.path.write_bytes(b"x")
        k = kamera.Kamera(self.kararlar.append, indeks=0, kamera_ac=lambda i: cap(),
                          model_yukle=lambda p: model, model_yolu=self.path)
        self.addCleanup(k.dur)
        if start:
            k.basla()
        return k

    def ready(self, model, **kw):
        k = self.make(model, **kw)
        self.assertTrue(wait(lambda: k.durum() == {"acik": True, "model": True}))
        return k

    def test_decides_once_per_product(self):
        k = self.ready(FakeModel([Box(0, 0.9)]))
        k.denetim_iste(7)
        self.assertTrue(wait(lambda: self.kararlar))
        k.denetim_iste(7)                       # yinelenen durum mesajı
        time.sleep(0.3)
        self.assertEqual(self.kararlar, [{"sonuc": "OK", "guven": 0.9, "urun_id": 7, "kaynak": "yolo"}])
        k.denetim_iste(8)
        self.assertTrue(wait(lambda: len(self.kararlar) == 2))
        self.assertEqual(self.kararlar[1]["urun_id"], 8)

    def test_faulty_product(self):
        k = self.ready(FakeModel([Box(0, 0.9), Box(1, 0.7)]))
        k.denetim_iste(1)
        self.assertTrue(wait(lambda: self.kararlar))
        self.assertEqual(self.kararlar[0]["sonuc"], "HATALI")

    def test_no_detection_times_out_without_decision(self):
        k = self.ready(FakeModel([]))
        k.denetim_iste(1)
        self.assertTrue(wait(lambda: k._job is None))
        self.assertEqual(self.kararlar, [])

    def test_slow_model_never_decides_late(self):
        k = self.ready(FakeModel([Box(0, 0.9)], delay=0.25))   # üçüncü kare süreyi aşar
        k.denetim_iste(1)
        self.assertTrue(wait(lambda: k._job is None))
        self.assertEqual(self.kararlar, [])

    def test_new_product_replaces_unfinished_one(self):
        k = self.ready(FakeModel([Box(0, 0.9)], delay=0.08))
        k.denetim_iste(1)
        time.sleep(0.1)
        k.denetim_iste(2)
        self.assertTrue(wait(lambda: self.kararlar))
        time.sleep(0.2)
        self.assertEqual([d["urun_id"] for d in self.kararlar], [2])

    def test_idle_runs_no_inference(self):
        model = FakeModel([Box(0, 0.9)])
        self.ready(model)
        calls = model.calls                      # yalnız ısınma
        time.sleep(0.3)
        self.assertEqual((calls, model.calls), (1, 1))

    def test_no_model_gives_image_but_no_decision(self):
        k = self.make()
        self.assertTrue(wait(lambda: k.durum()["acik"]))
        k.denetim_iste(1)
        time.sleep(0.8)
        self.assertEqual(self.kararlar, [])
        self.assertFalse(k.durum()["model"])
        img = cv2.imdecode(np.frombuffer(k.jpeg(), np.uint8), cv2.IMREAD_COLOR)
        self.assertEqual(img.shape[:2], (540, 960))

    def test_model_file_arriving_later_is_loaded(self):
        model = FakeModel([Box(0, 0.9)])
        k = self.make()
        k._load = lambda p: model
        self.path.write_bytes(b"x")
        self.assertTrue(wait(lambda: k.durum()["model"]))

    def test_wrong_classes_rejected(self):
        model = FakeModel([Box(0, 0.9)])
        model.names = {0: "person", 1: "car"}
        k = self.make(model)
        self.assertTrue(wait(lambda: k._model_mtime is not None and k.durum()["acik"]))
        time.sleep(0.1)
        self.assertFalse(k.durum()["model"])

    def test_no_camera(self):
        k = self.make(FakeModel([Box(0, 0.9)]), cap=lambda: FakeCap(opened=False))
        self.assertTrue(wait(lambda: k.durum()["model"]))
        k.denetim_iste(1)
        self.assertTrue(wait(lambda: k._job is None))
        self.assertEqual(k.durum(), {"acik": False, "model": True})
        self.assertIsNone(k.jpeg())
        self.assertEqual(self.kararlar, [])

    def test_reconnects_after_drop(self):
        caps = [FakeCap(frames=3), FakeCap(opened=False), FakeCap()]
        used = []

        def opener():
            used.append(caps[min(len(used), 2)])
            return used[-1]
        k = self.make(cap=opener)
        self.assertTrue(wait(lambda: len(used) >= 3 and k.durum()["acik"]))
        self.assertTrue(used[0].released and used[1].released)

    def test_callback_error_does_not_kill_thread(self):
        k = self.ready(FakeModel([Box(0, 0.9)]))
        k._karar_ver = mock.Mock(side_effect=[RuntimeError("x"), None])
        k.denetim_iste(1)
        self.assertTrue(wait(lambda: k._job is None))
        k.denetim_iste(2)
        self.assertTrue(wait(lambda: k._karar_ver.call_count == 2))

    def test_stop_before_start_and_twice(self):
        k = self.make(start=False)
        k.dur()
        k.basla()
        k.dur()
        k.dur()


if __name__ == "__main__":
    unittest.main()
