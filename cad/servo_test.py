"""Servo yuvası ve delik tolerans deneme parçası.

Çalıştırma:  py cad/servo_test.py   →  cad/stl/servo_test.stl

Plaka üstten bakışta (sol alt köşe 0,0; sol üst köşe pahlı):
  1. sıra: MG996R yuvası, boşluk 0.2 mm (yanında 2 nokta)
  2. sıra: MG996R yuvası, boşluk 0.4 mm (4 nokta)
  3. sıra: SG90/MG90S yuvası, boşluk 0.3 mm (3 nokta) ve iki M3 somun yuvası (1 ve 2 nokta)
  4. sıra: M3 delikleri, soldan sağa çap 2.5 / 2.8 / 3.1 / 3.4 / 3.7 (en küçüğün yanında 1 nokta)
Servo kulak delikleri ovaldir: kulak aralığı kesin bilinmediği için vida ovalde nereye oturduğu ölçülür.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from manifold3d import CrossSection

from cadlib import box, cyl, hex_prism, slot, union, write_stl
from params import M3, MG996R, MICRO_SERVO

T = 3.0                    # plaka kalınlığı
W, H = 66.0, 90.0          # plaka boyutu
CHAMFER = 6.0              # yön işareti: sol üst köşe pahı
DOT_D, DOT_H, DOT_PITCH = 1.2, 0.6, 1.7
EAR_HOLE_BIG = 3.2         # MG996R kulak deliği (M3 vida geçer)
EAR_HOLE_SMALL = 2.2       # mikro servo kulak deliği
M3_TEST_HOLES = (2.5, 2.8, 3.1, 3.4, 3.7)
NUT_TESTS = (0.3, 0.6)     # somun yuvası: anahtar ağzı + bu değer
NUT_DEPTH = 2.4            # somun yuvası derinliği (üstten)
E = 0.5                    # kesimlerin plakadan taşma payı


def through(z_extra=E):
    return -z_extra, T + z_extra


def dots(x, y, n, axis="y"):
    out = []
    for i in range(n):
        off = (i - (n - 1) / 2) * DOT_PITCH
        dx, dy = (0, off) if axis == "y" else (off, 0)
        out.append(cyl(x + dx, y + dy, T - 0.01, T + DOT_H, DOT_D, 24))
    return out


def servo_cut(cx, cy, spec, fit, ear_d, ears_across):
    z0, z1 = through()
    l, w = spec["body_l"] + fit, spec["body_w"] + fit
    cuts = [box(cx - l / 2, cx + l / 2, cy - w / 2, cy + w / 2, z0, z1)]
    p, r = spec["ear_hole_pitch"] / 2, spec["ear_hole_pitch_range"] / 2
    rows = (cy - ears_across / 2, cy + ears_across / 2) if ears_across else (cy,)
    for y in rows:
        cuts.append(slot(cx - p - r, cx - p + r, y, z0, z1, ear_d))
        cuts.append(slot(cx + p - r, cx + p + r, y, z0, z1, ear_d))
    return cuts


def build():
    outline = [(0, 0), (W, 0), (W, H), (CHAMFER, H), (0, H - CHAMFER)]
    plate = CrossSection([outline]).extrude(T)

    cuts, adds = [], []
    cx = W / 2
    # 1-2. MG996R yuvaları
    for cy, fit, n in ((16, 0.2, 2), (42, 0.4, 4)):
        cuts += servo_cut(cx, cy, MG996R, fit, EAR_HOLE_BIG, MG996R["ear_hole_across"])
        adds += dots(8, cy, n)
    # 3. mikro servo yuvası
    mcx, mcy = 22, 64
    cuts += servo_cut(mcx, mcy, MICRO_SERVO, 0.3, EAR_HOLE_SMALL, 0)
    adds += dots(mcx, 55, 3, axis="x")
    # 3. M3 somun yuvaları (üstten cep + altında M3 geçiş deliği)
    for x, extra, n in ((48, NUT_TESTS[0], 1), (58, NUT_TESTS[1], 2)):
        cuts.append(hex_prism(x, mcy, T - NUT_DEPTH, T + E, M3["nut_flats"] + extra))
        cuts.append(cyl(x, mcy, -E, T + E, 3.4))
        adds += dots(x, 71, n, axis="x")
    # 4. M3 delik dizisi
    for i, d in enumerate(M3_TEST_HOLES):
        cuts.append(cyl(10 + i * 11, 82, -E, T + E, d))
    adds += dots(4, 82, 1)

    return union([plate - union(cuts)] + adds)


if __name__ == "__main__":
    part = build()
    out_dir = os.path.join(os.path.dirname(__file__), "stl")
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, "servo_test.stl")
    n = write_stl(part, path, "servo_test")
    bb = part.bounding_box()
    vol_cm3 = part.volume() / 1000
    print(f"{path}: {n} üçgen, kutu {bb}, hacim {vol_cm3:.2f} cm3, PLA ~{vol_cm3 * 1.24:.1f} g (tam dolu)")
