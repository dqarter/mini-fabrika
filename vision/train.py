"""YOLOv8n modelini veri setiyle eğitir (CPU'da da çalışır).

Kullanım: py vision/train.py [--epochs 60] [--imgsz 640]

İlk çalıştırmada ultralytics önceden eğitilmiş yolov8n.pt ağırlığını (yaklaşık 6 MB) indirir.
En iyi model models/urun_denetim.pt olarak kopyalanır.
"""
import argparse
import shutil

import config as C


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--epochs", type=int, default=C.EPOCHS)
    ap.add_argument("--imgsz", type=int, default=C.IMGSZ)
    ap.add_argument("--batch", type=int, default=C.BATCH)
    ap.add_argument("--device", default="cpu")
    a = ap.parse_args()

    from ultralytics import YOLO   # ağır import, yalnızca eğitimde

    data = C.YOLO_DS / "data.yaml"
    if not data.exists():
        raise SystemExit("Veri seti yok: önce py vision/autolabel.py")
    model = YOLO(C.BASE_MODEL)
    res = model.train(data=str(data), epochs=a.epochs, imgsz=a.imgsz, batch=a.batch, device=a.device,
                      patience=C.PATIENCE, project=str(C.RUNS), name="urun", exist_ok=True,
                      plots=True, verbose=False, workers=0)
    best = C.RUNS / "urun" / "weights" / "best.pt"
    C.MODEL_OUT.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(best, C.MODEL_OUT)
    m = YOLO(str(C.MODEL_OUT)).val(data=str(data), imgsz=a.imgsz, device=a.device, verbose=False, workers=0,
                                   project=str(C.RUNS), name="val", exist_ok=True, plots=False)
    print(f"\nModel: {C.MODEL_OUT}")
    print(f"Doğrulama mAP50: {m.box.map50:.3f}  mAP50-95: {m.box.map:.3f}")
    for i, c in enumerate(C.CLASSES):
        print(f"  {c}: kesinlik {m.box.p[i]:.3f}  duyarlılık {m.box.r[i]:.3f}")
    print(f"Eğitim grafikleri: {C.RUNS / 'urun'}")


if __name__ == "__main__":
    main()
