"""3D baskı parçalarının ortak ölçüleri (mm).

Servo ölçüleri Robolink ürün sayfalarından; klon servolarda birkaç onda bir mm oynayabilir.
Deneme parçası basılıp ölçüldükten sonra FIT değerleri güncellenir (bkz. cad/README.md).
"""

# MG996R: gövde 40.9 x 20 x 42.7 (ürün sayfası). Kulak delikleri: gövde boyunca yaklaşık 49-50 mm,
# enine 10 mm (sayfada yok, yaygın değer; deneme parçasında oval delikle doğrulanır).
MG996R = {
    "body_l": 40.9,
    "body_w": 20.0,
    "ear_hole_pitch": 49.5,
    "ear_hole_pitch_range": 3.0,   # oval delik boyu: pitch ± range/2 (48-51 mm)
    "ear_hole_across": 10.0,
}

# SG90 ve MG90S: gövde yaklaşık 22.5-22.8 x 12-12.2. Kulak deliği gövde ekseni üstünde, aralık ~27.5.
MICRO_SERVO = {
    "body_l": 22.8,
    "body_w": 12.2,
    "ear_hole_pitch": 27.8,
    "ear_hole_pitch_range": 1.4,   # 27.1-28.5 mm
}

M3 = {
    "nut_flats": 5.5,              # M3 somun anahtar ağzı
}

# Baskı toleransları (deneme parçasından sonra güncellenecek)
FIT = {
    "servo_slot": 0.3,             # servo yuvası: gövde + bu değer
    "hole_m3_clear": 3.4,          # M3 vidanın rahat geçtiği delik çapı
    "hole_m3_tap": 2.8,            # M3 vidanın plastiğe diş açtığı delik çapı
    "nut_trap_extra": 0.3,         # somun yuvası: anahtar ağzı + bu değer
}

SEGMENTS = 64                      # daire çözünürlüğü
