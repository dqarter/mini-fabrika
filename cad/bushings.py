"""Rulman ve bilye yerine basılan parçalar: 624ZZ (bant makaraları) ve 606ZZ (kol tablası) için burç,
kol tablasının 6 mm bilyeleri için tek parça bilye halkası.

Çalıştırma:  py cad/bushings.py  →  cad/stl/burc/*.stl

Burç, rulmanın dış ölçüsündedir; makaradaki ve kol tabanındaki rulman yuvasına aynen girer, makaralar
yeniden basılmaz. Mil (M4 saplama / M6 vida) burcun içinde döner.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

import math

from manifold3d import CrossSection, Manifold

from cadlib import union, write_stl
from params import BALL_RING, BEARING_606, BEARING_624, BUSHING, SEGMENTS

OUT = os.path.join(os.path.dirname(__file__), "stl", "burc")


def bushing(b):
    r = (b["od"] + BUSHING["od_extra"]) / 2
    c, h = BUSHING["chamfer"], b["w"]
    body = (Manifold.cylinder(c, r - c, r, SEGMENTS * 2)
            + Manifold.cylinder(h - c, r, r, SEGMENTS * 2).translate((0, 0, c)))
    bore = Manifold.cylinder(h + 2, (b["id"] + BUSHING["bore_extra"]) / 2, (b["id"] + BUSHING["bore_extra"]) / 2,
                             SEGMENTS).translate((0, 0, -1))
    return body - bore


def ball_ring():
    """Bilyelerin yerine: oluk ekseninde dönen 6 mm kesitli halka, alt ve üstü 45 derecede düz."""
    r, R = BALL_RING["ball_d"] / 2, BALL_RING["track_r"]
    cut = r * math.cos(math.radians(45))
    cs = CrossSection.circle(r, 64).translate((R, 0)) ^ CrossSection.square((4 * r, 2 * cut)).translate((R - 2 * r, -cut))
    return Manifold.revolve(cs, 256).translate((0, 0, cut))


PARTS = {
    "burc_624": (BEARING_624, 4),   # bant: 3 + 1 yedek
    "burc_606": (BEARING_606, 2),   # kol: 1 + 1 yedek
}


def main():
    os.makedirs(OUT, exist_ok=True)
    plate = []
    x = 0.0
    for name, (b, n) in PARTS.items():
        m = bushing(b)
        write_stl(m, os.path.join(OUT, name + ".stl"), name)
        print(f"{name}: dış ø{b['od']}, delik ø{b['id'] + BUSHING['bore_extra']:.1f} (çizim), boy {b['w']}, {n} adet")
        for _ in range(n):
            x += b["od"] / 2 + 2
            plate.append(m.translate((x, 0, 0)))
            x += b["od"] / 2 + 2
    write_stl(union(plate), os.path.join(OUT, "burc_plakasi.stl"), "burclar")
    ring = ball_ring()
    write_stl(ring, os.path.join(OUT, "bilye_halkasi.stl"), "bilye_halkasi")
    b = ring.bounding_box()
    print(f"bilye_halkasi: ø{b[3] - b[0]:.1f} x {b[5] - b[2]:.2f} mm, {ring.volume() / 1000:.1f} cm3")
    print("burc_plakasi: hepsi tek tablada")


if __name__ == "__main__":
    main()
