"""EEZYbotARM MK2 STL'lerini cad/vendor/ zip'inden alıp baskı plakalarına göre klasörler.

Çalıştırma:  py cad/kol_stl.py   →  cad/stl/kol/plaka*/
Yalnızca basılacak dosyalar kopyalanır: 22 dişli dişli, gearmast_full ve horarm__ alternatifleri alınmaz.
Kaynak: daGHIZmo, Thingiverse 1454048, CC BY-NC (ticari olmayan kullanım, isim belirtilerek).
"""
import glob
import os
import shutil
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "stl", "kol")
PLATES = {
    "plaka0_tutucu": ["014_claw_base", "015_claw_finger_dx", "016_claw_gear_drive",
                      "017_claw_finger_sx", "018_claw_gear_driven", "019_drive_cover"],
    "plaka1_taban": ["001_base"],
    "plaka2_ana_taban": ["012_mainbase", "013_lower_base"],
    "plaka3_kollar": ["002_mainarm", "003_varm", "004_link135", "005_link135angled"],
    "plaka4_yatay_kol": ["006_horarm_plate", "007_trialink", "008_link147_new", "009_trialinkfront"],
    "plaka5_disliler": ["010_gearservo", "011_gearmast"],
}


def main():
    zips = glob.glob(os.path.join(HERE, "vendor", "EEZYbotARM MK2*part 2*.zip"))
    if not zips:
        raise SystemExit("cad/vendor/ içinde EEZYbotARM MK2 part 2 zip'i yok (Thingiverse 1454048'den indirin)")
    shutil.rmtree(OUT, ignore_errors=True)
    with zipfile.ZipFile(zips[0]) as z:
        for plate, parts in PLATES.items():
            os.makedirs(os.path.join(OUT, plate))
            for p in parts:
                name = f"EBAmk2_{p}.STL"
                with z.open(f"files/{name}") as src, open(os.path.join(OUT, plate, name), "wb") as dst:
                    shutil.copyfileobj(src, dst)
    shutil.copy(os.path.join(HERE, "stl", "servo_test.stl"), os.path.join(OUT, "plaka0_tutucu"))
    with open(os.path.join(OUT, "KAYNAK.txt"), "w", encoding="utf-8") as f:
        f.write("EEZYbotARM MK2, tasarım: daGHIZmo, https://www.thingiverse.com/thing:1454048\n"
                "Lisans: Creative Commons BY-NC. servo_test.stl bu projeye aittir.\n")
    print("ok:", OUT)


if __name__ == "__main__":
    main()
