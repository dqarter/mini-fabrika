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

# Bant (spesifikasyon 2A.4: bant x[-25,15] cm, genişlik 4 cm, bant üstü 3 cm, makara eksenleri x -23.8 ve 13.8 cm).
# CAD ekseni: x bant yönü, y bant enine (simülasyonda z), z yukarı. Ölçüler mm.
BELT = {
    "top": 30.0,                   # bant üst yüzü, zeminden
    "thick": 1.0,                  # bant malzemesi kalınlığı (tahmin; gelince ölçülür)
    "width": 40.0,
    "roller_x": (-238.0, 138.0),   # gergi makarası, sürücü makara
}
ROLLER = {
    "d": 22.0,                     # orta çap; makara üstü 29 + bant 1 = 30
    "crown": 0.6,                  # uçlarda çap bu kadar küçük: bant ortada kalır
    "len": 44.0,
    "axis_h": 18.0,                # eksen yüksekliği = top - thick - d/2
    "end_gap": 1.5,                # makara ucu ile yan yanak arası (pul)
}
BEARING_624 = {"od": 13.0, "w": 5.0, "id": 4.0}
# N20 redüktörlü motor (yaygın ölçüler; gelince ölçülür): redüktör 12 x 10, motor gövdesi yaklaşık 15 mm,
# mil 3 mm D kesitli (düz yüz 2.5), mil boyu yaklaşık 10 mm, ön göbek ø4.
N20 = {
    "w": 12.0, "h": 10.0, "len": 26.0,
    "shaft_d": 3.0, "shaft_flat": 2.5, "shaft_len": 10.0, "boss_d": 4.0,
}
BED = {
    "mdf_t": 3.0,                  # bant yatağı MDF kalınlığı
    "post_x": (-170.0, -110.0, 50.0),  # destek çiftleri (istasyon x -80..-20 boş kalır)
}
FIT.update({
    "bearing_press": 0.15,         # rulman yuvası: dış çap + bu değer
    "m4_clear": 4.4,
    "m4_tap": 3.5,                 # M4 vida plastiğe diş açarak tutunur
    "wood_screw": 3.4,             # 3 mm ağaç (sunta) vidası geçiş deliği
})
