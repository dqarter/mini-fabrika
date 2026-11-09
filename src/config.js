// Tüm ölçüler, renkler, malzemeler ve yerleşimler burada tanımlanır (1 birim = 1 cm).
// Kaynak: fabrika_maketi_proje.md Bölüm 6. Kod içinde sihirli sayı kullanılmaz.

export const EPS = 0.02; // z-fighting önleyici küçük kaydırma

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
  position: [70, 70, 85],
  target: [0, 4, 0],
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
  magazineGrey: { color: 0x7b828d, roughness: 0.5, metalness: 0.1 },
  pressGrey:    { color: 0x8a8f98, roughness: 0.4, metalness: 0.5 },
  pcbGreen:     { color: 0x0c6b3b, roughness: 0.45, metalness: 0.1 },
  pcbBlue:      { color: 0x1c52a8, roughness: 0.45, metalness: 0.1 },
  pcbBlack:     { color: 0x17171a, roughness: 0.5, metalness: 0.1 },
  servoBlue:    { color: 0x2272d8, roughness: 0.5, metalness: 0.05 },
  relayBlue:    { color: 0x1f6fd0, roughness: 0.4, metalness: 0.05 },
  acrylic:      { color: 0xdfe9f0, roughness: 0.1, metalness: 0, opacity: 0.35 },
  acrylicFrost: { color: 0xeef2f5, roughness: 0.55, metalness: 0, opacity: 0.9 },
  glass:        { color: 0x0d1013, roughness: 0.05, metalness: 0.6 },
  wireRed:      { color: 0xc62828, roughness: 0.6, metalness: 0 },
  wireBlack:    { color: 0x111111, roughness: 0.6, metalness: 0 },
  wireYellow:   { color: 0xe6b800, roughness: 0.6, metalness: 0 },
  wireBlue:     { color: 0x1e5fc4, roughness: 0.6, metalness: 0 },
  wireBrown:    { color: 0x6b3f1d, roughness: 0.6, metalness: 0 },
  wireOrange:   { color: 0xee7a1a, roughness: 0.6, metalness: 0 },
  product:      { color: 0xf0a500, roughness: 0.42, metalness: 0.02 },
  productBad:   { color: 0x8b1a1a, roughness: 0.5, metalness: 0.02 },
  productDark:  { color: 0x2a1c05, roughness: 0.6, metalness: 0 },
  binGreen:     { color: 0x2e7d32, roughness: 0.55, metalness: 0.05 },
  binRed:       { color: 0xc62828, roughness: 0.55, metalness: 0.05 },
  energyRed:    { color: 0xa33a3a, roughness: 0.5, metalness: 0.1 },
  energyDark:   { color: 0x7a2727, roughness: 0.5, metalness: 0.1 },
  serverPurple: { color: 0x7f5fc0, roughness: 0.5, metalness: 0.1 },
  serverDark:   { color: 0x5b3fa0, roughness: 0.5, metalness: 0.1 },
  rackWood:     { color: 0xb08050, roughness: 0.75, metalness: 0 },
  rackDark:     { color: 0x5a3e2b, roughness: 0.8, metalness: 0 },
  armBase:      { color: 0x4a4f57, roughness: 0.45, metalness: 0.6 },
  armPlate:     { color: 0xe4e6e9, roughness: 0.4, metalness: 0.15 },
  gripperPad:   { color: 0x222426, roughness: 0.9, metalness: 0 },
  mqCan:        { color: 0x9aa0a6, roughness: 0.35, metalness: 0.95 },
  ledOffRed:    { color: 0x5a1010, roughness: 0.3, metalness: 0 },
  ledOffYellow: { color: 0x6b4a00, roughness: 0.3, metalness: 0 },
  ledOffGreen:  { color: 0x0f3d17, roughness: 0.3, metalness: 0 },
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

// id, etiket, x, z, zemin rengi, yazı rengi
export const ZONES = [
  { id: 'besleme',  label: 'BESLEME',            x: [-35, -25], z: [-20, -10], color: '#2d6fb8', ink: '#e8f1fb' },
  { id: 'bant',     label: 'ÜRETİM HATTI',       x: [-25, 15],  z: [-20, -14], color: '#2d6fb8', ink: '#e8f1fb' },
  { id: 'enerji',   label: 'ENERJİ + YANGIN',    x: [22, 35],   z: [-20, -4],  color: '#a83232', ink: '#fbeaea' },
  { id: 'depo',     label: 'DEPOLAMA',           x: [-35, 10],  z: [0, 20],    color: '#5f9a35', ink: '#eef7e6' },
  { id: 'server',   label: 'KONTROL + SERVER',   x: [22, 35],   z: [0, 20],    color: '#7a58c0', ink: '#f1ebfb' },
  { id: 'tampon',   label: 'TAMPON',             x: [12, 22],   z: [-2, 4],    color: '#d2a02c', ink: '#2a1f05' },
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

// Bant: 12 V redüktörlü motor, makara çapı 2.4 cm
export const BELT = {
  nominalSpeed: 6,           // cm/s (PWM %100)
  accelTime: 0.25,           // 0'dan nominal hıza (s)
  speedSteps: { yavas: 0.5, normal: 1, hizli: 1.5 },
  // Yan kılavuzlar (rayın üstünde). segments: kılavuz parçaları; aralarındaki boşluk hatalı itici içindir.
  guide: { height: 1.2, thickness: 0.3, segments: [[-24.5, 7.8], [11.4, 12.5]] },
};

// ---------------------------------------------------------------- Konveyör
const BELT_TOP = 3;
export const CONVEYOR = {
  x: [-25, 15],
  beltZ: [-19, -15],
  beltTopY: BELT_TOP,
  beltThickness: 0.2,
  lineZ: -17,                                   // ürünün ilerlediği çizgi
  productY: BELT_TOP + PRODUCT.size[1] / 2,     // 4.2: ürün bant üstüne oturur
  roller: { xs: [-23.8, 13.8], y: 1.8, outerRadius: 1.2, bodyRadius: 1.0,
            shaftRadius: 0.3, shaftZ: [-20.4, -13.6], boltRadius: 0.5, segments: 28 },
  rails: { zA: [-20, -19], zB: [-15, -14], y: [0, 2], slotYs: [0.6, 1.4], slotHeight: 0.4, slotDepth: 0.06 },
  cleatSpacing: 2,                              // bant çıtası aralığı (cm)
  texturePxPerCm: 24,
  returnY: 0.7,                                 // alt dönüş bandı yüksekliği
  motor: {
    axisX: 13.8, axisY: 1.8,
    gearbox: { z: [-14, -11.8], radius: 1.25 },
    can: { z: [-11.8, -8.2], radius: 1.25 },
    cap: { z: [-8.2, -7.6], radius: 1.1 },
    bracket: { x: [12.2, 15.4], z: [-13.4, -9], y: [0.3, 0.6] },
    terminalR: 0.18,
  },
  endPlate: { thickness: 0.3, height: 3.2 },    // rulman yatağı plakası
};

export const FEED = {
  magazine: { x: [-34, -26], z: [-19, -11], y: [0, 9], wall: 0.4, floorY: 3,
              column: { x: -27.9, z: -17 }, stackCount: 2, stackGap: 0.1,
              slotHeight: 2.6,                 // +x duvarındaki çıkış yuvası yüksekliği
              slit: { z: [-14.5, -13.9] },     // itici gövdesinin geçtiği dar yarık (yığının yanında)
              // Yığının arkasındaki tutucu plaka: kürek geri çekilirken üstteki ürünü sürüklemesin
              backGuide: { x: [-29.9, -29.5], z: [-18.6, -15.4] },
              refill: { interval: 2, spawnY: 8.6 } },  // operatör boşalan magazini üstten doldurur
  ramp: { x: [-26, -25], z: [-19, -15], y: [2.6, 3] },
};

// İtici: tepede SG90 servo + krank-kayar mekanizma; yatay kızak ürünü bant başına iter.
// Kızak z=shaft.z çizgisinde x yönünde hareket eder; x = shaft.x + r*cos(a) + sqrt(L^2 - (r*sin(a))^2)
export const PUSHER = {
  shaft: { x: -33.44, z: -14.2, baseY: 9.3 },    // servo mili (kaide üstü); kızak yığının yanından geçer
  bridge: { x: [-33.8, -31], z: [-18.6, -11.4], y: [8.6, 9] },   // magazin duvarları arası kiriş
  plate: { x: [-34.6, -31], z: [-15.7, -12.7], y: [9, 9.3] },
  crank: { radius: 3, rodLength: 6, rodRadius: 0.2 },
  rodY: 12.2,                                    // biyel kolu yüksekliği
  restAngleDeg: 135, pushAngleDeg: 0,            // servo açıları (derece)
  servoRateDegPerSec: 500,                       // SG90: ~0.12 s / 60 derece
  // Kürek ürünün arkasını iter; gövdeye z=shaft.z'de bağlanır, yığınla çarpışmaz
  // Kürek ürün boyunda uzun bir çubuktur: itme bitince üstteki ürün çubuğun üstünde durur,
  // çubuk geri çekilince düşer. frontOffset: ön yüzün kızak ekseninden uzaklığı.
  paddle: { length: 3.9, frontOffset: 0.3, z: [-18.3, -13.9], height: 2.4, y0: 3 },
  stemSize: 0.5,
  retractAfter: 0.15,                            // itme sonrası bekleme (s)
};

export const PRESS = {
  body: { x: [-15, -9], z: [-20, -14], y: [9, 12], radius: 0.4 },
  legs: { xs: [[-15, -14], [-10, -9]], zs: [[-20, -19], [-15, -14]], top: 9 },
  head: { x: [-14, -10], z: [-19, -15], restBottom: 6.5, pressBottom: 5.4, height: 2, padHeight: 0.4 },
  rod: { radius: 0.4, extraUp: 1.0 },
  servo: { y: 12, scale: 1.6 },
};

export const IR = {
  // Işık kapısı: iki direk + üst köprü; ışın z yönünde, ürün geçerken kesilir.
  x: [-2, -1],
  posts: [[-20, -19], [-15, -14]],
  postTop: 7,
  bridge: { z: [-20, -14], y: [6, 7] },
  beamY: 4.2,                                   // ışın yüksekliği (ürün orta hizası)
  module: { size: [0.9, 2.0, 0.9], z: 0.6 },    // ışın modülü (verici/alıcı)
  led: { x: -1.5, z: -17, radius: 0.6, height: 0.4, y0: 7 },
  debounceMs: 20,                               // sensör filtresi
  // Işın kesilince bandı hemen durdurmak ürünü ortalamaz. Ürün ışına yarım boy yaklaşınca
  // ortalı olur; bu yoldan filtre gecikmesi ve yavaşlama mesafesi düşülür (ESP32 yazılımında kalibrasyon).
  stopDelay: (PRODUCT.size[0] / 2 - BELT.nominalSpeed * (0.02 + BELT.accelTime / 2)) / BELT.nominalSpeed,
  beamHalfWidth: 0.15,                          // ışın kalınlığı (cm)
  mergeRadius: 3.5,                             // bu mesafedeki mevcut iz aynı ürün sayılır (cm, ~ürün boyu)
};

// Sahte ESP32 yazılımları ve ağ
export const FIRMWARE = {
  mqttLatency: [0.01, 0.04],                    // ESP32 -> PC mesaj gecikmesi aralığı (s)
  mqttLatencyPc: [0.01, 0.03],                  // PC -> ESP32
  irNoise: 0,                                   // ışın okuma hatası olasılığı (0 = hatasız)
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

// PC tarafı hat denetimi (durum makinesi)
export const LINE = {
  feedGap: 0.5,                 // bant başı boşaldıktan sonra yeni ürün bırakma gecikmesi (s)
};

// Ayırma: OK kapısı (yeşil) bant sonunda z yönünde kayan durdurucudur; açılınca ürün çıkış rampasından
// OK kutusuna kayar. Hatalı kapısı (kırmızı) bandın +z yanında, boşluktan z yönünde kayan itici kürektir;
// hatalı ürünü bant kenarından rampaya, oradan hatalı kutusuna iter. Servo açısı (0..90) kayma oranına çevrilir.
export const GATES = {
  servoRateDegPerSec: 500, servoRangeDeg: 90,
  // OK kapısı: menteşesi (bant sonu, -z kenarı) üstündeki servoyla dönen kanat. Kapalı: z yönünde bandı kapatır;
  // açık: 90 derece dönüp x yönünde -z duvarına yatar (ürün hattı serbest). Servo menteşenin üstündedir (Kol A'nın
  // yolundan uzak: eski kremayer-pinyon sürücüsü kolun yoluna giriyordu).
  ok: { hinge: [15.75, -19.4], length: 4.4, thickness: 0.8, y: [3, 6], openRad: Math.PI / 2, color: 'binGreen',
        mount: { x: [14.4, 17.1], z: [-20.1, -18.7], y: [6, 8.4] } },
  bad: { x: [8, 11.2], y: [3, 5.4], restZ: [-19.9, -19.4], stroke: 4.9, color: 'binRed' },
  // Hatalı küreğinin servo dikmesi ve servo gövdesi (kremayer-pinyon sürücüsü; engel modeli ve görsel için)
  badMount: { column: { x: [12.6, 13.4], z: [-14.8, -14.2], y: [2, 7.8] }, servo: { x: [10.6, 12.9], z: [-14.8, -13.6], y: [5.5, 7.9] } },
  badChute: { x: [7.8, 11.4], z: [-15, -11], topY: 2.85, bottomY: 0.3 },     // bant kenarı -> hatalı kutusu
  // OK çıkış bandı: ana bandın devamı (aynı motor, aynı hız). Ürün bant seviyesinde yatay taşınır ve tampon çubuğuna
  // 6 cm/s ile yavaşça dayanır. Rampalı tasarım ürünü devirdi: dik rampa zemine geçişte ürünü yan yatırdı, yatık rampada
  // ürün rampanın sonunda yarım havada takıldı (tests: ızgara deneyi). lowGuide: +z kenarındaki alçak kılavuz; Kol A'nın
  // yatay yaklaşımı için bu taraf açık (ped alt kenarı y>=3.75 > 3.5).
  outConveyor: { x: [15, 20.7], z: [-19, -15], topY: 3, lowGuide: 0.5, guideThickness: 0.3 },
  // OK kutusu (bölge ve görsel): catch ürünü Kol A'nın tutabileceği mesafede (parmakların arkasına yer kalacak şekilde)
  // durdurur; endWall parmakların ötesinde arka duvardır.
  okBox:  { x: [16, 22], z: [-20, -14], y: [0, 6], wall: 0.3, label: 'OK',
            catch: { x: [20.7, 20.95], y: [3, 5.2] }, endWall: { x: [21.6, 22], y: [0, 6.5] } },
  badBox: { x: [7, 12], z: [-14, -6], y: [0, 3], wall: 0.3, label: 'HATALI' },
  servoSize: 1,                 // kapı mekanizması süs boyutları için ölçek
};

// ESP32 #1 ürün takibi: enkoder gibi bant yolu integre edilir (IR noktası x=IR ortası)
export const SORTING = {
  okOpenX: 11,                  // OK ürün bu konuma gelince kapı açılır (kapı açılma süresi payı)
  okCloseX: 17.5,               // bu konumu geçince OK izi biter
  gateCloseDelay: 1.5,          // iz bittikten sonra kapı bu kadar açık kalır: ürün kutuya yerleşmeden kanat süpürmesin (s)
  pushX: 9.6,                   // hatalı ürün merkezi: itici kürek ortası
  retractAfter: 0.2,            // itme sonrası bekleme (s)
  trackLossX: 22,               // bu konumu aşan izler silinir (kayıp ürün)
};

// Kutular: boşaltma (operatör) süreleri. OK kutusu Kol A gelene kadar geçici olarak boşaltılır.
export const BINS = {
  okEmptyAfter: 60,             // OK kutusunu Kol A boşaltır; tıkanırsa operatör bu sürede alır (s)
  badEmptyAfter: 8,             // operatör hatalı kutusunu boşaltır (s)
};

export const WEBCAM = {
  base: { x: 5, z: -19.5, y: 2 },               // kelepçe konumu (ray üstü)
  headPos: [5, 8, -23],
  headSize: [2, 2, 1.6],
  poleRadius: 0.4,
  poleTop: [5, 7.5, -22.5],
  lookAt: [-1.5, 3.6, -17],   // IR noktasına (kamera noktası) eğik bakar
  // Webcam görüntüsü penceresi (sağ alt köşe)
  view: { fov: 36, near: 0.5, forward: 1.1, size: [300, 225], margin: 12 },
  lensRadius: 0.55,
};


export const ENERGY_FIRE = {
  body: { x: [22, 35], z: [-20, -4], y: [0, 5], wall: 0.5, radius: 0.4 },
  lid: { y: [5, 5.4], inset: 1 },
  oled: { x: [24, 33], z: [-17, -14], y: [5.4, 7.5], screen: [6.4, 1.6], tilt: 0.35 },
  relay: { x: [24, 27], z: [-12, -9], y: [5.4, 7.5] },
  ina219: { x: [29, 33], z: [-12, -9], y: [5.4, 7.5] },
  alarmLed: { x: [33.5, 34.5], z: [-7, -6], y: [5.4, 6.6] },
  buzzer: { x: 28, z: -6.5, radius: 1.3, height: 1, y0: 5.4, holeRadius: 0.3 },
  flame: { x: 31, z: -6.5, y0: 5.4, size: [3.2, 0.16, 1.4] },
  mq2: { x: 24.8, z: -6.5, y0: 5.4, radius: 1.1, height: 1.6 },
  sw420: { x: 31.5, z: -18.6, y0: 5.4, size: [3.2, 0.16, 1.4] },
  screws: { radius: 0.3, inset: 0.8 },
};

export const BUFFER = {
  lower: { x: [12, 20], z: [-2, 4], y: [0, 0.6] },
  upper: { x: [12, 20], z: [-2, 4], y: [0.6, 1.2], recess: { x: [14.4, 17.6], z: [-0.6, 2.6], depth: 0.15 } },
  center: [16, 1],
  sensor: { size: [1.6, 0.3, 1.0], ledRadius: 0.15 },
  guideSize: [1.2, 0.5, 0.25],
  spot: { y: 1.2 },
};

// Tampon plakası IR sensörü: bu bölgede ürün varsa "dolu"
// height: ürün merkezinin plaka üstünden en çok bu kadar yukarıda olması (yansımalı IR yalnızca yakını görür)
export const BUFFER_SENSE = { radius: 1.8, height: 1.7, debounceMs: 30 };

// Tampon bölgesi: iki kol aynı anda bu hacme giremez (ESP32 #2 kilidi ve testle doğrulanır). Kol bağlantılarının
// herhangi bir noktası kutunun içindeyse kol bölgede sayılır. Tavan, kolların yüksek taşıma yüksekliğinin altındadır.
export const BUFFER_ZONE = { x: [10, 22], z: [-4, 6], y: [0, 13] };

// PC tarafı depo denetleyicisi (handshake): OK kutusu -> Kol A -> tampon -> Kol B -> raf
export const STORAGE_CTRL = {
  traySettle: 1.5,          // ürün OK kutusuna girdikten sonra tutulabilir hale gelme süresi (s); kutuda sensör yok
  retries: 2,               // tutulamadı hatasında yeniden deneme sayısı
  retryDelay: 1,            // yeniden deneme bekleme (s)
  feedRecheck: 0.25,        // besleme kapısı kapalıyken yeniden kontrol aralığı (s)
};

// ---------------------------------------------------------------- Kollar
// 3 servolu kol (taban dönüşü, omuz, dirsek) + paralel bağlantılı yatay tutucu (MeArm tarzı).
// Bileğin açısı servo değil mekanik bağdır: tutucu her zaman yatay kalır (bilek = -(omuz + dirsek)).
// Tutucu uzunluğu: bilek eksenine göre pedlerin merkezine (tcp) kadar.
const FINGER_LENGTH = 2.3, GRIPPER_LENGTH = 4, WRIST_OFFSET = 0.9;
export const ARM = {
  base: { radius: 2.2, height: 3, ringRadius: 1.9, ringHeight: 0.6 },
  turntable: { radius: 1.7, height: 0.5 },
  shoulderY: 2.4,                 // dönen tablanın üstünden omuz ekseni yüksekliği
  upperLength: 10.5, foreLength: 10.5, gripperLength: GRIPPER_LENGTH, wristOffset: WRIST_OFFSET,
  tcpOffset: WRIST_OFFSET + GRIPPER_LENGTH - FINGER_LENGTH / 2,   // bilekten ped merkezine (yatay)
  plate: { height: 1.3, thickness: 0.25, gap: 2.4 },
  jointRadius: 1.1,
  fingers: { thickness: 0.35, width: 0.9, length: FINGER_LENGTH, openHalf: 1.9, closedHalf: 0.3 },   // yarım açıklık (cm)
  grip: { ratePerSec: 4 },        // tutucu servosu: açıklık oranı değişim hızı (1/s)
  limits: { shoulder: [-10, 170], elbow: [-165, 10] },                                          // derece (servo 175 derece)
  motion: { vmaxDeg: 140, amaxDeg: 560 },                 // eklem hız/ivme sınırı (derece/s, derece/s^2): MG996R yük altında
  // Yüksek poz: üst kol dik, ön kol yatay. tcp ~14 cm uzakta ve ~16 cm yükseklikte: bütün sahne nesnelerinin
  // (en yüksek raf dikmesi 12.7) üstünde. Kol bu pozda yön değiştirir.
  high: { shoulder: 90 * Math.PI / 180, elbow: -90 * Math.PI / 180 },
};
const DEG = Math.PI / 180;
// home: dinlenme pozu (yaw radyan, shoulder/elbow radyan, grip 0..1). Kollar dinlenirken tampondan uzaktadır.
export const ARM_A = {
  id: 'A', base: [18.5, -8],
  // Taşıma yüksekliği (tcp): iki kol farklı seviyede döner, çalışma alanları kesiştiğinde çarpışmasın. A'nın engelleri
  // alçak (en yüksek 7.9): 10.5; B raf tepelerinin (12.7) üstünde: 15.5.
  carryY: 10.5,
  home: { yaw: Math.atan2(-(-17 - -8), 19.3 - 18.5), shoulder: 100 * DEG, elbow: -140 * DEG, grip: 1 },   // OK kutusuna doğru
};
export const ARM_B = {
  // Taban tampon ile Raf A'nın ortasında: ikisine de ~21.6 cm. Eski değer (3,4): Raf A'ya 30 cm, ulaşılamıyordu.
  id: 'B', base: [-5, 3],
  carryY: 15.5,
  home: { yaw: Math.PI / 2, shoulder: 100 * DEG, elbow: -140 * DEG, grip: 1 },                           // -z'ye doğru (raflardan ve tampondan uzak)
};

// Kol görev noktaları (tcp = ped merkezi). Yaklaşma: hedefe radyal olarak approach kadar geriden yatay girilir.
export const ARM_TASKS = {
  approach: 2.4,                  // tepsi ve tampon için yatay yaklaşma mesafesi (cm): ped boyu (2.3) + pay (dirsek sınırı için kısa)
  rackStandoff: 0.8,              // raf yaklaşması: rafın dışında bu kadar pay bırakılır (cm)
  lift: 1.5,                      // tutma sonrası kaldırma (cm)
  trayPick: { x: 19.2, z: -17, y: 4.9 },       // OK çıkış bandı sonu: ürün tampon çubuğuna dayalı (merkez y=4.2, ped +0.7 yukarıda)
  bufferSpot: { x: 16, z: 1, y: 2.8 },         // tampon: ürün merkezi 2.4; ped 0.4 yukarıda (Kol B'nin bileği plaka kenarına değmesin)
  releaseDrop: 0.2,               // bırakmada ürünün düşeceği yükseklik farkı (cm)
  graspTol: { axis: 0.45, radial: 1.1, vertical: 0.9 },   // tutuş toleransları (cm): parmak ekseni, ped boyu, dikey
  gripStallHalf: 1.0,             // kapanmada yarım açıklık bunun üstünde kalırsa ürün tutuldu sayılır (cm)
  maxAlignDeg: 20,                // ürün ile tutucu yönü arasında izin verilen sapma (derece, 90'a göre mod); paralel tutucu kendisi hizalar
};

// ---------------------------------------------------------------- Depolama
// Raf: merkez, boyut [genişlik, derinlik], rot (radyan, y ekseni etrafında; yerel -z yüzü öne bakar).
// Raflar Kol B tabanının etrafında yay üzerinde ve tabana dönüktür (ön yüzleri tabana bakar): kol hep radyal yönde
// girdiği için bilek rafın eksenine hizalı girer. Eski dizilim (üç düz raf yan yana, x -30..0) Raf B'yi Raf A'nın
// önüne koyuyor ve Raf B/A'ya 39 derece eğik giriş gerektiriyordu (bilek ön dikmelere değiyordu).
const faceBase = (c, base) => Math.atan2(-(base[0] - c[0]), -(base[1] - c[1]));
const RACK_BASE = ARM_B.base;
export const STORAGE = {
  racks: [
    { id: 'A', center: [-25, 9],   size: [8, 8],   rot: faceBase([-25, 9], RACK_BASE) },
    { id: 'B', center: [-14, 15],   size: [7, 6],   rot: faceBase([-14, 15], RACK_BASE) },
    { id: 'C', center: [-2, 16],    size: [8, 6],   rot: faceBase([-2, 16], RACK_BASE) },
  ],
  baseHeight: 0.8,
  shelfTops: [1.5, 6.5, 11.5],   // raf tablası üst yüzü (5 cm aralık: tutucu ve ürün 3.5 cm'ye sığmıyordu)
  shelfThickness: 0.5,
  postSize: 0.5,
  backPanelThickness: 0.2,
  labelSize: [1.8, 0.7],
  productOffsetY: PRODUCT.size[1] / 2,   // ürün merkezi = tabla üstü + 1.2
};

export const SERVER = {
  box: { x: [22, 35], z: [0, 20], y: [0, 6], wall: 0.5 },
  lid: { y: [6, 6.4], inset: 1 },
  fan: { x: 28.5, z: 6, y: 6.5, radius: 2.8, frame: 6.2, frameHeight: 1.1, blades: 7, hubRadius: 0.9, bladeThickness: 0.08 },
  door: { z: [12, 16], y: [1.5, 4], thickness: 0.3, x: 22.2 },
  reed: { size: [0.5, 1.8, 0.5] },
  pc: { x: [24, 30], z: [12, 18], y: [1, 4] },
  dht: { x: 32, z: 4, size: [1.5, 2.5, 1] },
  screws: { radius: 0.3, inset: 0.8 },
};

// ---------------------------------------------------------------- Simülasyon örnekleri (Aşama 1)
export const DEMO_PRODUCTS = {
  rack: [{ cell: 'A1' }, { cell: 'B2' }, { cell: 'C1' }],
};
