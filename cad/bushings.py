"""Rulman yerine basılan burçlar: 624ZZ (bant makaraları) ve 606ZZ (kol tablası).

Çalıştırma:  py cad/bushings.py  →  cad/stl/burc/*.stl

Burç, rulmanın dış ölçüsündedir; makaradaki ve kol tabanındaki rulman yuvasına aynen girer, makaralar
yeniden basılmaz. Mil (M4 saplama / M6 vida) burcun içinde döner.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from manifold3d import Manifold

from cadlib import union, write_stl
from params import BEARING_606, BEARING_624, BUSHING, SEGMENTS

OUT = os.path.join(os.path.dirname(__file__), "stl", "burc")


def bushing(b):
    r = (b["od"] + BUSHING["od_extra"]) / 2
    c, h = BUSHING["chamfer"], b["w"]
    body = (Manifold.cylinder(c, r - c, r, SEGMENTS * 2)
            + Manifold.cylinder(h - c, r, r, SEGMENTS * 2).translate((0, 0, c)))
    bore = Manifold.cylinder(h + 2, (b["id"] + BUSHING["bore_extra"]) / 2, (b["id"] + BUSHING["bore_extra"]) / 2,
                             SEGMENTS).translate((0, 0, -1))
    return body - bore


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
    print("burc_plakasi: hepsi tek tablada")


if __name__ == "__main__":
    main()
