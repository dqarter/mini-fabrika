"""YOLO modeli yokken kullanılan basit görüntü kuralı: bant üstündeki mavi küpü bulur, beyaz işaret arar.

Mavi küp, işaret yok  -> OK
Mavi küp, beyaz işaret -> HATALI
Mavi küp görünmüyorsa karar yok (kart zaman aşımında ürünü hatalı sayar).
Bu yapay zekâ değildir; kararlarda kaynak "renk" yazılır.
"""
import cv2
import numpy as np

# Bandın görüntüdeki bölgesi (genişlik ve yüksekliğe oranla; kamera oynarsa yeniden ayarlanır).
# Cep IR kartı da mavi olduğu için bölge dışı sayılmaz.
BANT = ((0.22, 0.92), (0.50, 0.28), (0.80, 0.28), (0.62, 0.92))
MAVI_ALT, MAVI_UST = (95, 110, 70), (130, 255, 255)   # HSV
BEYAZ_DOYGUNLUK, BEYAZ_PARLAKLIK = 70, 150
KUP_ALAN_ORANI = 0.012       # en küçük küp alanı / görüntü alanı
ISARET_ORANI = 0.07          # küp içindeki beyazın payı bunu geçerse hatalı


def incele(kare):
    """(sonuc, isaret_orani, kutu); küp yoksa (None, 0.0, None)."""
    h, w = kare.shape[:2]
    hsv = cv2.cvtColor(cv2.GaussianBlur(kare, (5, 5), 0), cv2.COLOR_BGR2HSV)
    mavi = cv2.morphologyEx(cv2.inRange(hsv, MAVI_ALT, MAVI_UST), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    bant = np.array([(x * w, y * h) for x, y in BANT], np.float32)
    adaylar = []
    for c in cv2.findContours(mavi, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]:
        x, y, bw, bh = cv2.boundingRect(c)
        if cv2.contourArea(c) >= KUP_ALAN_ORANI * w * h and cv2.pointPolygonTest(bant, (x + bw / 2, y + bh / 2), False) >= 0:
            adaylar.append(c)
    if not adaylar:
        return None, 0.0, None
    kup = max(adaylar, key=cv2.contourArea)
    maske = np.zeros((h, w), np.uint8)
    cv2.drawContours(maske, [cv2.convexHull(kup)], -1, 255, -1)
    maske = cv2.erode(maske, np.ones((9, 9), np.uint8))       # küpün çevresindeki beyaz plaka sayılmasın
    beyaz = (hsv[..., 1] < BEYAZ_DOYGUNLUK) & (hsv[..., 2] > BEYAZ_PARLAKLIK) & (maske > 0)
    oran = float(beyaz.sum()) / max(1, int((maske > 0).sum()))
    return ("HATALI" if oran >= ISARET_ORANI else "OK"), oran, cv2.boundingRect(kup)
