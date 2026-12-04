"""Küçük CAD yardımcıları (manifold3d üzerinde) ve STL yazıcı."""
import math
import struct

import numpy as np
from manifold3d import CrossSection, Manifold

from params import SEGMENTS


def box(x0, x1, y0, y1, z0, z1):
    """Eksenlere hizalı kutu: köşe aralıklarıyla (mm)."""
    return Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl(x, y, z0, z1, d, segments=SEGMENTS):
    """Dikey silindir: merkez (x, y), z0'dan z1'e, çap d."""
    return Manifold.cylinder(z1 - z0, d / 2, d / 2, segments).translate((x, y, z0))


def hex_prism(x, y, z0, z1, flats):
    """Dikey altıgen prizma (somun yuvası), anahtar ağzı = flats."""
    r = flats / 2 / math.cos(math.pi / 6)
    pts = [(x + r * math.cos(math.pi / 3 * i), y + r * math.sin(math.pi / 3 * i)) for i in range(6)]
    return CrossSection([pts]).extrude(z1 - z0).translate((0, 0, z0))


def slot(x0, x1, y, z0, z1, w, segments=SEGMENTS):
    """X yönünde oval delik: yarım daire uç merkezleri x0 ve x1, genişlik w."""
    return cyl(x0, y, z0, z1, w, segments) + cyl(x1, y, z0, z1, w, segments) + box(x0, x1, y - w / 2, y + w / 2, z0, z1)


def union(parts):
    out = parts[0]
    for p in parts[1:]:
        out = out + p
    return out


def write_stl(manifold, path, name="part"):
    """İkili STL yazar. Mesh kapalı (manifold) değilse hata verir."""
    if manifold.status().name != "NoError":
        raise RuntimeError(f"geçersiz geometri: {manifold.status()}")
    mesh = manifold.to_mesh()
    verts = np.asarray(mesh.vert_properties)[:, :3].astype(np.float32)
    tris = np.asarray(mesh.tri_verts).astype(np.int64)
    a, b, c = verts[tris[:, 0]], verts[tris[:, 1]], verts[tris[:, 2]]
    n = np.cross(b - a, c - a)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    data = np.zeros(len(tris), dtype=[("n", "<f4", 3), ("a", "<f4", 3), ("b", "<f4", 3), ("c", "<f4", 3), ("attr", "<u2")])
    data["n"], data["a"], data["b"], data["c"] = n, a, b, c
    with open(path, "wb") as f:
        f.write(name.encode("ascii").ljust(80, b" ")[:80])
        f.write(struct.pack("<I", len(tris)))
        f.write(data.tobytes())
    return len(tris)
