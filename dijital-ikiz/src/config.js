/**
 * Fabrika Maketi Dijital İkiz — Merkezi Yapılandırma
 *
 * Tüm ölçüler (1 birim = 1 cm), koordinatlar, hızlar, süreler, eşikler ve
 * MQTT konu adları yalnızca bu dosyada tanımlanır.
 * Kaynak: fabrika_maketi_proje.md Bölüm 2A.4, Bölüm 10, cad/KOL_EEZYBOTARM_MK2.md ve cad/params.py
 */

// Maket ana tabanı (70 x 40 cm, merkez (0, 0, 0), üst kenar -Z, alt kenar +Z, Y yukarı)
export const BOARD_CONFIG = Object.freeze({
  width: 70,
  depth: 40,
  thickness: 1,
  x: Object.freeze([-35, 35]),
  z: Object.freeze([-20, 20]),
  y: Object.freeze([-1, 0]),
});

// Bölge zeminleri (Spesifikasyon 2A.4)
export const ZONES_CONFIG = Object.freeze({
  productionLine: Object.freeze({
    x: Object.freeze([-30, 22]),
    z: Object.freeze([-20, -6.5]),
    visionX: Object.freeze([-9, 1]),
  }),
  robotArm: Object.freeze({
    x: Object.freeze([-30, 8]),
    z: Object.freeze([-6.5, 19]),
  }),
  controlRoom: Object.freeze({
    x: Object.freeze([22.5, 35]),
    z: Object.freeze([-20, 20]),
  }),
  floorOverlayThickness: 0.15,
});

// Spesifikasyon Bölüm 2A.4 kompakt yerleşim tablosu (birebir)
export const LAYOUT_2A4 = Object.freeze({
  // 1. Konveyör (raylar dahil)
  conveyor: Object.freeze({
    x: Object.freeze([-25, 15]),
    z: Object.freeze([-17, -11]),
    y: Object.freeze([0, 3]),
    beltZ: Object.freeze([-16, -12]),
    productLineZ: -14,
    beltTopY: 3,
    speedCmPerSec: 6,
    // cad/params.py tamamlayıcı ölçüler (mm -> cm)
    beltThickness: 0.1,
    beltWidth: 4.0,
    rollerX: Object.freeze([-23.8, 13.8]),
    rollerDiameter: 2.2,
    rollerLength: 4.4,
    rollerAxisY: 1.8,
    bedMdfThickness: 0.3,
    bedPostX: Object.freeze([-17.0, -11.0, 5.0]),
  }),

  // 2. Bant motoru (redüktörlü)
  beltMotor: Object.freeze({
    x: Object.freeze([12.6, 15]),
    z: Object.freeze([-11, -4.6]),
    y: Object.freeze([0.5, 3]),
    rollerAxisX: 13.8,
  }),

  // 3. İstasyon (kamera + IR + itici)
  station: Object.freeze({
    x: -5,
    z: -14,
  }),

  // 4. IR20 (yansımalı, aşağı bakar)
  stationIr: Object.freeze({
    x: -5,
    z: -14,
    y: 9,
    post: Object.freeze({
      x: Object.freeze([-1.6, -0.8]),
      z: Object.freeze([-19.4, -18.6]),
      y: Object.freeze([0, 10]),
    }),
  }),

  // 5. İtici (SG90/MG90S + krank-kayar)
  pusher: Object.freeze({
    x: Object.freeze([-6, -4]),
    z: Object.freeze([-19.6, -16.2]),
    y: Object.freeze([0, 8.5]),
    shaftZ: -17.3,
    crankCm: 2.8,
    rodCm: 3.5,
    paddleSize: Object.freeze({ x: 2.6, z: 0.8, y: 2 }),
    frontFaceZ: Object.freeze([-16.2, -10.6]),
  }),

  // 6. Alma cebi
  pickupPocket: Object.freeze({
    x: Object.freeze([-7.2, -2.8]),
    z: Object.freeze([-12, -6.7]),
    y: Object.freeze([2, 3.5]),
    platformTopY: 3,
    funnelZ: Object.freeze([-11.7, -10.6]),
    backstopZ: Object.freeze([-7, -6.7]),
    productCenter: Object.freeze({ x: -5, z: -8.8 }),
  }),

  // 7. Cep IR20 (cebin +x yanında, yana bakar)
  pocketIr: Object.freeze({
    x: -2.2,
    z: -8.8,
    y: 3,
  }),

  // 8. Webcam
  webcam: Object.freeze({
    x: Object.freeze([-11, -9]),
    z: Object.freeze([-19, -18]),
    y: Object.freeze([0, 17.5]),
    headCenter: Object.freeze({ x: -10, y: 16.5, z: -18.8 }),
  }),

  // 9. Bozuk kutusu
  rejectBox: Object.freeze({
    x: Object.freeze([15.3, 21.3]),
    z: Object.freeze([-17.5, -10.5]),
    y: Object.freeze([0, 3.5]),
    lowWestWallHeight: 1.5,
  }),

  // 10. Robot kol tabanı (EEZYbotARM MK2)
  robotArmBase: Object.freeze({
    x: -5,
    z: 15,
    y: 0,
    baseRadius: 4.5,
    shoulderY: 10,
    distanceToPocketCm: 23.8,
    approxDistanceToBinCm: 23,
  }),

  // 11. Sağlam haznesi
  goodBin: Object.freeze({
    x: Object.freeze([-26.5, -15.5]),
    z: Object.freeze([-6.5, 3]),
    y: Object.freeze([0, 5]),
    center: Object.freeze({ x: -21, z: -1.75 }),
    dropOffset: Object.freeze({ dx: 2.2, dz: 2 }),
    dropPoints: Object.freeze([
      Object.freeze({ x: -23.2, z: -3.75 }),
      Object.freeze({ x: -18.8, z: -3.75 }),
      Object.freeze({ x: -23.2, z: 0.25 }),
      Object.freeze({ x: -18.8, z: 0.25 }),
    ]),
  }),

  // 12. Kontrol odası
  controlRoom: Object.freeze({
    x: Object.freeze([23, 34.5]),
    z: Object.freeze([-19, 19]),
    y: Object.freeze([0, 6.4]),
    westDoorZ: Object.freeze([8, 12]),
  }),
});

// EEZYbotARM MK2 kinematik ölçüleri ve servo limitleri (2A.4 ve cad/KOL_EEZYBOTARM_MK2.md Bölüm 7.1)
export const ARM_CONFIG = Object.freeze({
  mainArmCm: 13.5,         // 002 mainarm: 135.0 mm
  forearmCm: 14.71,        // 006 horarm: 147.1 mm
  driveBackExtCm: 5.69,    // yatay kolun dirsek arkası uzantısı: 56.9 mm
  parallelogramShortCm: 4.3,
  gripperTipOffsetCm: 7.5, // ön mafsaldan tutucu merkezine yaklaşık 70-80 mm
  pocketTcpY: 4.6,         // cep alma noktasında TCP yüksekliği
  limitsDeg: Object.freeze({
    base: Object.freeze([67.5, 157.5]),      // 2:1 dişliyle ~90 derece
    mainArm: Object.freeze([30, 150]),       // ana kol açısı
    forearmAbs: Object.freeze([-75, 30]),    // ön kol mutlak açısı
    gripper: Object.freeze([0, 54]),         // iki parmak toplam açılma (~2x27 derece)
  }),
  maxJointSpeedDegPerSec: 90,
  maxPickRetries: 2,
});

// Ürün (3 cm ahşap küp) yapılandırması
export const PRODUCT_CONFIG = Object.freeze({
  sizeCm: 3,
  spawnX: -22,
  colors: Object.freeze({
    ok: 0x22c55e,
    defective: 0xef4444,
    unknown: 0xd97706,
  }),
});

// Zamanlama ve simülasyon hız seçenekleri
export const TIMING_CONFIG = Object.freeze({
  decisionTimeoutSec: 5,
  irCenteringDistanceCm: 1.5,
  yoloDelayRangeSec: Object.freeze([0.35, 0.8]),
  defaultDefectRate: 0.25,
  pusherForwardSec: 0.4,
  pusherReturnSec: 0.4,
  simSpeedMultipliers: Object.freeze([0.5, 1, 2, 4]),
  defaultSimSpeed: 1,
  maxFrameDeltaSec: 0.1,
});

// Kontrol odası sensör ve eşik değerleri (ESP32 #2 modeli)
export const ROOM_CONFIG = Object.freeze({
  ambientTempC: 25.0,
  tempNoiseC: 0.25,
  humidityPercent: 48.0,
  humidityNoisePercent: 1.0,
  fanTurnOnTempC: 28.0,
  fanTurnOffTempC: 26.5,
  supplyVoltageV: 12.0,
  idleCurrentA: 0.25,
  conveyorCurrentA: 0.8,
  armActiveCurrentA: 1.15,
  earthquakeThresholdG: 0.35,
  sensorPublishIntervalSec: 1.0,
});

// 3D Sahne ve kamera başlangıç ayarları
export const SCENE_CONFIG = Object.freeze({
  backgroundColor: 0x1a1d24,
  ambientLightColor: 0xffffff,
  ambientLightIntensity: 0.65,
  dirLightColor: 0xffffff,
  dirLightIntensity: 1.1,
  dirLightPosition: Object.freeze({ x: 35, y: 60, z: 40 }),
  camera: Object.freeze({
    fov: 45,
    near: 0.5,
    far: 500,
    initialPosition: Object.freeze({ x: 0, y: 55, z: 58 }),
    lookAt: Object.freeze({ x: 0, y: 2, z: 0 }),
  }),
  grid: Object.freeze({
    size: 80,
    divisions: 16,
    colorCenterLine: 0x4b5563,
    colorGrid: 0x2d3340,
  }),
});

// MQTT konu adları (Spesifikasyon Bölüm 10 ve 2A.3 — değiştirilemez, yeni konu eklenemez)
export const MQTT_TOPICS = Object.freeze({
  FEED_CMD: 'fabrika/besleme/komut',
  CONVEYOR_STATUS: 'fabrika/konveyor/durum',
  CONVEYOR_CMD: 'fabrika/konveyor/komut',
  CONVEYOR_DECISION: 'fabrika/konveyor/karar',
  PRESS_CMD: 'fabrika/pres/komut',
  STORAGE_CMD: 'fabrika/depo/komut',
  STORAGE_STATUS: 'fabrika/depo/durum',
  BUFFER_STATUS: 'fabrika/tampon/durum',
  SERVER_SENSOR: 'fabrika/server/sensor',
  ENERGY_MEASUREMENT: 'fabrika/enerji/olcum',
  ENERGY_CMD: 'fabrika/enerji/komut',
  FIRE_ALARM: 'fabrika/yangin/alarm',
});
