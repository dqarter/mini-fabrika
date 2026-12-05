"""Bir klasördeki STL dosyalarını ölçer: dış ölçü, hacim, tahmini PLA gramı ve dairesel delikler.

Kullanım: py cad/measure_stl.py <klasör veya .zip> [--slices 5]
Delikler, parçanın en ince ekseni boyunca birkaç kesitte bulunan dairesel iç boşluklardır;
çap ve merkezler ile delikler arası mesafeler (bağ uzunlukları) yazdırılır.
"""
import io
import math
import struct
import sys
import zipfile
from pathlib import Path

import numpy as np
import manifold3d as m3d

PLA_DENSITY = 1.24          # g/cm3
FILL_FACTOR = 0.45          # duvar + %30-40 doluluk için kaba katı oranı
MIN_HOLE_D, MAX_HOLE_D = 2.0, 30.0   # mm, bu aralıktaki dairesel boşluklar
CIRCULARITY_MIN = 0.85


def read_stl(data: bytes) -> np.ndarray:
    """(n, 3, 3) üçgen dizisi döndürür; ASCII ve binary STL."""
    if data[:5].lower() == b"solid" and b"facet" in data[:400]:
        verts = [list(map(float, l.split()[1:4])) for l in data.decode("latin-1").splitlines()
                 if l.strip().startswith("vertex")]
        return np.array(verts, dtype=np.float64).reshape(-1, 3, 3)
    n = struct.unpack("<I", data[80:84])[0]
    rec = np.frombuffer(data[84:84 + n * 50], dtype=np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")]))
    return rec["v"].astype(np.float64)


def to_manifold(tris: np.ndarray):
    pts = tris.reshape(-1, 3)
    uniq, inv = np.unique(np.round(pts, 4), axis=0, return_inverse=True)
    faces = inv.reshape(-1, 3).astype(np.uint32)
    mesh = m3d.Mesh(vert_properties=uniq.astype(np.float32), tri_verts=faces)
    mesh.merge()
    return m3d.Manifold(mesh)


def holes_in_section(cs):
    out = []
    for poly in cs.to_polygons():
        p = np.asarray(poly, dtype=np.float64)
        if len(p) < 8:
            continue
        x, y = p[:, 0], p[:, 1]
        a = 0.5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)
        if a >= 0:          # dış sınır (saat yönü tersine); delikler negatif alanlı
            continue
        area = -a
        per = np.sum(np.hypot(np.diff(np.r_[x, x[0]]), np.diff(np.r_[y, y[0]])))
        circ = 4 * math.pi * area / per ** 2
        d = 2 * math.sqrt(area / math.pi)
        if circ >= CIRCULARITY_MIN and MIN_HOLE_D <= d <= MAX_HOLE_D:
            out.append((round(float(x.mean()), 1), round(float(y.mean()), 1), round(d, 2)))
    return out


def measure(name: str, data: bytes, slices: int):
    tris = read_stl(data)
    pts = tris.reshape(-1, 3)
    lo, hi = pts.min(0), pts.max(0)
    size = hi - lo
    v = tris
    vol = abs(np.einsum("ij,ij->i", v[:, 0], np.cross(v[:, 1], v[:, 2])).sum()) / 6000.0   # cm3
    print(f"\n## {name}")
    print(f"dış ölçü {size[0]:.1f} x {size[1]:.1f} x {size[2]:.1f} mm, katı hacim {vol:.1f} cm3, "
          f"tahmini {vol * PLA_DENSITY * FILL_FACTOR:.0f}-{vol * PLA_DENSITY:.0f} g")
    try:
        man = to_manifold(tris)
        if man.status().name != "NoError":
            print(f"  manifold değil ({man.status().name}), delik analizi atlandı")
            return
    except Exception as e:      # bozuk ağ
        print(f"  ağ okunamadı: {e}")
        return
    # Her eksen için: o eksene dik kesitlerde delik ara (delik ekseni = kesit normali)
    names = "xyz"
    for axis in range(3):
        rot = {0: (0, 90, 0), 1: (90, 0, 0), 2: (0, 0, 0)}[axis]
        m = man.rotate(rot)
        b = m.bounding_box()
        z0, z1 = b[2], b[5]
        found = {}
        for k in range(slices):
            z = z0 + (z1 - z0) * (k + 0.5) / slices
            for h in holes_in_section(m.slice(z)):
                key = (round(h[0]), round(h[1]))
                if key not in found or found[key][2] < h[2]:
                    found[key] = h
        if not found:
            continue
        hs = sorted(found.values())
        print(f"  {names[axis]} ekseni boyunca delikler (döndürülmüş kesit koordinatı, çap mm):")
        for h in hs:
            print(f"    ({h[0]:7.1f}, {h[1]:7.1f})  ø{h[2]}")
        if 2 <= len(hs) <= 8:
            ds = [f"{math.dist(a[:2], c[:2]):.1f}" for i, a in enumerate(hs) for c in hs[i + 1:]]
            print(f"    merkezler arası: {', '.join(ds)}")


def main():
    args = sys.argv[1:]
    slices = 5
    if "--slices" in args:
        i = args.index("--slices"); slices = int(args[i + 1]); del args[i:i + 2]
    src = Path(args[0])
    files = []
    if src.suffix.lower() == ".zip":
        with zipfile.ZipFile(src) as z:
            files = [(n, z.read(n)) for n in sorted(z.namelist()) if n.lower().endswith(".stl")]
    else:
        files = [(p.name, p.read_bytes()) for p in sorted(src.glob("*.[sS][tT][lL]"))]
    for n, d in files:
        measure(n, d, slices)


if __name__ == "__main__":
    main()
