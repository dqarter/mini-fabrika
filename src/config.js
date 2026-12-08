// Tüm ölçüler, renkler, malzemeler ve yerleşimler burada tanımlanır (1 birim = 1 cm).
// Kaynak: fabrika_maketi_proje.md Bölüm 2A (teslim kapsamı) ve 2A.4 (kompakt koordinat tablosu).
// Kod içinde sihirli sayı kullanılmaz.

export const EPS = 0.02; // z-fighting önleyici küçük kaydırma
const DEG = Math.PI / 180;
const mid = (r) => (r[0] + r[1]) / 2;

// ---------------------------------------------------------------- Görüntü
export const RENDER = {
  background: 0x1b1f27,
  exposure: 1.05,
  envIntensity: 0.55,
  pixelRatioMax: 2,
  shadowMapSize: 2048,
  shadowBias: -0.0004,
  shadowNormalBias: 0.03,
  shadowExtent: 80,
  sunColor: 0xfff4e5,
  sunIntensity: 2.4,
  sunPosition: [40, 90, 50],
  hemiSky: 0xffffff,
  hemiGround: 0x444466,
  hemiIntensity: 0.3,
  grid: { size: 90, divisions: 18, y: -1.05, color: 0x445066, minor: 0x2e3644 },
};

export const CAMERA = {
  fov: 40, near: 1, far: 1000,
  position: [55, 75, 80],
  target: [-2, 4, -2],
};

// ---------------------------------------------------------------- Malzemeler
// color, roughness, metalness; opacity verilirse saydam
export const MATERIALS = {
  wood:         { color: 0xc9a979, roughness: 0.8, metalness: 0 },
  aluminum:     { color: 0xc4c8cd, roughness: 0.35, metalness: 0.9 },
  steel:        { color: 0x8d949b, roughness: 0.3, metalness: 1 },
  darkSteel:    { color: 0x3a3e44, roughness: 0.4, metalness: 0.85 },
  brass:        { color: 0xc9a23a, roughness: 0.3, metalness: 1 },
  rubber:       { color: 0x1b1b1d, roughness: 0.95, metalness: 0 },
  plasticBlack: { color: 0x151517, roughness: 0.45, metalness: 0.05 },
  plasticGrey:  { color: 0x6c727c, roughness: 0.55, metalness: 0.05 },
  plasticWhite: { color: 0xe9eaec, roughness: 0.45, metalness: 0 },
  pcbGreen:     { color: 0x0c6b3b, roughness: 0.45, metalness: 0.1 },
  pcbBlue:      { color: 0x1c52a8, roughness: 0.45, metalness: 0.1 },
  pcbBlack:     { color: 0x17171a, roughness: 0.5, metalness: 0.1 },
  servoBlue:    { color: 0x2272d8, roughness: 0.5, metalness: 0.05 },
  acrylic:      { color: 0xdfe9f0, roughness: 0.1, metalness: 0, opacity: 0.35 },
  glass:        { color: 0x0d1013, roughness: 0.05, metalness: 0.6 },
  wireRed:      { color: 0xc62828, roughness: 0.6, metalness: 0 },
  wireBlack:    { color: 0x111111, roughness: 0.6, metalness: 0 },
  wireYellow:   { color: 0xe6b800, roughness: 0.6, metalness: 0 },
  wireBrown:    { color: 0x6b3f1d, roughness: 0.6, metalness: 0 },
  wireOrange:   { color: 0xee7a1a, roughness: 0.6, metalness: 0 },
  product:      { color: 0xf0a500, roughness: 0.42, metalness: 0.02 },
  productBad:   { color: 0x8b1a1a, roughness: 0.5, metalness: 0.02 },
  productDark:  { color: 0x2a1c05, roughness: 0.6, metalness: 0 },
  binGreen:     { color: 0x2e7d32, roughness: 0.55, metalness: 0.05 },
  binRed:       { color: 0xc62828, roughness: 0.55, metalness: 0.05 },
  roomPurple:   { color: 0x7f5fc0, roughness: 0.5, metalness: 0.1 },
  roomDark:     { color: 0x5b3fa0, roughness: 0.5, metalness: 0.1 },
  printOrange:  { color: 0xe8772e, roughness: 0.55, metalness: 0 },   // 3D baskı PLA (kol)
  printGrey:    { color: 0x55595f, roughness: 0.6, metalness: 0 },
  gripperPad:   { color: 0x222426, roughness: 0.9, metalness: 0 },
};

// ---------------------------------------------------------------- Taban ve bölgeler
export const WORLD = {
  x: [-35, 35], z: [-20, 20], y: [-1, 0],
  cornerRadius: 0.3,
  screwInset: 1.2, screwRadius: 0.35, screwHeight: 0.15,
  zoneY: 0.3,
  zoneBorder: 0.35,        // bölge zemini çerçeve kalınlığı
  pxPerCm: 16,             // zemin dokusu çözünürlüğü
};

// Spesifikasyon 2A.1: üretim alanı (hat + kol), görüntü izleme (istasyon), server ve kontrol odası.
// id, etiket, x, z, zemin rengi, yazı rengi
export const ZONES = [
  { id: 'hat',     label: 'ÜRETİM HATTI',    x: [-30, -9], z: [-20, -6.5], color: '#2d6fb8', ink: '#e8f1fb' },
  { id: 'goruntu', label: 'GÖRÜNTÜ İZLEME',  x: [-9, 1],   z: [-20, -6.5], color: '#d2a02c', ink: '#2a1f05' },
  { id: 'hat2',    label: '',                x: [1, 22],   z: [-20, -6.5], color: '#2d6fb8', ink: '#e8f1fb' },
  { id: 'kol',     label: 'ROBOT KOL',       x: [-30, 8],  z: [-6.5, 19],  color: '#5f9a35', ink: '#eef7e6' },
  { id: 'oda',     label: 'KONTROL ODASI',   x: [22.5, 35], z: [-20, 20],  color: '#7a58c0', ink: '#f1ebfb' },
];

// ---------------------------------------------------------------- Ürün
export const PRODUCT = {
  size: [3, 2.4, 3],
  cornerRadius: 0.25,
  recessRadius: 0.8, recessDepth: 0.15,   // üstteki girinti
  labelSize: [1.8, 1.0],                  // yan etiket
};

// ---------------------------------------------------------------- Zamanlama ve fizik
export const TIMING = {
  fixedStep: 1 / 120,        // fizik ve çekirdek adımı (s)
  maxStepsPerFrame: 16,      // kare başına en çok adım (yavaş cihazda sarkmayı sınırlar)
  simSpeed: 1,               // simülasyon hızı çarpanı (1 = gerçek zaman)
  simSpeeds: [0.5, 1, 2, 4], // arayüzden seçilebilir hızlar
};

export const PHYSICS = {
  gravity: -981,             // cm/s^2
  product: { massG: 8, friction: 0.45, restitution: 0.05, linearDamping: 0.02, angularDamping: 0.6 },
  belt: { friction: 0.9 },   // bant yüzeyi (lastik) sürtünme katsayısı
  steel: { friction: 0.35 }, // metal/plastik yüzeyler
  board: { friction: 0.5 },
  contactTolerance: 0.35,    // bant temas kontrolü için yükseklik toleransı (cm)
  ccd: true,
};

// ---------------------------------------------------------------- İstasyon (kamera + IR + itici aynı x'te)
// Ürün IR noktasında durur, kamera görür, YOLOv8 karar verir. OK ise itici ürünü +z yönünde alma cebine iter.
export const STATION_X = -5;

// Bant: 12 V redüktörlü motor (L298N), makara çapı 2.4 cm
export const BELT = {
  nominalSpeed: 6,           // cm/s (PWM %100)
  accelTime: 0.25,           // 0'dan nominal hıza (s)
  speedSteps: { yavas: 0.5, normal: 1, hizli: 1.5 },
  // Yan kılavuzlar (rayın üstünde, parçalı). -z: itici küreğinin geçtiği boşluk; +z: ürünün cebe geçtiği boşluk.
  guide: {
    height: 1.2, thickness: 0.3,
    minusZ: [[-24.5, STATION_X - 1.6], [STATION_X + 1.6, 14.5]],
    plusZ: [[-24.5, STATION_X - 2.2], [STATION_X + 2.2, 14.5]],
  },
};

// ---------------------------------------------------------------- Konveyör
const BELT_TOP = 3;
export const CONVEYOR = {
  x: [-25, 15],
  beltZ: [-16, -12],
  beltTopY: BELT_TOP,
  beltThickness: 0.2,
  lineZ: -14,                                   // ürünün ilerlediği çizgi
  productY: BELT_TOP + PRODUCT.size[1] / 2,     // 4.2: ürün bant üstüne oturur
  roller: { xs: [-23.8, 13.8], y: 1.8, outerRadius: 1.2, bodyRadius: 1.0,
            shaftRadius: 0.3, shaftZ: [-17.4, -10.6], boltRadius: 0.5, segments: 28 },
  rails: { zA: [-17, -16], zB: [-12, -11], y: [0, 2], slotYs: [0.6, 1.4], slotHeight: 0.4, slotDepth: 0.06 },
  cleatSpacing: 2,                              // bant çıtası aralığı (cm)
  texturePxPerCm: 24,
  textureTileCm: 36,                            // bant dokusunun bir tekrarının boyu (cm)
  returnY: 0.7,                                 // alt dönüş bandı yüksekliği
  motor: {
    axisX: 13.8, axisY: 1.8,
    gearbox: { z: [-11, -8.8], radius: 1.25 },
    can: { z: [-8.8, -5.2], radius: 1.25 },
    cap: { z: [-5.2, -4.6], radius: 1.1 },
    bracket: { x: [12.2, 15], z: [-10.4, -6], y: [0.3, 0.6] },
    terminalR: 0.18,
  },
  endPlate: { thickness: 0.3, height: 3.2 },    // rulman yatağı plakası
};

// İtici: SG90 + krank-kayar. Servo bandın -z tarafında, kaide üstünde; kürek z yönünde kayar.
// Kızak pimi z = shaftZ + r*cos(a) + sqrt(L^2 - (r*sin(a))^2). Dinlenme 180 derece, itme 0 derece.
export const PUSHER = {
  shaft: { x: STATION_X, z: -17.3 },
  servoBaseY: 5.4,                               // servo gövdesi tabanı (kürek bunun altından geçer)
  pedestal: { x: [STATION_X - 1, STATION_X + 1], z: [-19.6, -18.1], y: [0, 5.4] },
  crank: { radius: 2.8, rodLength: 3.5, rodRadius: 0.18 },
  restAngleDeg: 180, pushAngleDeg: 0,            // servo açıları (derece)
  servoRateDegPerSec: 500,                       // SG90: ~0.12 s / 60 derece
  // Kürek: pim küreğin ortasında; frontOffset ön yüzün pimden uzaklığı (+z)
  paddle: { width: 2.6, depth: 0.8, frontOffset: 0.4, y: [3.2, 5.2] },
  stemSize: 0.45,
  retractAfter: 0.15,                            // itme sonrası bekleme (s)
};

// Alma cebi (bandın +z yanında, bant yüksekliğinde): kısa huni duvarları, açık yanlar (parmak boşluğu), alçak arka dayama
const POCKET_X = [STATION_X - 2.2, STATION_X + 2.2];
export const POCKET = {
  platform: { x: POCKET_X, z: [-12, -7], y: [2, BELT_TOP - EPS] },
  funnel: { thickness: 0.35, z: [-11.7, -10.6], y: [2, 4.6] },
  stop: { x: POCKET_X, z: [-7, -6.7], y: [BELT_TOP - EPS, 3.5] },
  center: [STATION_X, -8.8],                     // ürünün cepte beklenen merkezi (x, z)
  // Cep IR sensörü (IR20, yan duvarda): ürün merkezi bu kutunun içindeyse "dolu"
  sense: { radius: 1.8, yMax: BELT_TOP + PRODUCT.size[1] / 2 + 1.2, debounceMs: 30 },
  sensor: { x: POCKET_X[1] + 0.6, size: [0.9, 1.4, 1.6] },
};

// IR20 yansımalı sensör: istasyonun üstünde, aşağı bakar. Konsol bandın -z tarafındaki direkten gelir.
export const IR = {
  x: STATION_X,
  rayTop: 9,                                    // ışın başlangıcı (modül alt yüzü)
  rayBottom: BELT_TOP + 0.1,                    // ışın bandın hemen üstünde biter
  post: { x: [-1.6, -0.8], z: [-19.4, -18.6], y: [0, 10] },
  armZ: { x: [-1.6, -0.8], z: [-19.4, -13.6], y: [9.4, 10] },
  armX: { x: [STATION_X - 0.6, -0.8], z: [-14.4, -13.6], y: [9.4, 10] },
  module: { size: [1.4, 0.4, 2.0] },
  debounceMs: 20,                               // sensör filtresi
  // Işın kesilince bandı hemen durdurmak ürünü ortalamaz. Ürün ışına yarım boy yaklaşınca
  // ortalı olur; bu yoldan filtre gecikmesi ve yavaşlama mesafesi düşülür (ESP32 yazılımında kalibrasyon).
  stopDelay: (PRODUCT.size[0] / 2 - BELT.nominalSpeed * (0.02 + BELT.accelTime / 2)) / BELT.nominalSpeed,
};

// Sahte ESP32 yazılımları ve ağ
export const FIRMWARE = {
  mqttLatency: [0.01, 0.04],                    // ESP32 -> PC mesaj gecikmesi aralığı (s)
  mqttLatencyPc: [0.01, 0.03],                  // PC -> ESP32
  // Karar zaman aşımı (spec 2A.2): bant durduktan sonra bu sürede OK gelmezse bant devam eder,
  // ürün bozuk kutusuna düşer (hatalı, model yanıt vermedi, bağlantı koptu).
  decisionTimeout: 5,
};

// Sahte YOLOv8 denetimi (gerçek model yerine). Ürünün gerçek durumu üretimde belirlenir,
// "model" bunu doğruluk oranıyla görür; yanılırsa güven skoru düşük olur.
export const INSPECTION = {
  defectRate: 0.25,             // yeni ürünün hatalı olma olasılığı (panelden ayarlanır)
  accuracy: 0.95,               // modelin doğru sınıflama olasılığı
  captureTime: 0.25,            // kare yakalama (s)
  inferenceTime: [0.08, 0.25],  // çıkarım süresi aralığı (s)
  confidence: { correct: [0.82, 0.99], wrong: [0.5, 0.74] },
  retries: 2,                   // kamerada ürün görülmezse yeniden deneme sayısı
  retryDelay: 0.3,              // yeniden deneme bekleme (s)
  snapshotRadius: 2.5,          // kamera noktasına bu kadar yakın ürün "görünür" (cm)
  labels: { ok: 'OK', bad: 'HATALI' },
};

// Operatör: ürünü bant başına elle koyar (spec 2A.2). Önceki ürün istasyonu geçmeden yenisini koymaz.
export const OPERATOR = {
  spawnX: -21.5,
  dropHeight: 0.3,              // ürün bandın bu kadar üstünden bırakılır (cm)
  interval: 3,                  // iki ürün arası en kısa süre (s)
  clearAfterX: STATION_X + PRODUCT.size[0],   // bu x'in gerisinde bantta ürün varsa yeni ürün konmaz
};

// Bozuk kutusu: bant sonunda, ürün banttan düşer. -x duvarı alçak (ürün üstünden kayar).
export const DEFECT_BOX = { x: [15.3, 21.3], z: [-17.5, -10.5], y: [0, 3.5], wall: 0.3, lowWallY: 1.5, label: 'BOZUK' };
// Sağlam haznesi: kol ürünü üstten bırakır
export const GOOD_BIN = { x: [-26.5, -15.5], z: [-6.5, 3], y: [0, 5], wall: 0.3, label: 'SAĞLAM' };
// Kutular operatör tarafından boşaltılır (s)
export const BINS = { emptyAfter: 12 };

// Webcam: bandın -z tarafında kelepçe, eğik gooseneck; istasyona yukarıdan eğik bakar (itici ve IR konsolu görüşü kesmez)
export const WEBCAM = {
  base: { x: -11, z: -18.6, y: 2 },             // kelepçe konumu (ray arkası, istasyonun akış yukarısı)
  poleTop: [-11, 15.5, -18.8],
  headPos: [-10, 16.5, -18.8],
  headSize: [2, 2, 1.6],
  poleRadius: 0.4,
  lookAt: [STATION_X, CONVEYOR.productY, CONVEYOR.lineZ],
  // Webcam görüntüsü penceresi (sağ alt köşe)
  view: { fov: 48, near: 0.5, forward: 1.1, size: [300, 225], margin: 12 },
  lensRadius: 0.55,
};

// ---------------------------------------------------------------- Robot kol (EEZYbotARM MK2)
// Ölçüler cad/KOL_EEZYBOTARM_MK2.md Bölüm 7'den. Ana kol 13.5 cm, ön kol 14.7 cm. Paralel bağ tutucuyu yatay tutar.
// Taban 2:1 dişli ile döner: 180 derecelik servo ~90 derece taban dönüşü verir.
// MK2'de dirsek servosu ön kolun mutlak açısını (yatayla) sürer; sınırlar bu yüzden mutlak açıdır.
// Sınırlar STL'den tahmindir: baskıdan sonra ölçülüp güncellenecek.
const FINGER_LENGTH = 3, WRIST_OFFSET = 1.5, GRIPPER_LENGTH = 7.5;
export const ARM = {
  id: 'A',
  base: [STATION_X, 15],          // taban ekseni (x, z): cebe ~24 cm, hazneye ~23 cm
  baseBody: { radius: 4.5, height: 4 },
  turntable: { radius: 4, height: 1.5 },
  shoulderY: 4.5,                 // dönen tablanın üstünden omuz ekseni yüksekliği (omuz: 10 cm)
  upperLength: 13.5, foreLength: 14.7, gripperLength: GRIPPER_LENGTH, wristOffset: WRIST_OFFSET,
  tcpOffset: WRIST_OFFSET + GRIPPER_LENGTH - FINGER_LENGTH / 2,   // bilekten ped merkezine (yatay): 7.5
  link: { width: 1.6, thickness: 0.6, gap: 3.2 },
  jointRadius: 1.1,
  fingers: { thickness: 0.4, width: 1.2, length: FINGER_LENGTH, openHalf: 2.4, closedHalf: 0.3 },   // yarım açıklık (cm)
  grip: { ratePerSec: 4 },        // tutucu servosu (SG90): açıklık oranı değişim hızı (1/s)
  // derece. yaw: taban, shoulder: ana kolun yatayla açısı, forearm: ön kolun yatayla (mutlak) açısı
  limits: { yaw: [67.5, 157.5], shoulder: [30, 150], forearm: [-75, 30] },
  motion: { vmaxDeg: 140, amaxDeg: 560 },   // eklem hız/ivme sınırı (derece/s, derece/s^2): MG996R yük altında
  // Dinlenme pozu: ana kol dik, ön kol yatay, tutucu açık, taban ortada
  home: { yaw: 112.5 * DEG, shoulder: 90 * DEG, elbow: -90 * DEG, grip: 1 },
  carryY: 10,                     // taşıma yüksekliği (tcp): cep ve hazne arasında bu yükseklikte döner
};

// Kol görev noktaları (tcp = ped merkezi)
export const ARM_TASKS = {
  // Cep: ürün merkezi y 4.2; ped 0.4 yukarıda (parmak altı platformdan, tutucu gövdesi dayamadan uzak)
  pocketPick: { x: POCKET.center[0], y: CONVEYOR.productY + 0.4, z: POCKET.center[1] },
  binDrop: { x: mid(GOOD_BIN.x), y: 7.2, z: mid(GOOD_BIN.z) }, // hazne ortası, bırakma yüksekliği: parmak altı duvarın (5 cm) üstünde
  // Bırakma noktaları (ortaya göre x, z): kol sırayla dolaşır, ürünler üst üste yığılmaz
  binSlots: [[-2.2, -2], [2.2, -2], [-2.2, 2], [2.2, 2]],
  graspTol: { axis: 0.45, radial: 1.1, vertical: 0.9 },   // tutuş toleransları (cm): parmak ekseni, ped boyu, dikey
  gripStallHalf: 1.0,             // kapanmada yarım açıklık bunun üstünde kalırsa ürün tutuldu sayılır (cm)
  maxAlignDeg: 20,                // ürün ile tutucu yönü arasında izin verilen sapma (derece, 90'a göre mod)
};

// PC tarafı kol denetimi: cep dolu -> kol görevi
export const ARM_CTRL = {
  retries: 2,                   // tutulamadı hatasında yeniden deneme sayısı
  retryDelay: 1,                // yeniden deneme bekleme (s)
};

// ---------------------------------------------------------------- Kontrol odası (ESP32 #2)
// ADXL345 (deprem), INA219 (enerji), OLED, DHT22 + fan, kapı reed, buzzer, LED. İki ESP32 kartı burada.
export const ROOM = {
  box: { x: [23, 34.5], z: [-19, 19], y: [0, 6], wall: 0.5 },
  lid: { y: [6, 6.4], inset: 0.4 },
  door: { z: [8, 12], y: [1.5, 4.5], thickness: 0.3 },     // batı duvarında, menteşe z[0]
  reed: { size: [0.5, 1.8, 0.5] },
  boards: [                                                 // iç tabanda: [x, z, genişlik, derinlik, etiket, renk]
    { x: 26.5, z: -14, size: [5.2, 2.8], label: 'ESP32 #1', mat: 'pcbBlack' },
    { x: 26.5, z: -7, size: [5.2, 2.8], label: 'ESP32 #2', mat: 'pcbBlack' },
    { x: 31.5, z: -14, size: [2.6, 2.2], label: 'INA219', mat: 'pcbBlue' },
    { x: 31.5, z: -7, size: [2.0, 1.5], label: 'ADXL345', mat: 'pcbBlue' },
    { x: 27, z: 0, size: [4.4, 4.4], label: 'L298N', mat: 'pcbBlack' },
  ],
  dht: { x: 32, z: 2, size: [1.5, 2.5, 1] },
  fan: { x: 28.5, z: 9, radius: 2.8, frame: 6.2, frameHeight: 1.1, blades: 7, hubRadius: 0.9, bladeThickness: 0.08 },
  oled: { x: [24.5, 30.5], z: [14.5, 17.5], y: [6.4, 8], screen: [4.6, 1.2] },
  buzzer: { x: 32.5, z: 15, radius: 1.2, height: 0.9 },
  led: { x: 32.5, z: 11.5, radius: 0.5 },
  screwRadius: 0.3,
};
