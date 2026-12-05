"""Çekilen kareleri arka plan farkıyla otomatik etiketler ve YOLO veri setini kurar.

Kullanım: py vision/autolabel.py

Her ürün karesi, zamanca en yakın arka plan karesiyle karşılaştırılır. İlgi alanındaki en büyük
fark bölgesi ürünün kutusu olur; sınıf klasör adından gelir (ok / hatali). Bant ve kamera sabit,
tek ürün olduğu için elle kutu çizmek gerekmez.

Çıktı:
  data/yolo/images|labels/train|val  ve  data/yolo/data.yaml
  data/review/  kutu çizilmiş kontrol görüntüleri (gözle hızlıca bakın; yanlış kutu varsa
                o kareyi raw klasöründen silip betiği yeniden çalıştırın)
"""
import random
import shutil
import sys

import cv2
import numpy as np

import config as C


def stamp(p):
    # dosya adı: <sinif>_YYYYmmdd_HHMMSS_ffffff.jpg  -> sıralanabilir zaman damgası
    return p.stem.split("_", 1)[1] if "_" in p.stem else p.stem


def find_box(img, bg):
    h, w = img.shape[:2]
    x0, y0, x1, y1 = (int(C.ROI[0] * w), int(C.ROI[1] * h), int(C.ROI[2] * w), int(C.ROI[3] * h))
    k = C.BLUR_KERNEL | 1
    a = cv2.GaussianBlur(img, (k, k), 0).astype(np.int16)
    b = cv2.GaussianBlur(bg, (k, k), 0).astype(np.int16)
    diff = np.abs(a - b).max(axis=2).astype(np.uint8)
    mask = np.zeros_like(diff)
    mask[y0:y1, x0:x1] = (diff[y0:y1, x0:x1] > C.DIFF_THRESHOLD).astype(np.uint8) * 255
    ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (C.MORPH_KERNEL, C.MORPH_KERNEL))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, ker)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, ker, iterations=2)
    cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        return None, "fark yok"
    c = max(cnts, key=cv2.contourArea)
    bx, by, bw, bh = cv2.boundingRect(c)
    frac = bw * bh / (w * h)
    if frac < C.MIN_BOX_FRAC:
        return None, f"kutu çok küçük ({frac:.4f})"
    if frac > C.MAX_BOX_FRAC:
        return None, f"kutu çok büyük ({frac:.2f}); ışık veya kamera değişmiş olabilir, yeni arka plan çekin"
    p = C.BOX_PAD_PX
    bx, by = max(bx - p, 0), max(by - p, 0)
    bw, bh = min(bw + 2 * p, w - bx), min(bh + 2 * p, h - by)
    return (bx, by, bw, bh), None


def main():
    bgs = sorted((C.RAW / "bg").glob("*.jpg"), key=stamp) if (C.RAW / "bg").exists() else []
    if not bgs:
        raise SystemExit("Arka plan karesi yok: capture.py ile 'b' tuşuna basın.")
    bg_stamps = [stamp(p) for p in bgs]
    bg_cache = {}

    items, skipped = [], []
    for ci, cls in enumerate(C.CLASSES):
        for p in sorted((C.RAW / cls).glob("*.jpg")) if (C.RAW / cls).exists() else []:
            s = stamp(p)
            # zamanca en yakın arka plan (dosya adı damgası sözlük sırasıyla karşılaştırılabilir)
            j = min(range(len(bgs)), key=lambda i: abs(int(bg_stamps[i].replace("_", "")) - int(s.replace("_", ""))))
            if j not in bg_cache:
                bg_cache[j] = cv2.imread(str(bgs[j]))
            img = cv2.imread(str(p))
            if img is None or img.shape != bg_cache[j].shape:
                skipped.append((p.name, "okunamadı veya boyut farklı")); continue
            box, err = find_box(img, bg_cache[j])
            if err:
                skipped.append((p.name, err)); continue
            items.append((p, ci, box, img.shape))

    if not items:
        raise SystemExit("Etiketlenecek kare bulunamadı.")
    for d in (C.YOLO_DS, C.REVIEW):
        if d.exists():
            shutil.rmtree(d)
    random.Random(C.SPLIT_SEED).shuffle(items)
    n_val = max(1, int(len(items) * C.VAL_FRACTION))
    per_split = {"train": 0, "val": 0}
    per_cls = {c: 0 for c in C.CLASSES}
    for i, (p, ci, (bx, by, bw, bh), shape) in enumerate(items):
        split = "val" if i < n_val else "train"
        h, w = shape[:2]
        (C.YOLO_DS / "images" / split).mkdir(parents=True, exist_ok=True)
        (C.YOLO_DS / "labels" / split).mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, C.YOLO_DS / "images" / split / p.name)
        cx, cy = (bx + bw / 2) / w, (by + bh / 2) / h
        (C.YOLO_DS / "labels" / split / (p.stem + ".txt")).write_text(
            f"{ci} {cx:.6f} {cy:.6f} {bw / w:.6f} {bh / h:.6f}\n", encoding="utf-8")
        per_split[split] += 1
        per_cls[C.CLASSES[ci]] += 1
        rv = cv2.imread(str(p))
        cv2.rectangle(rv, (bx, by), (bx + bw, by + bh), (0, 255, 0) if ci == 0 else (0, 0, 255), 2)
        cv2.putText(rv, C.CLASSES[ci], (bx, max(by - 6, 12)), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
        C.REVIEW.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(C.REVIEW / p.name), cv2.resize(rv, (rv.shape[1] // 2, rv.shape[0] // 2)))

    yaml = C.YOLO_DS / "data.yaml"
    names = "\n".join(f"  {i}: {c}" for i, c in enumerate(C.CLASSES))
    yaml.write_text(f"path: {C.YOLO_DS.as_posix()}\ntrain: images/train\nval: images/val\nnames:\n{names}\n", encoding="utf-8")

    print(f"Etiketlenen: {len(items)}  (train {per_split['train']}, val {per_split['val']})  sınıflar: {per_cls}")
    print(f"Atlanan: {len(skipped)}")
    for name, why in skipped[:20]:
        print(f"  {name}: {why}")
    if len(skipped) > 20:
        print(f"  ... ve {len(skipped) - 20} tane daha")
    print(f"Kontrol görüntüleri: {C.REVIEW}")
    print(f"Veri seti: {yaml}")
    return 0 if items else 1


if __name__ == "__main__":
    sys.exit(main())
