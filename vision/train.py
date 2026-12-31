"""YOLOv8n modelini veri setiyle eğitir (CPU'da da çalışır).

Kullanım: py vision/train.py [--epochs 60] [--imgsz 640]

Kısa yol için hizli_egitim.py kullanın (etiketleme + eğitim + rapor tek komutta).
Başlangıç ağırlığı vision/yolov8n.pt dosyasıdır (yaklaşık 6,5 MB, ultralytics/assets v8.4.0).
Dosya yoksa betik indirmez, durur. En iyi model models/urun_denetim.pt olarak kopyalanır.
"""
import argparse
import os
import shutil
from pathlib import Path

import config as C

# ultralytics kendiliğinden paket kurmasın, internete çıkmasın.
os.environ.setdefault("YOLO_AUTOINSTALL", "false")
os.environ.setdefault("YOLO_OFFLINE", "true")

WEIGHTS_URL = "https://github.com/ultralytics/assets/releases/download/v8.4.0/yolov8n.pt"


def check_base(base):
    """.pt ağırlığı yerelde yoksa durur (ultralytics yoksa kendisi indirirdi)."""
    if str(base).endswith(".pt") and not Path(base).exists():
        raise SystemExit(f"Başlangıç ağırlığı yok: {base}\n  Kaynak: {WEIGHTS_URL} (6,5 MB)\n"
                         "  İndirip bu yola koyun.")


def pick_device():
    import torch
    return "0" if torch.cuda.is_available() else "cpu"


def train(epochs, imgsz, batch, device, base=C.BASE_MODEL, **extra):
    """Eğitir, en iyi ağırlığın yolunu döndürür (MODEL_OUT'a dokunmaz)."""
    data = C.YOLO_DS / "data.yaml"
    if not data.exists():
        raise SystemExit("Veri seti yok: önce py vision/autolabel.py")
    check_base(base)
    import torch
    from ultralytics import YOLO   # ağır import, yalnızca eğitimde
    torch.set_flush_denormal(True)   # CPU'da sıfıra çok yakın sayılar işlemi aşırı yavaşlatabilir
    YOLO(str(base)).train(data=str(data), epochs=epochs, imgsz=imgsz, batch=batch, device=device,
                          patience=C.PATIENCE, project=str(C.RUNS), name="urun", exist_ok=True,
                          plots=True, verbose=False, workers=0, **extra)
    return C.RUNS / "urun" / "weights" / "best.pt"


def validate(weights, imgsz, device):
    """Doğrulama ölçülerini satır listesi olarak döndürür."""
    from ultralytics import YOLO
    m = YOLO(str(weights)).val(data=str(C.YOLO_DS / "data.yaml"), imgsz=imgsz, device=device, verbose=False,
                               workers=0, project=str(C.RUNS), name="val", exist_ok=True, plots=False)
    lines = [f"Doğrulama mAP50: {m.box.map50:.3f}  mAP50-95: {m.box.map:.3f}"]
    # m.box.p yalnız doğrulamada bulunan sınıfları içerir
    for i, ci in enumerate(m.box.ap_class_index):
        lines.append(f"  {C.CLASSES[int(ci)]}: kesinlik {m.box.p[i]:.3f}  duyarlılık {m.box.r[i]:.3f}")
    return lines


def publish(weights):
    """Modeli MODEL_OUT'a tek hamlede koyar: çalışan sunucu yarım dosya okumaz."""
    C.MODEL_OUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = C.MODEL_OUT.with_suffix(".tmp")
    shutil.copyfile(weights, tmp)
    os.replace(tmp, C.MODEL_OUT)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--epochs", type=int, default=C.EPOCHS)
    ap.add_argument("--imgsz", type=int, default=C.IMGSZ)
    ap.add_argument("--batch", type=int, default=C.BATCH)
    ap.add_argument("--device", default="cpu")
    ap.add_argument("--base", default=C.BASE_MODEL)
    a = ap.parse_args()
    best = train(a.epochs, a.imgsz, a.batch, a.device, a.base)
    publish(best)
    print(f"\nModel: {C.MODEL_OUT}")
    print("\n".join(validate(C.MODEL_OUT, a.imgsz, a.device)))
    print(f"Eğitim grafikleri: {C.RUNS / 'urun'}")


if __name__ == "__main__":
    main()
