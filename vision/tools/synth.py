"""Gerçek kamera yokken boru hattını denemek için sentetik kareler üretir.

Kullanım: py vision/tools/synth.py <hedef_raw_klasörü> [--n 60] [--seed 1]
Bant dokulu bir arka plan üstüne iki renkte döndürülmüş küp çizer; capture.py ile aynı dosya
adı düzenini (bg_/ok_/hatali_ + zaman damgası) kullanır. Yalnızca test içindir; gerçek model
gerçek fotoğraflarla eğitilir.
"""
import argparse
import sys
from datetime import datetime, timedelta
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config as C  # noqa: E402

W, H = C.FRAME_W, C.FRAME_H
COLORS = {"ok": (90, 160, 205), "hatali": (60, 60, 200)}   # BGR: açık ahşap, kırmızı


def background(rng, light):
    base = np.full((H, W, 3), (70, 72, 75), np.float32)
    base += rng.normal(0, 6, (H, W, 1))                       # bant dokusu
    base[:, :, :] += np.linspace(-12, 12, W)[None, :, None]   # yandan ışık
    cv2.rectangle(base, (0, int(H * 0.08)), (W, int(H * 0.12)), (150, 150, 150), -1)   # kılavuz
    cv2.rectangle(base, (0, int(H * 0.88)), (W, int(H * 0.92)), (150, 150, 150), -1)
    return np.clip(base * light, 0, 255)


def draw_cube(img, rng, cls):
    x0, y0, x1, y1 = C.ROI
    s = rng.uniform(0.11, 0.15) * H                           # küp kenarı (piksel)
    cx = rng.uniform(x0 * W + s, x1 * W - s)
    cy = rng.uniform(y0 * H + s, y1 * H - s)
    ang = rng.uniform(0, 90)
    box = cv2.boxPoints(((cx, cy), (s, s), ang)).astype(np.int32)
    shadow = box + np.array([6, 8])
    cv2.fillPoly(img, [shadow], (35, 35, 38))
    col = np.array(COLORS[cls], np.float32) * rng.uniform(0.85, 1.1)
    cv2.fillPoly(img, [box], tuple(float(c) for c in col))
    cv2.polylines(img, [box], True, tuple(float(c) * 0.7 for c in col), 2)
    for _ in range(4):                                        # ahşap damarı
        a, b = box[0], box[1]
        t = rng.uniform(0.15, 0.85)
        p = (a + (box[3] - a) * t).astype(int); q = (b + (box[2] - b) * t).astype(int)
        cv2.line(img, tuple(int(v) for v in p), tuple(int(v) for v in q), tuple(float(c) * 0.88 for c in col), 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--n", type=int, default=60, help="sınıf başına kare")
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    rng = np.random.default_rng(a.seed)
    out = Path(a.out)
    t = datetime(2026, 12, 5, 10, 0, 0) + timedelta(hours=a.seed)
    light = 1.0
    for i in range(a.n * 2):
        if i % 10 == 0:                                       # ara ara ışık değişir, yeni arka plan
            light = rng.uniform(0.9, 1.1)
            (out / "bg").mkdir(parents=True, exist_ok=True)
            cv2.imwrite(str(out / "bg" / f"bg_{t:%Y%m%d_%H%M%S_%f}.jpg"), background(rng, light).astype(np.uint8))
            t += timedelta(seconds=1)
        cls = "ok" if i % 2 == 0 else "hatali"
        img = background(rng, light)
        draw_cube(img, rng, cls)
        img = np.clip(img + rng.normal(0, 3, img.shape), 0, 255).astype(np.uint8)
        (out / cls).mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(out / cls / f"{cls}_{t:%Y%m%d_%H%M%S_%f}.jpg"), img)
        t += timedelta(seconds=1)
    print(f"{a.n * 2} ürün karesi ve arka planlar: {out}")


if __name__ == "__main__":
    main()
