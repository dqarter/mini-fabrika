"""Görüntü denetimi (YOLOv8) ayarları. Sayılar yalnızca burada tanımlanır."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent
# Testlerde veri, model ve eğitim çıktıları başka klasöre yönlendirilebilir.
BASE = Path(os.environ["FABRIKA_VISION_HOME"]) if os.environ.get("FABRIKA_VISION_HOME") else ROOT
DATA = BASE / "data"
RAW = DATA / "raw"              # capture.py çıktısı: raw/bg, raw/ok, raw/hatali
YOLO_DS = DATA / "yolo"         # autolabel.py çıktısı (YOLO biçimi)
REVIEW = DATA / "review"        # kutulu kontrol görüntüleri
RUNS = BASE / "runs"            # eğitim çıktıları
MODEL_OUT = BASE / "models" / "urun_denetim.pt"

# Sınıf sırası YOLO sınıf numarasıdır; değiştirmeyin (model buna göre eğitilir).
CLASSES = ["ok", "hatali"]
# MQTT kararındaki karşılıkları (spesifikasyon Bölüm 10: fabrika/konveyor/karar, OK / HATALI)
DECISION = {"ok": "OK", "hatali": "HATALI"}
DECISION_TOPIC = "fabrika/konveyor/karar"

# Kamera
# Sıra: FABRIKA_KAMERA ortam değişkeni, capture.py'nin hatırladığı numara, yoksa 0.
# Dizüstünde 0 çoğunlukla dahili kameradır; USB webcam 1 olabilir.
CAMERA_FILE = DATA / "kamera.txt"


def _camera_index():
    try:
        return int(os.environ.get("FABRIKA_KAMERA") or CAMERA_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return 0


CAMERA_INDEX = _camera_index()
FRAME_W, FRAME_H = 1280, 720
# İlgi alanı (kamera noktası), görüntü genişliği/yüksekliğine oranla: x0, y0, x1, y1.
# Yalnızca bu alandaki ürün etiketlenir ve değerlendirilir.
ROI = (0.20, 0.15, 0.80, 0.85)

# capture.py
AUTO_INTERVAL_S = 0.4           # otomatik çekimde kare aralığı
JPEG_QUALITY = 92

# autolabel.py (arka plan farkıyla kutu bulma)
DIFF_THRESHOLD = 35             # 0-255 piksel fark eşiği
BLUR_KERNEL = 5
MORPH_KERNEL = 7
MIN_BOX_FRAC = 0.002            # kutu alanı / görüntü alanı alt sınır
MAX_BOX_FRAC = 0.35             # üst sınır (daha büyükse ışık değişmiştir)
BOX_PAD_PX = 4
VAL_FRACTION = 0.2
SPLIT_SEED = 42

# train.py
BASE_MODEL = str(ROOT / "yolov8n.pt")   # nano: CPU'da eğitilebilir, hızlı çıkarım
EPOCHS = 60
IMGSZ = 640
BATCH = 16
PATIENCE = 15

# hizli_egitim.py: az fotoğraf, CPU, kısa süre
FAST_EPOCHS = 30
FAST_IMGSZ = 320
FAST_BATCH = 8
FAST_FREEZE = 10                # hazır ağırlığın omurgası (ilk 10 katman) dondurulur, yalnız baş eğitilir
FAST_MIN_PER_CLASS = 20         # sınıf başına en az fotoğraf
FAST_MIN_ACCURACY = 0.80        # doğrulamada karar doğruluğu bunun altındaysa model kurulmaz

# detect.py (karar kuralı)
CONF_MIN = 0.50                 # bu güvenin altındaki tespitler yok sayılır
HATALI_PRIORITY = True          # aynı karede hatalı tespiti varsa karar HATALI
STABLE_FRAMES = 3               # karar için art arda aynı sonucu veren kare sayısı
