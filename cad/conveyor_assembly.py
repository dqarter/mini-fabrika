"""Bant montaj önizlemesi (basılmaz): parçaları yerlerine koyup tek STL yapar.
py cad/conveyor_assembly.py  →  cad/stl/bant/montaj_onizleme.stl
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

import conveyor as cv
from cadlib import box, union, write_stl
from params import BED, BELT, ROLLER


def main():
    x_idle, x_drive = BELT["roller_x"]
    half, ax = ROLLER["len"] / 2, ROLLER["axis_h"]
    post = cv.bed_post()
    py = BELT["width"] / 2 + 6.5
    parts = [
        cv.idler_bracket().translate((x_idle, 0, 0)),
        cv.drive_bracket().translate((x_drive, 0, 0)),
        cv.roller(False).rotate((-90, 0, 0)).translate((x_idle, -half, ax)),
        cv.roller(True).rotate((90, 0, 0)).translate((x_drive, half, ax)),
        # MDF yatak ve bandın üst / alt kısmı (yaklaşık)
        box(x_idle + 14, x_drive - 14, -py + 0.3, py - 0.3, BELT["top"] - BELT["thick"] - BED["mdf_t"],
            BELT["top"] - BELT["thick"]),
        box(x_idle, x_drive, -BELT["width"] / 2, BELT["width"] / 2, BELT["top"] - BELT["thick"], BELT["top"]),
        box(x_idle, x_drive, -BELT["width"] / 2, BELT["width"] / 2, ax - ROLLER["d"] / 2 - BELT["thick"],
            ax - ROLLER["d"] / 2),
    ]
    for x in BED["post_x"]:
        parts += [post.translate((x, py, 0)), post.rotate((0, 0, 180)).translate((x, -py, 0))]
    m = union(parts)
    write_stl(m, os.path.join(cv.OUT, "montaj_onizleme.stl"), "montaj")
    print("ok", [round(v) for v in m.bounding_box()])


if __name__ == "__main__":
    main()
