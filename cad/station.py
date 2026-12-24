"""İstasyon ve depolama parçaları: sarkaç itici (direk + kol), istasyon IR ayağı, alma cebi,
sağlam haznesi, bozuk kutusu, kamera direği.

Çalıştırma:  py cad/station.py   →  cad/stl/istasyon/*.stl  (baskı yönünde)
Çakışma denetimi: py cad/station_check.py

Parçalar maket çerçevesinde (params.py STATION notu) yerlerinde çizilir; STL yazılırken baskı yönüne
çevrilir. Çizim kuralları cad/README.md: desteksiz, az malzeme, yalnızca sunta vidası ve kablo bağı.

Sarkaç itici: SG92R mili yatay, kuzeydeki direğin tepesinde (Z 182). 150 mm'lik kol kornaya takılır,
kürek kolun altında. Servo yaklaşık 23 derece döner; kürek bant üstünde Y -25'ten 34'e gider, bu
sırada yalnızca ~3 mm yükselir. Krank-kayar kuzeydeki 4 cm'ye sığmadığı için seçildi (spesifikasyon 2A.4).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

import numpy as np
from manifold3d import CrossSection, Manifold

from cadlib import box, cyl, union, write_stl
from params import (CAMERA_MAST, FIT, GOOD_BIN, HORN, IR_MODULE, MICRO_SERVO, POCKET, PUSHER,
                    REJECT_BOX, SEGMENTS, STATION, STATION_IR, ZIP_TIE)

OUT = os.path.join(os.path.dirname(__file__), "stl", "istasyon")
E = 0.5
TAB_T = 4.0                    # vida kulağı kalınlığı
TAB = 12.0                     # vida kulağı boyu


# ---------- yardımcılar ----------

def _ccw(points):
    """Çokgeni saat yönünün tersine çevirir (CrossSection saat yönündeki çokgeni boş sayar)."""
    a = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(points, points[1:] + points[:1]))
    return list(points) if a > 0 else list(points)[::-1]


def profile_x(points, x0, x1):
    """(Y, Z) düzleminde çokgeni X boyunca x0'dan x1'e uzatır."""
    m = CrossSection([_ccw(points)]).extrude(x1 - x0)
    return m.transform(np.array([[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]], dtype=float))


def profile_y(points, y0, y1):
    """(X, Z) düzleminde çokgeni Y boyunca y0'dan y1'e uzatır."""
    m = CrossSection([_ccw(points)]).extrude(y1 - y0)
    return m.transform(np.array([[1, 0, 0, 0], [0, 0, -1, y1], [0, 1, 0, 0]], dtype=float))


def prism_z(points, z0, z1):
    """(X, Y) düzleminde çokgeni Z boyunca uzatır."""
    return CrossSection([_ccw(points)]).extrude(z1 - z0).translate((0, 0, z0))


def cyl_x(y, z, x0, x1, d, segments=SEGMENTS):
    return Manifold.cylinder(x1 - x0, d / 2, d / 2, segments).rotate((0, 90, 0)).translate((x0, y, z))


def screw_tab(x0, x1, y0, y1):
    """Zemine sunta vidasıyla bağlanan kulak; delik ortada."""
    return box(x0, x1, y0, y1, 0, TAB_T), cyl((x0 + x1) / 2, (y0 + y1) / 2, -E, TAB_T + E, FIT["wood_screw"])


def rot_x(m, deg, y, z):
    """X eksenine paralel, (y, z)'den geçen eksen etrafında döndürür."""
    return m.translate((0, -y, -z)).rotate((deg, 0, 0)).translate((0, y, z))


# ---------- sarkaç itici ----------

def _servo_x():
    """Servonun X konumları: kol doğu yüzü → korna üstü → servo tabanı → kulak yüzü."""
    lever_east = PUSHER["lever_x"][1]
    horn_top = lever_east - HORN["t"]
    bottom = horn_top + MICRO_SERVO["horn_top"]
    ear = bottom - MICRO_SERVO["ear_from_bottom"]
    return horn_top, bottom, ear


def servo_body():
    """Servo gövdesi (denetim için): mil pivotta, gövde kuzeye uzanır."""
    py, pz = PUSHER["pivot_y"], PUSHER["pivot_z"]
    L, W, s = MICRO_SERVO["body_l"], MICRO_SERVO["body_w"], MICRO_SERVO["shaft_from_end"]
    _, bottom, ear = _servo_x()
    top = bottom - MICRO_SERVO["body_h"]
    body = box(top, bottom, py - (L - s), py + s, pz - W / 2, pz + W / 2)
    ears = box(ear - 2.5, ear, py + s - L / 2 - MICRO_SERVO["ear_len"] / 2,
               py + s - L / 2 + MICRO_SERVO["ear_len"] / 2, pz - W / 2, pz + W / 2)
    return body + ears


def pusher_post():
    """Direk: ayak + dikme + üst kol + servo yuvası. Tek parça, yan yatırılıp basılır."""
    py, pz = PUSHER["pivot_y"], PUSHER["pivot_z"]
    L, W, s = MICRO_SERVO["body_l"], MICRO_SERVO["body_w"], MICRO_SERVO["shaft_from_end"]
    _, bottom, ear = _servo_x()
    x0, x1 = ear, bottom + 0.4 + 1.6                    # yuva tabanı 1,6 mm
    by0, by1 = py - (L - s), py + s                      # servo gövdesi Y
    half_ear = MICRO_SERVO["ear_len"] / 2
    bc = (by0 + by1) / 2
    blk_y0, blk_y1 = bc - half_ear - 2.5, bc + half_ear + 2.5
    p0, p1 = PUSHER["post_y"]
    top = pz + 10
    prof = [
        (p0, 0), (p1, 0), (p1, pz - 46), (blk_y0, pz - 6), (blk_y0, pz - 10),
        (blk_y1, pz - 10), (blk_y1, top), (p0, top),
    ]
    body = profile_x(prof, x0, x1)
    fx0, fy0, fy1 = PUSHER["foot"]
    foot = box(fx0, x1, fy0, fy1, 0, 5)
    # ayakla dikme arasında üçgen kaburga (baskıda yukarı doğru daralır, destek gerekmez)
    rib = profile_y([(x0, 5), (x0, 45), (fx0 + 4, 5)], p0, p0 + 4) + \
        profile_y([(x0, 5), (x0, 45), (fx0 + 4, 5)], fy1 - 4, fy1)
    part = union([body, foot, rib])
    sl = FIT["servo_slot"] / 2
    groove_w, groove_d = MICRO_SERVO["cable_groove"]
    exit_y, exit_z = MICRO_SERVO["cable_exit"]
    cuts = [
        box(ear - E, bottom + 0.4, by0 - sl, by1 + sl, pz - W / 2 - sl, pz + W / 2 + sl),
        # kablo boşluğu: gövdenin mil olmayan ucu, tabana yakın
        box(bottom - 7, bottom + 0.4, by0 - 6, by0 + 1, pz - exit_z / 2, pz + exit_z / 2),
        # arka duvarda kablo ve fiş çıkışı
        box(bottom, x1 + E, by0 - 6, by0 - 6 + exit_y, pz - exit_z / 2, pz + exit_z / 2),
        # servo itilirken kablonun indiği oluk (yuva ağzından boşluğa)
        box(ear - E, bottom - 7 + E, by0 - sl - groove_d, by0, pz - groove_w / 2, pz + groove_w / 2),
    ]
    pitch = MICRO_SERVO["ear_hole_pitch"]
    for y in (bc - pitch / 2, bc + pitch / 2):
        cuts.append(cyl_x(y, pz, ear - E, ear + 8, MICRO_SERVO["screw_pilot"]))
    for x, y in ((fx0 + 6, fy0 + 6), (fx0 + 6, fy1 - 6), (x0 - 6, fy1 - 6)):
        cuts.append(cyl(x, y, -E, 5 + E, FIT["wood_screw"]))
    return part - union(cuts)


def pusher_head_test():
    """Deneme parçası: direğin yalnız servo yuvası. Servo ve kablo geçişi uzun baskıdan önce denenir."""
    pz = PUSHER["pivot_z"]
    head = pusher_post() ^ box(-60, 60, -28, 40, pz - 13, pz + 20)
    return max(head.decompose(), key=lambda m: m.volume())


def pusher_lever():
    """Kol + kürek (kol dikken, θ = 0). Doğu yüzündeki cebe korna oturur, mil vidası kolun içinden geçer."""
    py, pz = PUSHER["pivot_y"], PUSHER["pivot_z"]
    lx0, lx1 = PUSHER["lever_x"]
    front = py + PUSHER["paddle_t"] / 2
    w = PUSHER["lever_w"]
    pb = pz - PUSHER["len"]
    lever = box(lx0, lx1, front - w, front, PUSHER["lever_bottom_z"], pz) + cyl_x(py, pz, lx0, lx1, 2 * PUSHER["hub_r"])
    paddle = box(PUSHER["paddle_x"][0], lx0, front - PUSHER["paddle_t"], front, pb, pb + PUSHER["paddle_h"])
    # kürekle kol arasında köşebent: kürek uzun, kol ince
    gusset = profile_y([(lx0, pb + PUSHER["paddle_h"]), (lx0 - 12, pb + PUSHER["paddle_h"]), (lx0, pb + PUSHER["paddle_h"] + 12)],
                       front - PUSHER["paddle_t"], front)
    part = union([lever, paddle, gusset])
    horn = Manifold.batch_hull([cyl_x(py, pz, lx1 - HORN["t"], lx1 + E, HORN["hub_d"]),
                                cyl_x(py, pz - HORN["arm_len"], lx1 - HORN["t"], lx1 + E, HORN["arm_w_tip"])])
    cuts = [horn,
            cyl_x(py, pz, lx0 - E, lx1 + E, HORN["screw_d"]),
            cyl_x(py, pz, lx0 - E, lx0 + HORN["head_h"], HORN["head_d"])]
    return part - union(cuts)


def _front_bottom_y(theta):
    t = math.radians(theta)
    return PUSHER["pivot_y"] + PUSHER["paddle_t"] / 2 * math.cos(t) + PUSHER["len"] * math.sin(t)


def pusher_angles():
    """Geri ve ileri açılar (derece): kürek ön alt kenarı front_rest_y ve front_push_y'de."""
    def solve(target):
        lo, hi = -40.0, 40.0
        for _ in range(60):
            mid = (lo + hi) / 2
            if _front_bottom_y(mid) < target:
                lo = mid
            else:
                hi = mid
        return (lo + hi) / 2
    return solve(PUSHER["front_rest_y"]), solve(PUSHER["front_push_y"])


def lever_at(theta):
    return rot_x(pusher_lever(), theta, PUSHER["pivot_y"], PUSHER["pivot_z"])


# ---------- IR modülü ----------

def ir_pcb_box(cx, front, z_bottom, direction):
    """IR kartı + LED'ler (denetim için). direction: '+y' veya '-x' (LED'lerin baktığı yön)."""
    L, Wd, t, h = IR_MODULE["pcb_l"], IR_MODULE["pcb_w"], IR_MODULE["pcb_t"], IR_MODULE["led_h"]
    if direction == "+y":
        pcb = box(cx - Wd / 2, cx + Wd / 2, front - L, front, z_bottom, z_bottom + t)
        led = box(cx - Wd / 2 + 1, cx + Wd / 2 - 1, front - 6, front + 1, z_bottom + t, z_bottom + t + 2 * h)
        top = box(cx - 4, cx + 4, front - L, front - L + 8, z_bottom + t, z_bottom + t + 9)   # pim başlığı
    else:
        pcb = box(front, front + L, cx - Wd / 2, cx + Wd / 2, z_bottom, z_bottom + t)
        led = box(front - 1, front + 6, cx - Wd / 2 + 1, cx + Wd / 2 - 1, z_bottom + t, z_bottom + t + 2 * h)
        top = box(front + L - 8, front + L, cx - 4, cx + 4, z_bottom + t, z_bottom + t + 9)
    return pcb + led + top


def station_ir_geom():
    """İstasyon IR: bandın kuzeyinde, küreğin batısında, güneye (bandın üstünden) yatay bakar."""
    cx, front = STATION_IR["x"], STATION_IR["front_y"]
    zb = STATION_IR["beam_z"] - IR_MODULE["led_h"] - IR_MODULE["pcb_t"]
    return cx, front, zb


def station_ir_stand():
    cx, front, zb = station_ir_geom()
    L = IR_MODULE["pcb_l"]
    hw = (IR_MODULE["pcb_w"] + IR_MODULE["fit"]) / 2
    sx0, sx1 = cx - hw - 2, cx + hw + 2
    y0, y1 = front - L, front - 2
    parts = [box(sx0, sx1, y0, y1, 0, zb),
             box(sx0, cx - hw, y0, y1, zb, zb + 2), box(cx + hw, sx1, y0, y1, zb, zb + 2),
             box(sx0 - 6, sx1 + 7, y0 + 2, y1 - 2, 0, TAB_T)]
    cuts = [cyl(sx0 - 3, (y0 + y1) / 2, -E, TAB_T + E, FIT["wood_screw"]),
            cyl(sx1 + 3.5, (y0 + y1) / 2, -E, TAB_T + E, FIT["wood_screw"])]
    for y in (y0 + 8, y1 - 8):
        cuts.append(box(sx0 - E, sx1 + E, y - ZIP_TIE["w"] / 2, y + ZIP_TIE["w"] / 2, zb - 6, zb - 6 + ZIP_TIE["t"]))
    return union(parts) - union(cuts)


# ---------- alma cebi ----------

def pocket_ir_geom():
    """Cep IR: cebin doğusunda, platform hizasında yatar; LED'ler batıya (küpe) bakar.
    Işın platformun 4 mm üstünde: parmaklar bu yükseklikte değil."""
    front = STATION["x"] + STATION["cube"] / 2 + 10.0         # küp yüzünden 10 mm (IR20 en az 10 mm)
    zb = POCKET["top"] + POCKET["ir_beam_h"] - IR_MODULE["led_h"] - IR_MODULE["pcb_t"]
    return POCKET["cube_y"], front, zb


def pocket():
    cx = STATION["x"]
    x0, x1 = POCKET["x"]
    y0, y1, top = POCKET["y0"], POCKET["y1"], POCKET["top"]
    ty, wt = POCKET["throat_y"], POCKET["wall"]
    mo, th = POCKET["mouth"] / 2, POCKET["throat"] / 2
    sy = POCKET["stop_y"]
    cy, front, zb = pocket_ir_geom()
    L = IR_MODULE["pcb_l"]
    hw = (IR_MODULE["pcb_w"] + IR_MODULE["fit"]) / 2
    ex1 = front + L + 3                                     # doğu uzantısı (IR yatağı)
    parts = [box(x0, x1, y0, y1, 0, top),
             box(x1 - E, ex1, cy - hw - 4, cy + hw + 4, 0, top)]
    rz0, rz1 = top - E, POCKET["rail_top"]
    for s in (-1, 1):
        inner = [(cx + s * mo, y0), (cx + s * th, ty), (cx + s * th, sy + 3)]
        outer = [(cx + s * (th + wt), sy + 3), (cx + s * (th + wt), ty), (cx + s * (mo + wt), y0)]
        pts = inner + outer
        if s > 0:
            pts = pts[::-1]
        parts.append(prism_z(pts, rz0, rz1))
    parts.append(box(cx - th, cx + th, sy, sy + 3, rz0, rz1))           # dayanak
    # IR kartının iki yanında kılavuz dudaklar
    lip_x0 = cx + th + wt
    parts += [box(lip_x0, ex1, cy - hw - 2, cy - hw, top - E, top + 2),
              box(lip_x0, ex1, cy + hw, cy + hw + 2, top - E, top + 2)]
    # vida kulakları
    tabs, holes = zip(*[screw_tab(x0 - TAB, x0 + E, cy - 8, cy + 8),
                        screw_tab(ex1 - E, ex1 + TAB, cy - 8, cy + 8),
                        screw_tab(cx - 8, cx + 8, y1 - E, y1 + TAB)])
    parts += list(tabs)
    cuts = list(holes)
    # ışın penceresi (doğu kenar) ve kart yatağı (platformdan 0,6 mm aşağıda; kart öne arkaya kaydırılabilir)
    for s_ in (-1, 1):   # iki kenarda pencere: boş cepte ışın karşı kenardan yansımasın
        xa = cx + s_ * th
        cuts.append(box(min(xa, xa + s_ * wt) - E, max(xa, xa + s_ * wt) + E, cy - hw, cy + hw, top - E, rz1 + E))
    cuts.append(box(cx + th + wt, ex1 + E, cy - hw, cy + hw, zb, top + 5))
    for x in (front + 8, front + L - 8):
        cuts.append(box(x - ZIP_TIE["w"] / 2, x + ZIP_TIE["w"] / 2, cy - hw - 10, cy + hw + 10, zb - 6, zb - 6 + ZIP_TIE["t"]))
    return union(parts) - union(cuts)


# ---------- hazne ve kutu ----------

def open_tray(x0, x1, y0, y1, h, wall):
    return box(x0, x1, y0, y1, 0, h) - box(x0 + wall, x1 - wall, y0 + wall, y1 - wall, wall, h + E)


def good_bin():
    x0, x1 = GOOD_BIN["x"]
    y0, y1 = GOOD_BIN["y"]
    yc = (y0 + y1) / 2
    part = open_tray(x0, x1, y0, y1, GOOD_BIN["h"], GOOD_BIN["wall"])
    tabs, holes = zip(*[screw_tab(x0 - TAB, x0 + E, yc - 8, yc + 8), screw_tab(x1 - E, x1 + TAB, yc - 8, yc + 8)])
    return union([part] + list(tabs)) - union(list(holes))


def reject_box():
    x0, x1 = REJECT_BOX["x"]
    y0, y1 = REJECT_BOX["y"]
    w, h, rt, rl = REJECT_BOX["wall"], REJECT_BOX["h"], REJECT_BOX["ramp_top"], REJECT_BOX["ramp_len"]
    part = open_tray(x0, x1, y0, y1, h, w)
    part = part - box(x0 - E, x0 + w + E, y0 + w, y1 - w, rt, h + E)     # batı duvarı rampa hizasında
    ramp = profile_y([(x0, 0), (x0, rt), (x0 + rl, w), (x0 + rl, 0)], y0 + w / 2, y1 - w / 2)
    xm = (x0 + x1) / 2
    tabs, holes = zip(*[screw_tab(x1 - E, x1 + TAB, -8, 8),
                        screw_tab(xm - 8, xm + 8, y0 - TAB, y0 + E), screw_tab(xm - 8, xm + 8, y1 - E, y1 + TAB)])
    return union([part, ramp] + list(tabs)) - union(list(holes))


# ---------- kamera direği ----------

def camera_mast():
    """Dikme + üstte dar raf (monitör üst kenarı gibi). Webcam kendi klipsiyle rafa takılır
    ya da rafla birlikte kablo bağıyla sarılır. Raf kısa: kameranın küpe bakışını kesmesin."""
    x0, x1 = CAMERA_MAST["x"]
    p0, p1 = CAMERA_MAST["post_y"]
    sz, st, sy1 = CAMERA_MAST["shelf_z"], CAMERA_MAST["shelf_t"], CAMERA_MAST["shelf_y1"]
    fy1 = CAMERA_MAST["foot_y1"]
    prof = [(p0, 0), (fy1, 0), (fy1, 5), (p1, 5), (p1, sz - 12), (sy1, sz),
            (sy1, sz + st), (p0, sz + st)]
    part = profile_x(prof, x0, x1)
    cuts = [cyl(x, y, -E, 5 + E, FIT["wood_screw"]) for x, y in ((x0 + 6, fy1 - 6), (x1 - 6, fy1 - 6))]
    return part - union(cuts)


# ---------- dışa aktarma ----------

PARTS = {
    # ad: (üretici, baskı yönü dönüşü)
    "itici_direk": (pusher_post, (0, 90, 0)),        # servo yuvası yukarı, arka yüz tablada
    "itici_yuva_deneme": (pusher_head_test, (0, 90, 0)),
    "itici_kol": (pusher_lever, (0, 90, 0)),         # korna cebi tablada, kürek yukarı
    "ir_ayak": (station_ir_stand, None),
    "alma_cebi": (pocket, None),
    "saglam_haznesi": (good_bin, None),
    "bozuk_kutusu": (reject_box, None),
    "kamera_direk": (camera_mast, (0, 90, 0)),
}


def to_bed(m, rot):
    if rot:
        m = m.rotate(rot)
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, (fn, rot) in PARTS.items():
        m = to_bed(fn(), rot)
        n = write_stl(m, os.path.join(OUT, name + ".stl"), name)
        b = m.bounding_box()
        size = " x ".join(f"{b[i + 3] - b[i]:.1f}" for i in range(3))
        print(f"{name:16s} {size:24s} {m.volume() / 1000:6.1f} cm3  {n} üçgen")
    r, p = pusher_angles()
    print(f"itici açıları: geri {r:.2f}°, ileri {p:.2f}° (servo {p - r:.1f}° döner)")


if __name__ == "__main__":
    main()
