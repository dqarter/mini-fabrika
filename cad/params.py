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

# Baskı toleransları. Deneme parçası ölçümü (2026-12-09, arkadaşın Ender 3 V3, PLA):
#   Düz kenarlar ölçüye tam çıkıyor: servo yuvaları 23.10 x 12.52 (çizim 23.1 x 12.5),
#   41.10 x 20.30 (41.1 x 20.2), 41.22 x 20.47 (41.3 x 20.4); somun yuvaları 5.77 / 6.07 (5.8 / 6.1).
#   Yuvarlak delikler 0.2-0.3 mm dar çıkıyor: 2.5→2.04, 2.8→2.52, 3.1→2.90, 3.4→3.15, 3.7→3.52.
# Bu yüzden yuvarlak delik değerleri "çizilecek çap"tır (baskıda yaklaşık 0.25 mm küçülür).
FIT = {
    "servo_slot": 0.3,             # servo yuvası: gövde + bu değer (servolar gelince denenecek)
    "hole_m3_clear": 3.7,          # basılınca ~3.5: M3 rahat geçer
    "hole_m3_tap": 2.8,            # basılınca ~2.5: M3 plastiğe diş açar
    "nut_trap_extra": 0.3,         # somun yuvası: anahtar ağzı + bu değer (5.77 ölçüldü, M3 somun sıkı oturur)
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
    "edge_gap": 1.0,               # MDF şerit (54 mm) her iki kenarda dudaktan 1 mm boşluklu: elle kesim ±1 mm tolere edilir
    "post_x": (-170.0, -110.0, 50.0),  # destek çiftleri (istasyon x -80..-20 boş kalır)
    # Basılan yatak (MDF yerine, 27 Aralık): iki plaka, ek yeri orta desteğin üstünde
    "x": (-224.0, 124.0),          # yatağın uçları (makara eksenlerinden 14 mm içeride)
    "half_w": 27.0,                # yarı genişlik (54 mm)
    "joint_gap": 1.0,              # iki plaka arası boşluk
    "tab_gap": 1.0,                # tırnak ile destek dudağı arası (bant yönünde)
    "tab_len": 5.0, "tab_out": 3.0,  # tırnak boyu ve kenardan taşması: bant plakayı sürüklemesin
    "chamfer": 0.6,                # üst uç kenarlarının pahı: bant eke takılmasın
}
FIT.update({
    "bearing_press": 0.4,          # rulman yuvası: dış çap + bu değer (basılınca ~+0.15, hafif sıkı geçme)
    "d_shaft": 0.35,               # N20 D mil deliği: mil çapı + bu değer (basılınca ~3.1)
    "m4_clear": 4.7,               # basılınca ~4.45
    "m4_tap": 3.6,                 # basılınca ~3.35: M4 vida plastiğe diş açar
    "wood_screw": 3.7,             # basılınca ~3.45: 3 mm sunta vidası geçer
})

# ---------------------------------------------------------------------------
# İstasyon parçaları (cad/station.py). 2026-12-15.
# Koordinat: maket çerçevesi, mm. X = sim x * 10 (bant yönü), Y = (sim z + 14) * 10 (bant ekseni Y = 0,
# +Y güneye, yani cebe ve kola doğru), Z yukarı. Bu, bant çerçevesiyle (conveyor.py) aynıdır.
# Zeminin kuzey kenarı Y = -60, güney kenarı Y = 340.

# SG90 / SG92R yükseklik ölçüleri (yaygın değerler, servo elde ölçülerek doğrulanacak).
MICRO_SERVO.update({
    "body_h": 22.7,
    "ear_from_bottom": 15.9,       # kulakların alt yüzü, gövde tabanından
    "ear_len": 32.2,               # kulaklar dahil boy
    "shaft_from_end": 5.9,         # çıkış mili merkezi, gövdenin yakın ucundan
    "horn_top": 32.0,              # gövde tabanından takılı kornanın üst yüzüne
    "screw_pilot": 2.0,            # servonun kendi küçük vidası (basılınca ~1.75)
    # Kablo mil tarafındaki kısa kenardan çıkar (elde görüldü, 2026-12-24). Direğin serbest ucu orada açıktır.
    "cable_notch": 6.0,            # yarık genişliği (Z); kablo yaklaşık 4 mm
    "strap": (4.4, 1.0),           # mil tarafındaki kulağı tutan kablo bağının yeri: genişlik (Y), derinlik (Z)
})
# Tek kollu plastik korna (servo kutusundan çıkan). Kola gömülür, servonun mil vidası kolun içinden geçer.
HORN = {
    "hub_d": 7.6, "arm_len": 20.0, "arm_w_root": 6.4, "arm_w_tip": 4.4, "t": 1.8,
    "screw_d": 2.6, "head_d": 5.6, "head_h": 1.4,
}

# IR20 modülü: ölçüsü satıcı sayfasında yok. Yaygın FC-51 tipi kart varsayıldı (TAHMİN, cetvelle ölçülecek).
# Kart düz durur, verici ve alıcı LED'leri kartın ön kenarında, kart düzlemine paralel ileri bakar.
IR_MODULE = {
    "pcb_l": 32.0, "pcb_w": 14.5, "pcb_t": 1.6,
    "led_h": 3.0,                  # LED ekseni, kart üst yüzünden yukarıda
    "fit": 0.6,                    # yuvada kartın iki yanına toplam boşluk
}
ZIP_TIE = {"w": 5.0, "t": 2.4}     # 100'lük paketteki 2,5-3,6 mm kablo bağı için tünel

STATION = {
    "x": -50.0,                    # istasyon merkezi (sim x -5)
    "cube": 30.0,                  # ahşap küp
    "mdf_half": 27.0,              # MDF şerit 54 mm: bant ekseninden ±27
    "mdf_top": 29.0,               # BELT top - thick
    "edge_y": -60.0,               # zemin kuzey kenarı
}

# Sarkaç itici: SG92R mili yatay (X ekseni boyunca), kol 150 mm, kürek ucu yaklaşık ±11 derece salınır.
# Kızak, kremayer, rulman yok; kol doğrudan servo kornasına takılır.
PUSHER = {
    "pivot_y": 1.5, "pivot_z": 182.0,
    "len": 150.0,                  # mil ekseninden kürek altına (kol dikken)
    "lever_x": (-35.0, -30.0),     # kol plakası; doğu yüzünde korna cebi
    "lever_w": 9.0,                # kol genişliği (Y)
    "lever_bottom_z": 40.0,
    "hub_r": 10.0,
    "paddle_x": (-63.0, -35.0),    # küpten (30) biraz dar: cebin boğazından geçer
    "paddle_t": 6.0,               # Y kalınlığı; ön yüz eksenden +3
    "paddle_h": 20.0,
    "front_rest_y": -25.0,         # geri: küpün kuzey yüzü -15, MDF kenarı -27
    "front_push_y": 34.0,          # ileri: küp merkezi Y ~49, cep dayanağına kayar
    "post_y": (-59.0, -47.0),
    "foot": (-40.0, -59.0, -35.0), # ayak: X başlangıcı, Y aralığı
}

# Alma cebi (sim pickupPocket). Platform MDF'ten 0,2 mm alçak: küp basamağa takılmaz, aşağı kayar.
POCKET = {
    "y0": 27.5,                    # MDF kenarı + 0,5
    "x": (-80.0, -20.0), "y1": 76.0,
    "top": 28.8,
    "rail_top": 36.0,              # kenarlar alçak: tutucu parmakları üstten iner
    "throat": 34.0,                # V ağzının dar ucu (iç genişlik), küp 30
    "mouth": 56.0,                 # V ağzının geniş ucu
    "throat_y": 40.0,
    "stop_y": 67.0,                # dayanak iç yüzü: küp merkezi en fazla Y 52
    "wall": 2.0,
    "cube_y": 52.0,                # sim productCenter (-5, -8.8)
    "ir_beam_h": 4.0,              # cep IR ışını platformun bu kadar üstünde (parmaklardan uzak)
}

GOOD_BIN = {"x": (-265.0, -155.0), "y": (75.0, 170.0), "h": 50.0, "wall": 1.6}
REJECT_BOX = {"x": (155.0, 213.0), "y": (-35.0, 35.0), "h": 35.0, "wall": 1.6,
              "ramp_top": 27.0, "ramp_len": 30.0}
CAMERA_MAST = {"x": (-125.0, -95.0), "post_y": (-60.0, -48.0), "shelf_z": 150.0, "shelf_t": 5.0,
               "shelf_y1": -46.0,          # raf ucu: daha ileri uzarsa kameranın görüşünü keser
               "foot_y1": -33.0}           # ayak ucu: bant desteği (x -110) Y -31'de başlar
STATION_IR = {"x": -75.0, "beam_z": 45.0, "front_y": -28.0}

# Rulman yerine basılan burçlar (cad/bushings.py, 2026-12-16). Yavaş dönüş (bant ~50 dev/dk, kol tablası
# ±45 derece) ve hafif yük için yeterli; mil ile burç arasına biraz vazelin sürülür.
BEARING_606 = {"od": 17.0, "w": 6.0, "id": 6.0}
BUSHING = {
    "od_extra": 0.0,               # dış çap rulmanınkiyle aynı: yuvalar rulmana göre çizildi
    "bore_extra": 0.6,             # delik çizimde +0,6 (basılınca ~+0,35): mil rahat döner
    "chamfer": 0.5,                # alt kenar pahı: tabla taşması (fil ayağı) yuvaya girişi zorlaştırmasın
}

# Bilye halkası: kol tablasındaki 6 mm bilyelerin yerine tek parça, oluğun içinde kayar (yuvarlanmaz).
# Oluk ekseni 013_lower_base ve 011_gearmast STL'lerinden ölçüldü: yarıçap 31,0 mm.
# Kesit 6 mm daire, alt ve üstü 45 derecede düzlenmiş (desteksiz basılır). Bilyelerle aynı yükseklikte
# oturur: parçalar arası boşluk bilyeyle 1,68, halkayla 1,62 mm (STL üstünde hesaplandı).
BALL_RING = {"track_r": 31.0, "ball_d": 6.0}
