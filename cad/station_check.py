"""İstasyon montaj denetimi: parçaları yerlerine koyar, çakışmaları hacimle ölçer.

py cad/station_check.py  →  rapor + cad/stl/istasyon/montaj_onizleme.stl (basılmaz)

Denetlenenler: bant parçaları, MDF yatak ve bantla çakışma; itici kolun tüm salınımı; bant üstünden
geçen küp; tutucu parmakları (cepte alma konumu, tahmini hacim); IR kartları ve servo gövdesi;
zemin sınırı; tabla sığması; kameradan küpe görüş.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

import numpy as np

import conveyor as cv
import station as st
from cadlib import box, union, write_stl
from params import BED, BELT, IR_MODULE, POCKET, PUSHER, ROLLER, STATION

LIMIT = 0.05                       # mm3: bunun üstü çakışma sayılır
BED_XY = 220.0


def belt_parts():
    x_idle, x_drive = BELT["roller_x"]
    half, ax = ROLLER["len"] / 2, ROLLER["axis_h"]
    post = cv.bed_post()
    py = BELT["width"] / 2 + 6.5
    parts = {
        "bant_gergi_yatagi": cv.idler_bracket().translate((x_idle, 0, 0)),
        "bant_surucu_yatagi": cv.drive_bracket().translate((x_drive, 0, 0)),
        "MDF_yatak": box(x_idle + 14, x_drive - 14, -STATION["mdf_half"], STATION["mdf_half"],
                         BELT["top"] - BELT["thick"] - BED["mdf_t"], BELT["top"] - BELT["thick"]),
        "bant_ust": box(x_idle, x_drive, -BELT["width"] / 2, BELT["width"] / 2, BELT["top"] - BELT["thick"], BELT["top"]),
        "surucu_makara": box(x_drive - ROLLER["d"] / 2 - 1, x_drive + ROLLER["d"] / 2 + 1, -half, half, 0, ax + ROLLER["d"] / 2 + 1),
    }
    for i, x in enumerate(BED["post_x"]):
        parts[f"bant_destegi_{i}a"] = post.translate((x, py, 0))
        parts[f"bant_destegi_{i}b"] = post.rotate((0, 0, 180)).translate((x, -py, 0))
    return parts


def fingers_at_pocket():
    """EEZYbotARM tutucu parmakları, cepte alma konumunda (TAHMİN: parmaklar yatay plaka,
    TCP Z 46, açıkken iç yüzler küp merkezinden ±20 mm, kalınlık 6, yükseklik 12)."""
    cx, cy = STATION["x"], POCKET["cube_y"]
    return {"parmak_bati": box(cx - 26, cx - 20, cy - 25, cy + 25, 40, 52),
            "parmak_dogu": box(cx + 20, cx + 26, cy - 25, cy + 25, 40, 52)}


def check_pairs(group_a, group_b, label):
    hits = []
    for na, a in group_a.items():
        for nb, b in group_b.items():
            if na == nb:
                continue
            v = (a ^ b).volume()
            if v > LIMIT:
                hits.append((na, nb, v))
    print(f"\n[{label}]")
    if not hits:
        print("  çakışma yok")
    for na, nb, v in hits:
        print(f"  ÇAKIŞMA {na} x {nb}: {v:.1f} mm3")
    return hits


def main():
    rest, push = st.pusher_angles()
    station = {
        "itici_direk": st.pusher_post(),
        "ir_ayak": st.station_ir_stand(),
        "alma_cebi": st.pocket(),
        "saglam_haznesi": st.good_bin(),
        "bozuk_kutusu": st.reject_box(),
        "kamera_direk": st.camera_mast(),
    }
    cx, front, zb = st.station_ir_geom()
    pcy, pfront, pzb = st.pocket_ir_geom()
    modules = {
        "istasyon_IR_karti": st.ir_pcb_box(cx, front, zb, "+y"),
        "cep_IR_karti": st.ir_pcb_box(pcy, pfront, pzb, "-x"),
        "itici_servo": st.servo_body(),
    }
    belt = belt_parts()
    all_hits = []

    # 1. sabit parçalar birbirleriyle ve bantla
    fixed = {**station, **modules}
    all_hits += check_pairs(fixed, fixed, "sabit parçalar birbirleriyle")
    all_hits += check_pairs(fixed, belt, "sabit parçalar ve bant")

    # 2. itici kolun salınımı (geri → ileri, 24 adım)
    sweep = {}
    for i in range(25):
        th = rest + (push - rest) * i / 24
        sweep[f"itici_kol@{th:+.1f}"] = st.lever_at(th)
    swept = union(list(sweep.values()))
    others = {k: v for k, v in {**fixed, **belt}.items() if k != "itici_servo"}
    all_hits += check_pairs({"itici_kol_salinim": swept}, others, "itici kolun salınımı")

    # 3. kol geride dururken bant üstünden geçen küpler (yalnızca kalanlar: hazne, kutu bu yolda değil)
    s = STATION["cube"]
    passing = box(BELT["roller_x"][0] + 10, BELT["roller_x"][1] - 10, -s / 2, s / 2, BELT["top"], BELT["top"] + s)
    path = {"gecen_kup": passing}
    all_hits += check_pairs(path, {"itici_kol_geride": st.lever_at(rest), **station, **modules}, "geçen küp yolu")

    # 3b. itilen küpün yolu: bant üstünden cebin dayanağına (platform hizasında, 0,2 mm pay)
    pushed = box(STATION["x"] - s / 2, STATION["x"] + s / 2, -s / 2, POCKET["stop_y"] - 0.2,
                 POCKET["top"] + 0.2, POCKET["top"] + s)
    all_hits += check_pairs({"itilen_kup": pushed}, {**station, **modules}, "itilen küpün yolu")

    # 4. tutucu parmakları cepte
    fingers = fingers_at_pocket()
    all_hits += check_pairs(fingers, {**station, **modules}, "tutucu parmakları (tahmini hacim)")

    # 5. küreğin konumları
    lev_r, lev_p = st.lever_at(rest), st.lever_at(push)
    print("\n[itici]")
    print(f"  servo dönüşü {push - rest:.1f} derece (geri {rest:.2f}, ileri {push:.2f})")
    for name, m in (("geri", lev_r), ("ileri", lev_p)):
        b = m.bounding_box()
        print(f"  {name}: kol Y {b[1]:.1f}..{b[4]:.1f}, en alt Z {b[2]:.1f}")
    pad_bottom = min(PUSHER["pivot_z"] - PUSHER["len"] * math.cos(math.radians(t)) for t in (rest, push))
    print(f"  kürek alt kenarı uçlarda Z {pad_bottom:.1f} (bant üstü {BELT['top']}, cep platformu {POCKET['top']})")

    # 6. zemin sınırı ve tabla
    print("\n[zemin ve tabla]")
    for name, m in {**station, "itici_kol": st.pusher_lever()}.items():
        b = m.bounding_box()
        if b[1] < STATION["edge_y"] - 0.01 or b[2] < -0.01:
            print(f"  SINIR DIŞI {name}: Y min {b[1]:.1f}, Z min {b[2]:.1f}")
            all_hits.append((name, "zemin", 0))
    for name, (fn, rot) in st.PARTS.items():
        b = st.to_bed(fn(), rot).bounding_box()
        dx, dy, dz = b[3] - b[0], b[4] - b[1], b[5] - b[2]
        ok = dx <= BED_XY and dy <= BED_XY
        print(f"  {name:16s} {dx:6.1f} x {dy:6.1f} x {dz:5.1f}  {'sığar' if ok else 'SIĞMAZ'}")
        if not ok:
            all_hits.append((name, "tabla", 0))

    # 7. kameradan küpe görüş (webcam kafası sim (-10, 16.5, -18.8))
    cam = np.array([-100.0, -48.0, 165.0])
    xs = (STATION["x"] - s / 2 + 1, STATION["x"], STATION["x"] + s / 2 - 1)
    targets = [np.array([x, y, BELT["top"] + s - 0.5]) for x in xs for y in (-s / 2 + 1, 0, s / 2 - 1)]
    blockers = {**station, **modules, "itici_kol_geride": lev_r}
    blocked = []
    for t in targets:
        d = t - cam
        n = np.linalg.norm(d)
        ray = box(0, n - 1, -0.3, 0.3, -0.3, 0.3)
        yaw = math.degrees(math.atan2(d[1], d[0]))
        pitch = -math.degrees(math.asin(d[2] / n))
        ray = ray.rotate((0, pitch, 0)).rotate((0, 0, yaw)).translate(tuple(cam))
        for bn, bm in blockers.items():
            if (ray ^ bm).volume() > 0.01:
                blocked.append((tuple(round(v) for v in t), bn))
    print("\n[kameradan küpün üstüne görüş, 9 nokta]")
    print("  engel yok" if not blocked else "\n".join(f"  ENGEL {t}: {b}" for t, b in blocked))

    # 8. IR ışınları boşken neye çarpar (IR20 menzili 10-200 mm; 60 mm'den yakın engel sorun)
    def first_hit(origin, direction, length, targets):
        o, d = np.array(origin, float), np.array(direction, float)
        best = None
        for tn, tm in targets.items():
            for k in range(1, int(length)):
                p = o + d * k
                if (box(p[0] - 0.5, p[0] + 0.5, p[1] - 0.5, p[1] + 0.5, p[2] - 0.5, p[2] + 0.5) ^ tm).volume() > 0.01:
                    if best is None or k < best[0]:
                        best = (k, tn)
                    break
        return best
    world = {**station, **belt, "itici_kol_geride": lev_r}
    print("\n[IR ışınları, cep ve istasyon boşken]")
    led_z = IR_MODULE["led_h"] + IR_MODULE["pcb_t"]
    for name, o, d in (("istasyon IR (güneye)", (cx, front + 1, zb + led_z), (0, 1, 0)),
                       ("cep IR (batıya)", (pfront - 1, pcy, pzb + led_z), (-1, 0, 0))):
        h = first_hit(o, d, 200, {k: v for k, v in world.items() if k not in ("ir_ayak",)})
        print(f"  {name}: " + ("200 mm içinde engel yok" if h is None else f"{h[0]} mm'de {h[1]}"))

    # montaj önizlemesi
    preview = union(list(station.values()) + [lev_r] + list(belt.values()))
    write_stl(preview, os.path.join(st.OUT, "montaj_onizleme.stl"), "montaj")
    print(f"\nToplam sorun: {len(all_hits) + len(blocked)}")
    return 1 if (all_hits or blocked) else 0


if __name__ == "__main__":
    sys.exit(main())
