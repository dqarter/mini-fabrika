// Tüm ölçüler, renkler ve yerleşimler burada tanımlanır (1 birim = 1 cm).
// Kaynak: fabrika_maketi_proje.md Bölüm 6. Kod içinde sihirli sayı kullanılmaz.

// Kutu: x aralığı, z aralığı, y aralığı
const b = (x, z, y, color) => ({ x, z, y, color });

export const COLORS = {
  background: 0x1b1f27,
  base: 0xc9b99a,
  blueZone: 0x4f8fd6,
  greenZone: 0x7bb24a,
  purpleZone: 0x9b7ad8,
  redZone: 0xd65a5a,
  yellowZone: 0xe0b040,
  grey: 0x888888,
  darkGrey: 0x555555,
  product: 0xf0a500,
  productBad: 0x8b1a1a,
  armSegment: 0xd9d9d9,
  armJoint: 0x444444,
  grid: 0x445066,
  gridMinor: 0x2e3644,
};

export const WORLD = {
  x: [-35, 35],
  z: [-20, 20],
  baseY: [-1, 0],
  zoneY: [0, 0.3],
  gridSize: 90,
  gridDivisions: 18,
  gridY: -1.05,
};

export const CAMERA = {
  fov: 40,
  near: 1,
  far: 1000,
  position: [70, 70, 85],
  target: [0, 4, 0],
};

export const LIGHTS = {
  hemiSky: 0xffffff,
  hemiGround: 0x444466,
  hemiIntensity: 0.9,
  sunIntensity: 0.8,
  sunPosition: [40, 90, 50],
  shadowMap: 2048,
  shadowExtent: 80,
};

export const ZONES = [
  b([-35, -25], [-20, -10], WORLD.zoneY, COLORS.blueZone),   // besleme
  b([-25, 15], [-20, -14], WORLD.zoneY, COLORS.blueZone),    // bant
  b([22, 35], [-20, -4], WORLD.zoneY, COLORS.redZone),       // enerji + yangın
  b([-35, 10], [0, 20], WORLD.zoneY, COLORS.greenZone),      // depolama
  b([22, 35], [0, 20], WORLD.zoneY, COLORS.purpleZone),      // kontrol + server
  b([12, 22], [-2, 4], WORLD.zoneY, COLORS.yellowZone),      // tampon
];

export const FEED = {
  magazine: b([-34, -26], [-19, -11], [0, 9], 0x6b7280),
  pusher: b([-26, -23], [-15, -13], [4, 5], 0x333333),
};

export const CONVEYOR = {
  belt: b([-25, 15], [-19, -15], [2, 3], 0x2b2b2b),
  sideA: b([-25, 15], [-20, -19], [0, 2], 0x888888),
  sideB: b([-25, 15], [-15, -14], [0, 2], 0x888888),
  rollerXs: [-25, 15],
  rollerZ: -17,
  rollerRadius: 1.2,
  rollerHeight: 4.2,
  rollerColor: 0x555555,
  lineZ: -17,          // ürünün ilerlediği çizgi
  productY: 3.6,       // bant üstünde ürün merkez yüksekliği
};

export const PRESS = {
  body: b([-15, -9], [-20, -14], [6, 9], 0x8e8e8e),
  head: b([-14, -10], [-19, -15], [3, 6], 0x444444),
  headYRange: [3, 6],
};

export const IR = {
  pole: b([-2, -1], [-20, -14], [3, 7], 0x3a3a3a),
  led: { x: -1.5, z: -17, radius: 0.6, height: 0.4, y0: 7, color: 0xd32f2f },
};

export const WEBCAM = {
  head: b([4, 6], [-24, -22], [7, 9], 0x222222),
  pole: b([4.5, 5.5], [-22.5, -18], [2.5, 7], 0x333333),
};

export const GATES = {
  ok: b([15, 16.5], [-19, -17], [3, 6], 0x2e7d32),
  bad: b([15, 16.5], [-15.5, -13.5], [3, 6], 0xc62828),
  okBox: b([17, 22], [-20, -16], [0, 3], 0x2e7d32),
  badBox: b([17, 22], [-14, -10], [0, 3], 0xc62828),
};

export const ENERGY_FIRE = {
  body: b([22, 35], [-20, -4], [0, 5], 0xa33a3a),
  lid: b([23, 34], [-19, -5], [5, 5.4], 0x7a2727),
  oled: b([24, 33], [-17, -14], [5.4, 7.5], 0x1f1f1f),
  relay: b([24, 27], [-12, -9], [5.4, 7.5], 0x2e7d32),
  ina219: b([29, 33], [-12, -9], [5.4, 7.5], 0x3a3a3a),
  alarmLed: b([33.5, 34.5], [-7, -6], [5.4, 6.6], 0xffb300),
  buzzer: { x: 28, z: -6.5, radius: 1.3, height: 1, y0: 5.4, color: 0x111111 },
};

export const BUFFER = {
  plateLower: b([12, 20], [-2, 4], [0, 0.6], 0xa0a0a0),
  plateUpper: b([12, 20], [-2, 4], [0.6, 1.2], 0x666666),
};

// Kol: taban silindiri + sabit poz eklem noktaları (başlangıç görünümü)
export const ARM_COMMON = {
  baseRadius: 2.2,
  baseHeight: 3,
  baseColor: 0x555555,
  segmentRadius: 0.7,
  jointRadius: 1,
  radialSegments: 12,
};
export const ARM_A = { base: [18.5, -8], points: [[17, 6, -13], [16, 5, -6], [16, 2.5, -2]] };
export const ARM_B = { base: [3, 4], points: [[7, 8, 3], [5, 7, 10], [-2, 5, 6]] };

export const STORAGE = {
  racks: [
    { id: 'A', x: [-30, -22], z: [8, 14] },
    { id: 'B', x: [-19, -11], z: [8, 14] },
    { id: 'C', x: [-8, 0], z: [12, 18] },
  ],
  baseHeight: 0.8,
  baseColor: 0x5a3e2b,
  shelfLevels: [0, 3.5, 7],   // her katın alt yüksekliği (taban üstüne eklenir)
  shelfThickness: 0.7,
  shelfInset: 0.5,
  shelfColor: 0xb08050,
  shelfFirstY: 1.4,           // ilk kat ürün tabanı referansı
  productOffsetY: 2,          // rafta y = kat yüksekliği + 2
};

export const SERVER = {
  box: b([22, 35], [0, 20], [0, 6], 0x7f5fc0),
  lid: b([23, 34], [1, 19], [6, 6.4], 0x5b3fa0),
  fan: { x: 28.5, z: 6, y: 6.5, radius: 2.8, thickness: 0.4, color: 0x222222 },
  door: b([22.2, 22.6], [12, 16], [1.5, 4], 0x222222),
  pc: b([24, 30], [12, 18], [1, 4], 0x2e2e2e),
};

// Ürün: 3 x 2.4 x 3 cm
export const PRODUCT = { size: [3, 2.4, 3] };

// Aşama 1: statik örnek ürünler (sonraki aşamalarda akıştan gelecek)
export const DEMO_PRODUCTS = {
  belt: [-20, -4],   // pres kafası (x -14..-10) ile çakışmasın
  rack: [[-26, 11, 1.4], [-15, 11, 1.4], [-4, 15, 1.4]],
};
