"""Çekilen fotoğraflardan çalışan modele tek komut: etiketle, eğit, doğrula, modeli yerine koy.

Kullanım: py vision/hizli_egitim.py [--epochs 30] [--imgsz 320]

Önce capture.py ile fotoğraf çekilmiş olmalı. Rapor vision/runs/rapor.txt dosyasına da yazılır.
Karar doğruluğu FAST_MIN_ACCURACY altındaysa model kurulmaz (--yine-de ile kurulur).
"""
import argparse
import time

import autolabel
import config as C
import train as T
from capture import counts


def check_photos():
    n = counts()
    print(f"Fotoğraflar: arka plan {n['bg']}, ok {n['ok']}, hatali {n['hatali']}")
    missing = [f"{c}: {n[c]} var, en az {C.FAST_MIN_PER_CLASS} gerekir" for c in C.CLASSES
               if n[c] < C.FAST_MIN_PER_CLASS]
    if not n["bg"]:
        missing.insert(0, "arka plan yok ('b' tuşu, küp yokken)")
    if missing:
        raise SystemExit("Fotoğraf eksik:\n  " + "\n  ".join(missing) + "\nÇekim: py vision/capture.py")
    return n


def check_labels(photo_count):
    """Etiketlenen kare sayısını denetler; iki sınıf da hem eğitimde hem doğrulamada olmalı."""
    total = 0
    for split in ("train", "val"):
        names = [p.name for p in (C.YOLO_DS / "images" / split).glob("*.jpg")]
        total += len(names)
        for c in C.CLASSES:
            if not any(x.startswith(c + "_") for x in names):
                raise SystemExit(f"'{c}' sınıfından {split} karesi kalmadı: atlanan kare nedenlerine bakın, "
                                 "arka planı ('b') yenileyip biraz daha çekin.")
    if total < photo_count * 0.8:
        print(f"UYARI: {photo_count} karenin yalnız {total} tanesi etiketlendi. Işık değişmiş olabilir.")


def decision_accuracy(weights):
    """Doğrulama karelerinde gerçek karar kuralının doğruluğu: (doğru, yanlış, kararsız)."""
    from ultralytics import YOLO
    from detect import run_folder
    return run_folder(YOLO(str(weights)), C.YOLO_DS / "images" / "val")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--epochs", type=int, default=C.FAST_EPOCHS)
    ap.add_argument("--imgsz", type=int, default=C.FAST_IMGSZ)
    ap.add_argument("--base", default=C.BASE_MODEL, help="başlangıç ağırlığı; yolov8n.yaml = ağırlıksız, sıfırdan (daha çok tur ister)")
    ap.add_argument("--yine-de", action="store_true", help="doğruluk düşük olsa da modeli kur")
    a = ap.parse_args(argv)

    T.check_base(a.base)
    n = check_photos()
    autolabel.main()
    check_labels(n["ok"] + n["hatali"])
    device = T.pick_device()
    print(f"\nEğitim: {a.epochs} tur, {a.imgsz} px, aygıt {device}")
    t0 = time.monotonic()
    # nbs = batch: az karede her yığında ağırlık güncellensin (varsayılan 64 kare biriktirir)
    best = T.train(a.epochs, a.imgsz, C.FAST_BATCH, device, a.base,
                   freeze=0 if str(a.base).endswith(".yaml") else C.FAST_FREEZE, nbs=C.FAST_BATCH, cache="ram")
    minutes = (time.monotonic() - t0) / 60

    lines = T.validate(best, a.imgsz, device)
    right, wrong, none = decision_accuracy(best)
    acc = right / max(right + wrong + none, 1)
    installed = acc >= C.FAST_MIN_ACCURACY or a.yine_de
    lines += [f"Karar doğruluğu (tek kare): {right}/{right + wrong + none} = %{acc * 100:.0f}"
              f"  (yanlış {wrong}, kararsız {none})",
              "Not: doğrulama kareleri aynı çekimdendir; bantta sonuç daha düşük olabilir.",
              f"Eğitim süresi: {minutes:.1f} dk"]
    if installed:
        T.publish(best)
        lines.append(f"Model kuruldu: {C.MODEL_OUT}")
    else:
        lines.append(f"MODEL KURULMADI: doğruluk %{C.FAST_MIN_ACCURACY * 100:.0f} altında. {C.REVIEW} klasöründeki "
                     f"kutulara bakın, daha çok fotoğraf çekin. Aday model: {best}")
    report = "\n".join(lines)
    (C.RUNS / "rapor.txt").write_text(report + "\n", encoding="utf-8")
    print("\n===== RAPOR =====\n" + report)
    return 0 if installed else 1


if __name__ == "__main__":
    raise SystemExit(main())
