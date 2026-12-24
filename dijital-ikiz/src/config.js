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
  thickness: 1.2, // TAHMİN: levha 10-15 mm, ölçülecek
  x: Object.freeze([-35, 35]),
  z: Object.freeze([-20, 20]),
  y: Object.freeze([-1.2, 0]),
});

/**
 * Çekirdek ve MQTT spesifikasyon 2A.4 eksenini kullanır (bant z = -14). Basılan parçalar bu planın
 * aynasına göre üretildi (cad/params.py sol elli eksen), bu yüzden sahnede z ters çevrilir:
 * bant izleyiciye yakın, kol arkada, kontrol odası sağda durur. Çeviri yalnızca buradan yapılır.
 */
export const toSceneZ = (specZ) => -specZ;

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

  // 4. İstasyon IR20 (yansımalı, bandın kuzeyinde ayakta, ışını bandı enine keser)
  stationIr: Object.freeze({
    x: -7.5,
    z: Object.freeze([-20, -17]),
    y: 4.5,
  }),

  // 5. İtici (SG92R sarkaç)
  pusher: Object.freeze({
    x: Object.freeze([-6.3, 0.2]),
    z: Object.freeze([-19.9, -10.6]),
    y: Object.freeze([0, 19.2]),
    pivot: Object.freeze({ y: 18.2, z: -13.85 }),
    swingDeg: 11.3,
    frontFaceZ: Object.freeze([-16.5, -10.6]),
  }),

  // 6. Alma cebi
  pickupPocket: Object.freeze({
    x: Object.freeze([-8, -2]),
    z: Object.freeze([-11.25, -6.4]),
    y: Object.freeze([0, 3.6]),
    platformTopY: 2.88,
    backstopZ: -7.3,
    productCenter: Object.freeze({ x: -5, z: -8.8 }),
  }),

  // 7. Cep IR20 (cebin +x yanında, -x yönüne bakar)
  pocketIr: Object.freeze({
    x: -2.5,
    z: -8.8,
    y: 3.3,
    boardEndX: 0.7,
  }),

  // 8. Webcam
  webcam: Object.freeze({
    x: Object.freeze([-12.5, -9.5]),
    z: Object.freeze([-20, -17.3]),
    y: Object.freeze([0, 17.5]),
    headCenter: Object.freeze({ x: -10, y: 16.5, z: -18.8 }),
  }),

  // 9. Bozuk kutusu
  rejectBox: Object.freeze({
    x: Object.freeze([15.5, 21.3]),
    z: Object.freeze([-17.5, -10.5]),
    y: Object.freeze([0, 3.5]),
    rampTopY: 2.7,
    floorTopY: 0.56, // küp rampanın dibine yaslanır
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
    floorTopY: 0.16,
    center: Object.freeze({ x: -21, z: -1.75 }),
    dropOffset: Object.freeze({ dx: 2.2, dz: 2 }),
    dropPoints: Object.freeze([
      Object.freeze({ x: -23.2, z: -3.75 }),
      Object.freeze({ x: -18.8, z: -3.75 }),
      Object.freeze({ x: -23.2, z: 0.25 }),
      Object.freeze({ x: -18.8, z: 0.25 }),
    ]),
  }),

  // 12. Kontrol odası (kaynak kuzey ucu kapladığı için kısaldı)
  controlRoom: Object.freeze({
    x: Object.freeze([23, 34.5]),
    z: Object.freeze([-4.6, 17]),
    y: Object.freeze([0, 6.5]),
    westDoorZ: Object.freeze([8, 12]),
  }),

  // 13. Dik duran ATX güç kaynağı (yükseklik 8,6 cm TAHMİN; fişi kuzeye, fanı doğuya bakar)
  powerSupply: Object.freeze({
    x: Object.freeze([24.45, 33.1]),
    z: Object.freeze([-20.2, -5.9]),
    y: Object.freeze([0, 15.1]),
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
  carryHoverTcpY: 11.5,    // taşıma sırasında güvenli geçiş yüksekliği
  binReleaseTcpY: 6.5,     // 5 cm hazne duvarı üstünde güvenli bırakma yüksekliği
  gripRetryLiftTcpY: 7.5,  // tutma hatasında kısa kalkış yüksekliği
  gripActionDurationSec: 0.25,
  homeAnglesDeg: Object.freeze({
    baseDeg: 112.5,
    mainArmDeg: 75,
    forearmAbsDeg: -25,
    gripperDeg: 44,
  }),
  gripperOpenDeg: 44,
  gripperClosedDeg: 10,
  limitsDeg: Object.freeze({
    base: Object.freeze([67.5, 157.5]),      // 2:1 dişliyle ~90 derece
    mainArm: Object.freeze([30, 150]),       // ana kol açısı
    forearmAbs: Object.freeze([-75, 30]),    // ön kol mutlak açısı
    gripper: Object.freeze([0, 54]),         // iki parmak toplam açılma (~2x27 derece)
  }),
  maxJointSpeedDegPerSec: 90,
  maxGripSpeedDegPerSec: 160,
  maxPickRetries: 2,
});

// Basılan kolun STL'lerden okunan gerçek geometrisi. Çekirdeğin (ARM_CONFIG) tahmini ölçülerinden farklıdır;
// src/core/armRetarget.js uç noktasını koruyarak açıları buna göre çözer.
export const REAL_ARM_CONFIG = Object.freeze({
  shoulderY: 9.368,
  mainArmCm: 13.5,
  forearmCm: 14.7,
  tipForwardCm: 9.5,      // bilekten tutucu merkezine
  tipDropCm: 0.7,         // tutucu merkezi bileğin altında
  yawAtPocketDeg: 80,     // model taban açısı, cebe bakarken
  coreBaseAtPocketDeg: 90,
  fingerOpenDeg: -30,
  fingerClosedDeg: -22,   // parmak arası yaklaşık 30 mm (küp)
  limitsDeg: Object.freeze({
    yaw: Object.freeze([0, 80]),
    main: Object.freeze([30, 110]),
    forearm: Object.freeze([-75, 30]),
  }),
});

// Ürün (3 cm ahşap küp) yapılandırması
export const PRODUCT_CONFIG = Object.freeze({
  sizeCm: 3,
  spawnX: -22,
  minSpawnGapCm: 4.0,
  beltSpeedRangeCmPerSec: Object.freeze([2, 15]),
  // Rampanın önünde yan yana iki küp sığar
  rejectBoxRestSlots: Object.freeze([
    Object.freeze({ x: 19.6, z: -15.6 }),
    Object.freeze({ x: 19.6, z: -12.4 }),
  ]),
  colors: Object.freeze({
    woodDefault: 0xd4a373,
    woodEdge: 0x5c3a21,
    ok: 0x22c55e,
    defective: 0xef4444,
  }),
});

// Zamanlama ve simülasyon hız seçenekleri
export const TIMING_CONFIG = Object.freeze({
  decisionTimeoutSec: 5,
  yoloDelayRangeSec: Object.freeze([0.35, 0.8]),
  yoloConfidenceRange: Object.freeze([0.86, 0.99]),
  defaultDefectRate: 0.25,
  pusherForwardSec: 0.4,
  pusherReturnSec: 0.4,
  simSpeedMultipliers: Object.freeze([0.5, 1, 2, 4]),
  defaultSimSpeed: 1,
  maxFrameDeltaSec: 0.1,
  batchScenarioCount: 4,
  batchSpawnIntervalSec: 3.8,
  maxSensorRecords: 80,
});

// Kontrol odası sensör ve eşik değerleri (ESP32 #2 modeli)
export const ROOM_CONFIG = Object.freeze({
  ambientTempC: 25.0,
  heatRisePerSecC: 1.6,
  fanCoolingPerSecC: 1.9,
  naturalCoolPerSecC: 0.35,
  tempNoiseC: 0.25,
  humidityPercent: 48.0,
  humidityNoisePercent: 1.0,
  fanTurnOnTempC: 28.0,
  fanTurnOffTempC: 26.5,
  fanSpinRadPerSec: 18.0,
  doorOpenAngleRad: 1.15,
  supplyVoltageV: 12.0,
  voltageNoiseV: 0.06,
  idleCurrentA: 0.25,
  conveyorCurrentA: 0.8,
  armActiveCurrentA: 1.15,
  fanCurrentA: 0.18,
  currentNoiseA: 0.03,
  earthquakeThresholdG: 0.35,
  simulatedQuakePeakG: 0.72,
  vibrationNoiseG: 0.03,
  quakeDecayPerSecG: 0.9,
  alarmBlinkHz: 3.0,
  buzzerFreqHz: 880,
  buzzerGain: 0.04,
  sensorPublishIntervalSec: 1.0,
  maxEventLogEntries: 60,
});

// 3D Sahne, kamera hazır görünümleri ve maket parça detay ölçüleri
export const SCENE_CONFIG = Object.freeze({
  backgroundColor: 0x1a1d24,
  ambientLightColor: 0xffffff,
  ambientLightIntensity: 0.25,
  hemiSkyColor: 0xe2e8f0,
  hemiGroundColor: 0x334155,
  hemiIntensity: 0.45,
  dirLightColor: 0xfffbeb,
  dirLightIntensity: 1.9,
  environmentIntensity: 0.45,
  dirLightPosition: Object.freeze({ x: 32, y: 65, z: 38 }),
  camera: Object.freeze({
    fov: 45,
    presetAspect: 1.78, // hazır açılar 16:9 pencereye göre ayarlı
    near: 0.5,
    far: 500,
    presets: Object.freeze({
      perspective: Object.freeze({
        label: 'Perspektif',
        position: Object.freeze({ x: -27, y: 40, z: 57 }),
        target: Object.freeze({ x: 0, y: 5, z: 0 }),
      }),
      top: Object.freeze({
        label: 'Üstten',
        position: Object.freeze({ x: 0, y: 82, z: 0.01 }),
        target: Object.freeze({ x: 0, y: 0, z: 0 }),
      }),
      front: Object.freeze({
        label: 'Önden',
        position: Object.freeze({ x: 0, y: 18, z: 68 }),
        target: Object.freeze({ x: 0, y: 7, z: 0 }),
      }),
      station: Object.freeze({
        label: 'İstasyon',
        position: Object.freeze({ x: 13, y: 25, z: 36 }),
        target: Object.freeze({ x: -5, y: 6, z: 8 }),
      }),
      room: Object.freeze({
        label: 'Kontrol odası',
        position: Object.freeze({ x: 16, y: 34, z: -27 }),
        target: Object.freeze({ x: 28, y: 4, z: -4 }),
      }),
    }),
  }),
  grid: Object.freeze({
    size: 90,
    divisions: 18,
    yOffset: -3.25,
    colorCenterLine: 0x4b5563,
    colorGrid: 0x282d38,
  }),
});

// İkizin kendi çizdiği parçaların renkleri ve ölçüleri (cm); basılan parçalar modelden gelir
export const MAKET_STYLE = Object.freeze({
  colors: Object.freeze({
    beltSlat: 0x6b7280,
    fanFrame: 0x1f2123,
    fanBlade: 0x4b5563,
    ledOff: 0x7f1d1d,
    ledAlarmOn: 0xff2222,
    irLedOff: 0x14532d,
    irLedOn: 0x4ade80,
    irBeam: 0xef4444,
  }),
  dims: Object.freeze({
    rollerSegments: 16,
    beltSlatSpacingCm: 4.5,
    beltSlatWidthCm: 0.22,
    beltSlatHeightCm: 0.04,
    irStatusLedRadius: 0.18,
    irLedRiseCm: 0.35,
    irLedInsetCm: 0.6,
    irBeamRadius: 0.05,
    irBeamIdleOpacity: 0.25,
    irBeamActiveOpacity: 0.8,
    roomLidLiftCm: 12,
    roomLidSpeedCmPerSec: 14,
    fan: Object.freeze({
      position: Object.freeze([31.2, 6.1, -14]),
      size: 4,
      height: 1,
      holeRadius: 1.875,
      hubRadius: 0.8,
      bladeHeight: 0.6,
      bladeGap: 0.1,
      bladeThickness: 0.08,
      bladeWidth: 0.7,
      bladePitchRad: 0.6,
      bladeCount: 7,
    }),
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

// Mosquitto bağlantısı: tarayıcı yalnızca WebSocket ile konuşabilir (mosquitto.conf ile aynı port)
export const MQTT_CONFIG = Object.freeze({
  url: 'ws://127.0.0.1:9001',
  reconnectPeriodMs: 2000,
  connectTimeoutMs: 4000,
});

// Durum sayfası (durum.html): ikiz saniyede bir ölçüm yollar, bu süre sessiz kalırsa kopuk sayılır
export const STATUS_CONFIG = Object.freeze({
  twinTimeoutMs: 5000,
  maxMessages: 12,
  renderIntervalMs: 250,
});

// Sekme arkadayken tarayıcı çizimi durdurur; bu kadar süre kare çizilmezse simülasyon arka planda sürer
export const BACKGROUND_CONFIG = Object.freeze({
  tickMs: 50,
  frameTimeoutMs: 400,
});
