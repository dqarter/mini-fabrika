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

// Ürün (3 cm ahşap küp) yapılandırması
export const PRODUCT_CONFIG = Object.freeze({
  sizeCm: 3,
  spawnX: -22,
  minSpawnGapCm: 4.0,
  beltSpeedRangeCmPerSec: Object.freeze([2, 15]),
  rejectBoxRestSlots: Object.freeze([
    Object.freeze({ x: 16.9, z: -15.6 }),
    Object.freeze({ x: 19.7, z: -15.6 }),
    Object.freeze({ x: 16.9, z: -12.4 }),
    Object.freeze({ x: 19.7, z: -12.4 }),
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
  irCenteringDistanceCm: 1.5,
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
  ambientLightIntensity: 0.75,
  hemiSkyColor: 0xe2e8f0,
  hemiGroundColor: 0x334155,
  hemiIntensity: 0.45,
  dirLightColor: 0xfffbeb,
  dirLightIntensity: 1.15,
  dirLightPosition: Object.freeze({ x: 32, y: 65, z: 38 }),
  camera: Object.freeze({
    fov: 45,
    near: 0.5,
    far: 500,
    initialPosition: Object.freeze({ x: 0, y: 54, z: 56 }),
    lookAt: Object.freeze({ x: 0, y: 3, z: 0 }),
    presets: Object.freeze({
      perspective: Object.freeze({
        label: 'Perspektif',
        position: Object.freeze({ x: 0, y: 54, z: 56 }),
        target: Object.freeze({ x: 0, y: 3, z: 0 }),
      }),
      top: Object.freeze({
        label: 'Üstten',
        position: Object.freeze({ x: 0, y: 82, z: 0.01 }),
        target: Object.freeze({ x: 0, y: 0, z: 0 }),
      }),
      front: Object.freeze({
        label: 'Önden',
        position: Object.freeze({ x: 0, y: 18, z: 68 }),
        target: Object.freeze({ x: 0, y: 4, z: 0 }),
      }),
      side: Object.freeze({
        label: 'Yandan',
        position: Object.freeze({ x: -58, y: 26, z: -4 }),
        target: Object.freeze({ x: -5, y: 4, z: -4 }),
      }),
    }),
  }),
  grid: Object.freeze({
    size: 90,
    divisions: 18,
    yOffset: -1.02,
    colorCenterLine: 0x4b5563,
    colorGrid: 0x282d38,
  }),
});

// Maket bileşenlerinin sade malzeme renkleri ve duvar/detay kalınlıkları (cm)
export const MAKET_STYLE = Object.freeze({
  colors: Object.freeze({
    plywood: 0xc8a97e,
    plywoodEdge: 0xa68458,
    zoneProduction: 0x2b3a4a,
    zoneVision: 0x364d63,
    zoneArm: 0x273e37,
    zoneRoom: 0x3b3345,
    plaOrange: 0xea580c,
    plaBlue: 0x2563eb,
    plaDark: 0x334155,
    plaLight: 0x94a3b8,
    plaRed: 0xdc2626,
    plaGreen: 0x16a34a,
    beltRubber: 0x1e293b,
    mdfWood: 0x9c7a54,
    metalSteel: 0xcbd5e1,
    motorBrass: 0xd97706,
    servoBlue: 0x1d4ed8,
    servoBlack: 0x1f2937,
    pcbBlue: 0x1e40af,
    pcbRed: 0x991b1b,
    pcbGreen: 0x166534,
    oledScreen: 0x0f172a,
    oledGlow: 0x38bdf8,
    ledOff: 0x7f1d1d,
    ledAlarmOn: 0xff2222,
    buzzerBlack: 0x111827,
    roomWall: 0xcbd5e1,
    roomDoor: 0x94a3b8,
    roomLid: 0xe2e8f0,
    stationStripe: 0xfacc15,
    beltSlat: 0x3b495e,
    irLedOff: 0x14532d,
    irLedOn: 0x4ade80,
    irBeam: 0xef4444,
  }),
  // Küçük yapısal kalınlıklar (tüm sihirli sayılar burada toplanır)
  dims: Object.freeze({
    wallThickness: 0.3,
    floorThickness: 0.25,
    postWidth: 0.5,
    shaftRadius: 0.2,
    rollerSegments: 24,
    cylinderSegments: 28,
    conveyorRailWidth: 0.5,
    beltSlatSpacingCm: 4.5,
    beltSlatWidthCm: 0.22,
    beltSlatHeightCm: 0.03,
    rollerMarkerWidth: 0.24,
    stationStripeWidth: 0.4,
    stationStripeHeight: 0.04,
    irArmThickness: 0.4,
    irModuleSize: Object.freeze({ x: 1.4, y: 0.5, z: 2.2 }),
    irEyeRadius: 0.18,
    irEyeLength: 0.35,
    irStatusLedRadius: 0.18,
    irBeamRadius: 0.05,
    irBeamIdleOpacity: 0.2,
    irBeamActiveOpacity: 0.65,
    pusherBaseTopY: 4.8,
    pusherServoSize: Object.freeze({ x: 1.22, y: 2.28, z: 2.28 }),
    pusherLinkThickness: 0.25,
    pusherLinkWidth: 0.5,
    pusherGuideY: 2.6,
    pocketLegRadius: 0.3,
    pocketFunnelWallThickness: 0.35,
    webcamPoleRadius: 0.38,
    webcamBaseHeight: 0.4,
    webcamHeadSize: Object.freeze({ x: 2.0, y: 1.4, z: 1.4 }),
    webcamLensRadius: 0.35,
    webcamLensLength: 0.3,
    binSlotMarkerHeight: 0.06,
    binSlotMarkerSize: 2.6,
    armLowerBaseHeight: 2.2,
    armTurntableHeight: 1.0,
    armSidePlateThickness: 0.6,
    armSidePlateWidth: 3.4,
    armSidePlateSpacingX: 2.0,
    armServoBlockSize: Object.freeze({ x: 2.0, y: 4.1, z: 4.1 }),
    armPinRadius: 0.25,
    armBeamWidth: 1.1,
    armBeamThickness: 0.7,
    armRodThickness: 0.3,
    armClawBridgeWidth: 2.4,
    armClawRailWidth: 5.4,
    armFingerLength: 4.4,
    armFingerThickness: 0.4,
    armFingerHeight: 1.4,
    armFingerPivotHalfGap: 0.9,
    armFingerClosedHalfGap: 1.55,
    armFingerOpenExtraGap: 0.95,
    roomWallThickness: 0.4,
    roomLidThickness: 0.25,
    roomLidOpacity: 0.32,
    roomDoorHeight: 4.8,
    roomFanRadius: 2.0,
    roomFanHeight: 0.5,
    roomOledSize: Object.freeze({ x: 2.6, y: 0.2, z: 2.8 }),
    roomBuzzerRadius: 0.65,
    roomBuzzerHeight: 0.6,
    roomLedRadius: 0.4,
    roomBoardY: 0.35,
    esp32Size: Object.freeze({ x: 2.8, y: 0.4, z: 5.2 }),
    l298nSize: Object.freeze({ x: 4.3, y: 1.2, z: 4.3 }),
    smallSensorSize: Object.freeze({ x: 2.0, y: 0.35, z: 1.6 }),
    dht22Size: Object.freeze({ x: 1.6, y: 0.8, z: 2.5 }),
    roomInternalLayout: Object.freeze({
      esp32Line: Object.freeze({ x: 26.2, z: -13.0 }),
      esp32Room: Object.freeze({ x: 31.2, z: -13.0 }),
      l298n: Object.freeze({ x: 26.8, z: -4.5 }),
      ina219: Object.freeze({ x: 31.5, z: -4.5 }),
      adxl345: Object.freeze({ x: 26.8, z: 3.0 }),
      dht22: Object.freeze({ x: 31.5, z: 3.0 }),
      fan: Object.freeze({ x: 28.8, z: 12.5 }),
      oled: Object.freeze({ x: 28.8, z: -12.5 }),
      buzzer: Object.freeze({ x: 26.5, z: 16.5 }),
      led: Object.freeze({ x: 31.0, z: 16.5 }),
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
