"""Tespitlerden OK / HATALI kararı (YOLO'dan bağımsız, test edilebilir).

Kural: ilgi alanındaki, güveni CONF_MIN üstündeki tespitler sayılır. Hatalı tespiti varsa karar
HATALI (bozuk ürünü sağlam diye geçirmek, sağlamı ayırmaktan daha kötüdür). Yoksa OK tespiti varsa OK.
Hiç tespit yoksa karar yok: hat zaman aşımında ürünü bozuk kutusuna gönderir (spesifikasyon 2A.2).
Karar, STABLE_FRAMES kare art arda aynı çıkınca verilir.
"""
from dataclasses import dataclass

import config as C


@dataclass
class Det:
    cls: str          # "ok" | "hatali"
    conf: float
    cx: float         # kutu merkezi, görüntüye oranla 0-1
    cy: float
    box: tuple | None = None   # x0, y0, x1, y1 (0-1), yalnız çizim için


def in_roi(d: Det) -> bool:
    x0, y0, x1, y1 = C.ROI
    return x0 <= d.cx <= x1 and y0 <= d.cy <= y1


def frame_decision(dets):
    """Tek kare: (sonuc, guven) veya (None, 0.0). sonuc 'OK' / 'HATALI'."""
    good = [d for d in dets if d.conf >= C.CONF_MIN and in_roi(d)]
    bad = [d for d in good if d.cls == "hatali"]
    ok = [d for d in good if d.cls == "ok"]
    if bad and (C.HATALI_PRIORITY or not ok or max(b.conf for b in bad) >= max(o.conf for o in ok)):
        return C.DECISION["hatali"], max(b.conf for b in bad)
    if ok:
        return C.DECISION["ok"], max(o.conf for o in ok)
    return None, 0.0


class Stabilizer:
    """Art arda STABLE_FRAMES aynı sonuç gelince kararı bir kez verir; ürün kaybolunca sıfırlanır."""

    def __init__(self, frames: int = C.STABLE_FRAMES):
        self.frames = frames
        self.last = None
        self.count = 0
        self.confs = []
        self.emitted = False

    def push(self, sonuc, guven):
        if sonuc is None:
            self.last, self.count, self.confs, self.emitted = None, 0, [], False
            return None
        if sonuc != self.last:
            self.last, self.count, self.confs = sonuc, 0, []
        self.count += 1
        self.confs.append(guven)
        if self.count >= self.frames and not self.emitted:
            self.emitted = True
            return {"sonuc": sonuc, "guven": round(sum(self.confs) / len(self.confs), 3)}
        return None
