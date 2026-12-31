"""Bant parçaları: iki makara, gergi yatağı, sürücü yatağı (N20 yuvalı), yatak destekleri.

Çalıştırma:  py cad/conveyor.py   →  cad/stl/bant/*.stl

Yapı: zemine vidalanan iki uç yatağı makaraları taşır. Gergi makarası M4 saplama üstünde iki 624ZZ
rulmanla döner; sürücü makara bir uçta N20 miline (D delik), diğer uçta M4 vida üstündeki rulmana oturur.
Bandın üst kısmı 3 mm kalınlıkta basılan iki plakanın (yatak) üstünden kayar; plakalar bandın iki yanındaki
desteklere oturur. (Eskiden tek parça 3 mm MDF idi.)
Bant gerginliği gergi yatağının oval vida delikleriyle ayarlanır.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from manifold3d import Manifold

from cadlib import box, cyl, slot, union, write_stl
from params import BEARING_624, BED, BELT, FIT, N20, ROLLER, SEGMENTS

OUT = os.path.join(os.path.dirname(__file__), "stl", "bant")
E = 0.5
PLATE_T = 4.0              # yatak taban plakası
CHEEK_T = 5.0              # yan yanak kalınlığı
CHEEK_W = 22.0             # yanağın bant yönündeki genişliği
MOTOR_WALL = 3.0           # motor tarafı yanağı (mil boyu kısa olduğu için ince)
EAR_Y = 34.0               # vida kulaklarının bant ekseninden uzaklığı
EAR_W = 9.0
SLOT_LEN = 10.0            # gergi oval deliği boyu

AX = ROLLER["axis_h"]
HALF = ROLLER["len"] / 2
CHEEK_IN = HALF + ROLLER["end_gap"]          # yanak iç yüzü (y)


def cyl_y(x, z, y0, y1, d, segments=SEGMENTS):
    """Bant enine (y yönünde) silindir."""
    return Manifold.cylinder(y1 - y0, d / 2, d / 2, segments).rotate((-90, 0, 0)).translate((x, y0, z))


def roller(drive):
    """Makara dik basılır (z = makara ekseni). Ortası şişkin: bant kendiliğinden ortalanır."""
    r, re = ROLLER["d"] / 2, (ROLLER["d"] - ROLLER["crown"]) / 2
    body = (Manifold.cylinder(HALF, re, r, SEGMENTS * 2)
            + Manifold.cylinder(HALF, r, re, SEGMENTS * 2).translate((0, 0, HALF)))
    L = ROLLER["len"]
    pocket_d, pocket_h = BEARING_624["od"] + FIT["bearing_press"], BEARING_624["w"] + 0.2
    cuts = [cyl(0, 0, L - pocket_h, L + E, pocket_d)]           # üst uç: rulman
    if drive:
        # alt uç: N20 mili için D delik (12 mm derin; uzun mil de girer), üst taraf M4 vida boşluğu
        d = N20["shaft_d"] + FIT["d_shaft"]
        flat_off = N20["shaft_flat"] - N20["shaft_d"] / 2 + 0.1   # düz yüz, milin düz yüzünden 0.1 mm geride
        dcut = cyl(0, 0, -E, 12, d, 48) - box(flat_off, d, -d, d, -E - 1, 13)
        cuts += [dcut, cyl(0, 0, 12 + 1, L, FIT["m4_clear"] + 0.4)]
    else:
        cuts += [cyl(0, 0, -E, pocket_h, pocket_d), cyl(0, 0, -E, L + E, FIT["m4_clear"] + 0.4)]
    return body - union(cuts)


def cheek(y0, y1):
    """Yan yanak: alt kısmı dikdörtgen, üstü eksen etrafında yuvarlak."""
    return (box(-CHEEK_W / 2, CHEEK_W / 2, y0, y1, 0, AX)
            + cyl_y(0, AX, y0, y1, CHEEK_W))


def ears(x_half, slotted):
    """İki yanda vida kulakları (bant genişliğinin dışında, tornavida rahat girer)."""
    parts, cuts = [], []
    for s in (-1, 1):
        y = s * EAR_Y
        parts.append(box(-x_half, x_half, min(y, s * CHEEK_IN) - (EAR_W / 2 if s < 0 else 0),
                         max(y, s * CHEEK_IN) + (EAR_W / 2 if s > 0 else 0), 0, PLATE_T))
        for x in ((0,) if slotted else (-x_half + 5, x_half - 5)):
            if slotted:
                cuts.append(slot(x - SLOT_LEN / 2, x + SLOT_LEN / 2, y, -E, PLATE_T + E, FIT["wood_screw"]))
            else:
                cuts.append(cyl(x, y, -E, PLATE_T + E, FIT["wood_screw"]))
    return parts, cuts


def idler_bracket():
    """Gergi yatağı: M4 saplama iki yanaktan geçer, makara saplama üstünde rulmanlarla döner."""
    yo = CHEEK_IN + CHEEK_T
    parts = [box(-CHEEK_W / 2, CHEEK_W / 2, -yo, yo, 0, PLATE_T),
             cheek(-yo, -CHEEK_IN), cheek(CHEEK_IN, yo)]
    p, c = ears(CHEEK_W / 2, slotted=True)
    return union(parts + p) - union(c + [cyl_y(0, AX, -yo - E, yo + E, FIT["m4_clear"])])


def drive_bracket():
    """Sürücü yatağı: -y yanağında M4 vida (diş açar), +y yanağında N20 göbek deliği ve motor beşiği."""
    y_neg = -(CHEEK_IN + CHEEK_T)
    y_motor_in = HALF + 1.0                    # motor tarafında boşluk 1 mm: mil makaraya 6 mm girer
    y_motor_out = y_motor_in + MOTOR_WALL
    cradle_w = N20["w"] + 0.4 + 2 * 3.0
    cradle_len = N20["len"] + 2.0
    floor_z = AX - N20["h"] / 2 - 0.2
    parts = [box(-CHEEK_W / 2, CHEEK_W / 2, y_neg, y_motor_out, 0, PLATE_T),
             cheek(y_neg, -CHEEK_IN), cheek(y_motor_in, y_motor_out),
             # motor beşiği: motor yanağın dışına yaslanır, mil yanaktan makaraya girer
             box(-cradle_w / 2, cradle_w / 2, y_motor_out, y_motor_out + cradle_len, 0, AX + 1.5)]
    cuts = [cyl_y(0, AX, y_neg - E, -CHEEK_IN + E, FIT["m4_tap"]),
            cyl_y(0, AX, y_motor_in - E, y_motor_out + E, N20["boss_d"] + 1.0),
            box(-(N20["w"] + 0.4) / 2, (N20["w"] + 0.4) / 2, y_motor_out, y_motor_out + cradle_len + E,
                floor_z, AX + 10),
            # kablo bağı (cırt kelepçe) tüneli: motoru beşiğe sabitler
            box(-cradle_w / 2 - E, cradle_w / 2 + E, y_motor_out + cradle_len / 2 - 2.5,
                y_motor_out + cradle_len / 2 + 2.5, floor_z - 5.5, floor_z - 3)]
    # -y kulağı ve motor beşiğinin ucunda kulak
    p, c = ears(CHEEK_W / 2, slotted=False)
    parts.append(p[0])
    cuts += [cc for cc in c if cc.bounding_box()[1] < 0]
    y_end = y_motor_out + cradle_len
    parts.append(box(-cradle_w / 2 - 8, cradle_w / 2 + 8, y_end - EAR_W, y_end, 0, PLATE_T))
    for x in (-cradle_w / 2 - 4, cradle_w / 2 + 4):
        cuts.append(cyl(x, y_end - EAR_W / 2, -E, PLATE_T + E, FIT["wood_screw"]))
    return union(parts) - union(cuts)


def bed_post():
    """Yatak desteği: MDF şerit iç basamağa oturur, dış dudak ürünü bant üstünde tutar.
    Bandın iki yanına birer tane (biri 180 derece çevrilerek) konur; alt bant arasından geçer."""
    belt_half = BELT["width"] / 2
    y_in, y_ledge, y_out = belt_half + 2.0, belt_half + 7.0, belt_half + 11.0
    ledge_z = BELT["top"] - BELT["thick"] - BED["mdf_t"]
    lip_z = BELT["top"] + 5.0
    gap = BED["edge_gap"]                      # MDF kenarı ile dudak arası (elle kesim payı)
    parts = [box(-7, 7, y_in, y_ledge + gap + 0.01, 0, ledge_z),
             box(-7, 7, y_ledge + gap, y_out, 0, lip_z),
             box(-16, 16, y_in, y_out, 0, 3.0)]
    cuts = [cyl(x, (y_in + y_out) / 2, -E, 3 + E, FIT["wood_screw"]) for x in (-11.5, 11.5)]
    return (union(parts) - union(cuts)).translate((0, -(y_in + y_out) / 2, 0))


POST_HALF = 7.0             # desteğin basamak ve dudağının yarı boyu (bed_post)


def bed_plate(x0, x1, tab_post):
    """Yatak plakası, montaj konumunda. tab_post desteğinin dudağını iki yandan saran tırnaklar kaymayı önler."""
    top, hw, c = BELT["top"] - BELT["thick"], BED["half_w"], BED["chamfer"]
    z0 = top - BED["mdf_t"]
    parts = [box(x0, x1, -hw, hw, z0, top)]
    a = POST_HALF + BED["tab_gap"]
    for s in (-1, 1):
        lo, hi = sorted((tab_post + s * a, tab_post + s * (a + BED["tab_len"])))
        parts.append(box(lo, hi, -hw - BED["tab_out"], hw + BED["tab_out"], z0, top))
    k = c * 2 ** 0.5
    cuts = [box(-k / 2, k / 2, -hw - 9, hw + 9, -k / 2, k / 2).rotate((0, 45, 0))
            .translate((x, 0, top)) for x in (x0, x1)]
    return union(parts) - union(cuts)


def bed_plates():
    """(kısa, uzun) plaka, montaj konumunda. Ek yeri orta desteğin basamağının ortasında."""
    (x0, x1), (p0, joint, p2), g = BED["x"], BED["post_x"], BED["joint_gap"] / 2
    return bed_plate(x0, joint - g, p0), bed_plate(joint + g, x1, p2)


def bed_print():
    """İki plaka tek tablada: üst yüz tablaya bakar (kaygan yüz), uzun plaka çapraz (45 derece) durur."""
    def lay(m):
        m = m.rotate((180, 0, 0))
        x0, y0, z0, x1, y1, _ = m.bounding_box()
        return m.translate((-(x0 + x1) / 2, -(y0 + y1) / 2, -z0))
    short, long_ = bed_plates()
    pitch = 2 * (BED["half_w"] + BED["tab_out"]) + 4.0
    m = (lay(long_) + lay(short).translate((0, pitch, 0))).rotate((0, 0, 45))
    x0, y0, _, x1, y1, _ = m.bounding_box()
    return m.translate((-(x0 + x1) / 2, -(y0 + y1) / 2, 0))


PARTS = {
    "bant_yatagi": bed_print,
    "makara_gergi": lambda: roller(drive=False),
    "makara_surucu": lambda: roller(drive=True),
    "yatak_gergi": idler_bracket,
    "yatak_surucu": drive_bracket,
    "yatak_destegi": bed_post,
}


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, fn in PARTS.items():
        m = fn()
        n = write_stl(m, os.path.join(OUT, name + ".stl"), name)
        lo, hi = m.bounding_box()[:3], m.bounding_box()[3:]
        size = " x ".join(f"{h - l:.1f}" for l, h in zip(lo, hi))
        print(f"{name:16s} {size:24s} {m.volume() / 1000:5.1f} cm3  {n} üçgen")


if __name__ == "__main__":
    main()
