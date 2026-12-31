"""Webcam ile veri seti fotoğrafı çeker.

Kullanım: py vision/capture.py [--camera 0]

Tuşlar (önizleme penceresi seçiliyken):
  b  arka plan karesi (bant boş, ürün yok). Işık veya kamera değişince yeniden çekin.
  o  sağlam (OK) ürün karesi
  h  hatalı ürün karesi
  a  otomatik çekim aç/kapa (son seçilen sınıfla, her AUTO_INTERVAL_S saniyede bir)
  q  çıkış

Öneri: her sınıf için 100-200 kare. Ürünü her karede biraz kaydırın ve çevirin,
ilgi alanının (yeşil çerçeve) farklı yerlerine koyun. Arada birkaç arka plan karesi alın.
"""
import argparse
import time
from datetime import datetime

import cv2

import config as C

KEYS = {ord("b"): "bg", ord("o"): "ok", ord("h"): "hatali"}


def roi_px(w, h):
    x0, y0, x1, y1 = C.ROI
    return int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)


def save(frame, cls):
    d = C.RAW / cls
    d.mkdir(parents=True, exist_ok=True)
    p = d / f"{cls}_{datetime.now():%Y%m%d_%H%M%S_%f}.jpg"
    cv2.imwrite(str(p), frame, [cv2.IMWRITE_JPEG_QUALITY, C.JPEG_QUALITY])
    return p


def counts():
    return {c: len(list((C.RAW / c).glob("*.jpg"))) if (C.RAW / c).exists() else 0 for c in ("bg", "ok", "hatali")}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--camera", type=int, default=C.CAMERA_INDEX)
    a = ap.parse_args()
    cap = cv2.VideoCapture(a.camera, cv2.CAP_DSHOW)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, C.FRAME_W)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, C.FRAME_H)
    if not cap.isOpened():
        raise SystemExit(f"Kamera açılamadı (indeks {a.camera}). --camera 1 deneyin.")
    C.CAMERA_FILE.parent.mkdir(parents=True, exist_ok=True)
    C.CAMERA_FILE.write_text(str(a.camera), encoding="utf-8")   # detect.py ve sunucu aynı kamerayı açsın
    last_cls, auto, last_t = "ok", False, 0.0
    n = counts()
    while True:
        ok, frame = cap.read()
        if not ok:
            print("Kare okunamadı"); break
        h, w = frame.shape[:2]
        view = frame.copy()
        x0, y0, x1, y1 = roi_px(w, h)
        cv2.rectangle(view, (x0, y0), (x1, y1), (0, 200, 0), 2)
        txt = f"bg {n['bg']}  ok {n['ok']}  hatali {n['hatali']}  |  sinif: {last_cls}  oto: {'ACIK' if auto else 'kapali'}"
        cv2.putText(view, txt, (10, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 4)
        cv2.putText(view, txt, (10, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 1)
        cv2.imshow("veri toplama (b/o/h/a/q)", view)
        k = cv2.waitKey(1) & 0xFF
        if k == ord("q"):
            break
        if k in KEYS:
            cls = KEYS[k]
            save(frame, cls)
            if cls != "bg":
                last_cls = cls
            n = counts()
        elif k == ord("a"):
            auto = not auto
        if auto and time.time() - last_t >= C.AUTO_INTERVAL_S:
            save(frame, last_cls); last_t = time.time(); n = counts()
    cap.release()
    cv2.destroyAllWindows()
    print("Toplam:", counts())


if __name__ == "__main__":
    main()
