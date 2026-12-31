"""Eğitilmiş modelle canlı denetim veya klasördeki görüntülerin değerlendirilmesi.

Kullanım:
  py vision/detect.py                     webcam, canlı pencere; karar JSON olarak yazdırılır
  py vision/detect.py --source <klasör>   klasördeki görüntüler; sınıf doğruluğu raporlanır
                                          (dosya adı ok_ veya hatali_ ile başlıyorsa)

Karar yükü `fabrika/konveyor/karar` konusundakiyle aynıdır: {"sonuc", "guven", "urun_id"}.
MQTT bağlantısı sunucu aşamasında eklenecek; şimdilik yük ekrana yazılır.
"""
import argparse
import json
from pathlib import Path

import cv2

import config as C
from decision import Det, Stabilizer, frame_decision


def to_dets(result):
    h, w = result.orig_shape
    out = []
    for b in result.boxes:
        x0, y0, x1, y1 = b.xyxy[0].tolist()
        out.append(Det(C.CLASSES[int(b.cls)], float(b.conf), (x0 + x1) / 2 / w, (y0 + y1) / 2 / h,
                       (x0 / w, y0 / h, x1 / w, y1 / h)))
    return out


def draw(img, dets, sonuc):
    h, w = img.shape[:2]
    x0, y0, x1, y1 = C.ROI
    cv2.rectangle(img, (int(x0 * w), int(y0 * h)), (int(x1 * w), int(y1 * h)), (0, 200, 0), 1)
    for r in dets:
        color = (0, 200, 0) if r.cls == "ok" else (0, 0, 255)
        if r.box:
            cv2.rectangle(img, (int(r.box[0] * w), int(r.box[1] * h)), (int(r.box[2] * w), int(r.box[3] * h)), color, 2)
        cv2.circle(img, (int(r.cx * w), int(r.cy * h)), 6, color, -1)
        cv2.putText(img, f"{r.cls} {r.conf:.2f}", (int(r.cx * w) + 8, int(r.cy * h)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)
    if sonuc:
        cv2.putText(img, sonuc, (10, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.2,
                    (0, 200, 0) if sonuc == "OK" else (0, 0, 255), 3)
    return img


def run_folder(model, folder: Path):
    files = sorted([p for p in folder.iterdir() if p.suffix.lower() in (".jpg", ".jpeg", ".png")])
    right = wrong = none = 0
    for p in files:
        res = model.predict(str(p), conf=C.CONF_MIN, verbose=False)[0]
        sonuc, guven = frame_decision(to_dets(res))
        truth = next((C.DECISION[c] for c in C.CLASSES if p.name.startswith(c + "_")), None)
        if truth is None:
            print(f"{p.name}: {sonuc} {guven:.2f}"); continue
        if sonuc is None:
            none += 1
        elif sonuc == truth:
            right += 1
        else:
            wrong += 1; print(f"  YANLIŞ {p.name}: beklenen {truth}, çıkan {sonuc} ({guven:.2f})")
    total = right + wrong + none
    if total:
        print(f"Doğru {right}/{total}, yanlış {wrong}, kararsız {none}")
    return right, wrong, none


def run_camera(model, cam):
    cap = cv2.VideoCapture(cam, cv2.CAP_DSHOW)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, C.FRAME_W)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, C.FRAME_H)
    if not cap.isOpened():
        raise SystemExit(f"Kamera açılamadı (indeks {cam})")
    stab, urun_id, shown = Stabilizer(), 0, None
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        dets = to_dets(model.predict(frame, conf=C.CONF_MIN, verbose=False)[0])
        sonuc, guven = frame_decision(dets)
        out = stab.push(sonuc, guven)
        if sonuc is None:
            shown = None
        if out:
            urun_id += 1
            out["urun_id"] = urun_id
            shown = out["sonuc"]
            print(C.DECISION_TOPIC, json.dumps(out, ensure_ascii=False), flush=True)
        cv2.imshow("denetim (q: cikis)", draw(frame, dets, shown))
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break
    cap.release()
    cv2.destroyAllWindows()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=str(C.MODEL_OUT))
    ap.add_argument("--source", help="görüntü klasörü (verilmezse webcam)")
    ap.add_argument("--camera", type=int, default=C.CAMERA_INDEX)
    a = ap.parse_args()
    from ultralytics import YOLO
    model = YOLO(a.model)
    if a.source:
        run_folder(model, Path(a.source))
    else:
        run_camera(model, a.camera)


if __name__ == "__main__":
    main()
