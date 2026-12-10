import { MQTT_TOPICS, ROOM_CONFIG } from '../config.js';

/**
 * ESP32 #2 Kontrol ve Server Odası Mantığı + Olay Günlüğü (Aşama 5).
 *
 * Kapsam (fabrika_maketi_proje.md 2A.1, 2A.3, Bölüm 10 ve Bölüm 11):
 * - DHT22 sıcaklık ve nem modeli (gürültülü ölçüm) + histerezisli 12V soğutma fanı
 * - INA219 akım, gerilim ve güç ölçümü (`fabrika/enerji/olcum`) + `fabrika/enerji/komut`
 * - Kapı reed manyetik sensörü (`fabrika/server/sensor`)
 * - ADXL345 deprem ivme eşiği ve panelden tetiklenen yangın alarmı (`fabrika/yangin/alarm`)
 * - Bölüm 11 `olay` şemasına uygun bellek içi olay günlüğü (`{ id, zaman, seviye, kaynak, mesaj }`)
 * - Bu modül kesinlikle `three` veya DOM/WebAudio import etmez.
 */
export function createRoomLogic({
  eventBus,
  randomFn = Math.random,
  nowIsoFn = () => new Date().toISOString(),
}) {
  let trueTempC = ROOM_CONFIG.ambientTempC;
  let measuredTempC = ROOM_CONFIG.ambientTempC;
  let measuredHumidity = ROOM_CONFIG.humidityPercent;
  let fanActive = false;
  let heaterActive = false;
  let doorOpen = false;
  let powerEnabled = true;

  let currentVibrationG = 0;
  let alarmActive = false;
  let alarmType = null; // 'yangin' | 'deprem' | null
  let alarmPhaseSec = 0;
  let alarmBlinkOn = false;

  let beltLoadActive = false;
  let armLoadActive = false;
  let voltageV = ROOM_CONFIG.supplyVoltageV;
  let currentA = ROOM_CONFIG.idleCurrentA;
  let powerW = Number((voltageV * currentA).toFixed(2));

  let publishTimerSec = 0;
  let nextEventId = 1;
  const eventLog = [];

  function symmetricNoise(amplitude) {
    return (randomFn() * 2 - 1) * amplitude;
  }

  function addLog(seviye, kaynak, mesaj) {
    const entry = {
      id: nextEventId++,
      zaman: nowIsoFn(),
      seviye, // 'bilgi' | 'uyari' | 'alarm'
      kaynak,
      mesaj,
    };
    eventLog.unshift(entry);
    if (eventLog.length > ROOM_CONFIG.maxEventLogEntries) {
      eventLog.length = ROOM_CONFIG.maxEventLogEntries;
    }
    return entry;
  }

  function computeEnergySample() {
    if (!powerEnabled) {
      voltageV = 0;
      currentA = 0;
      powerW = 0;
      return;
    }

    let loadA = ROOM_CONFIG.idleCurrentA;
    if (beltLoadActive) loadA += ROOM_CONFIG.conveyorCurrentA;
    if (armLoadActive) loadA += ROOM_CONFIG.armActiveCurrentA;
    if (fanActive) loadA += ROOM_CONFIG.fanCurrentA;

    voltageV = Number(
      (ROOM_CONFIG.supplyVoltageV + symmetricNoise(ROOM_CONFIG.voltageNoiseV)).toFixed(2),
    );
    currentA = Number(
      Math.max(0, loadA + symmetricNoise(ROOM_CONFIG.currentNoiseA)).toFixed(2),
    );
    powerW = Number((voltageV * currentA).toFixed(2));
  }

  function publishServerSensor() {
    eventBus.publish(MQTT_TOPICS.SERVER_SENSOR, {
      sicaklik: measuredTempC,
      nem: measuredHumidity,
      fan: fanActive,
      kapi: doorOpen ? 'acik' : 'kapali',
      titresimG: Number(currentVibrationG.toFixed(2)),
    });
  }

  function publishEnergy() {
    computeEnergySample();
    eventBus.publish(MQTT_TOPICS.ENERGY_MEASUREMENT, {
      gerilim: voltageV,
      akim: currentA,
      guc: powerW,
      enerjiAcik: powerEnabled,
    });
  }

  function setHeaterActive(active) {
    heaterActive = Boolean(active);
    addLog(
      'bilgi',
      'oda',
      heaterActive ? 'Test ısıtıcısı açıldı (sıcaklık yükseliyor)' : 'Test ısıtıcısı kapatıldı',
    );
  }

  function setDoorOpen(open) {
    const next = Boolean(open);
    if (doorOpen === next) return;
    doorOpen = next;
    addLog(
      doorOpen ? 'uyari' : 'bilgi',
      'server',
      doorOpen ? 'Kontrol odası kapısı açıldı (reed sensör)' : 'Kontrol odası kapısı kapandı',
    );
    publishServerSensor();
  }

  function toggleDoor() {
    setDoorOpen(!doorOpen);
  }

  function triggerFireAlarm() {
    eventBus.publish(MQTT_TOPICS.FIRE_ALARM, {
      durum: 'aktif',
      tip: 'yangin',
      kaynak: 'panel',
    });
  }

  function triggerEarthquake(peakG = ROOM_CONFIG.simulatedQuakePeakG) {
    currentVibrationG = Math.max(currentVibrationG, Number(peakG));
    if (currentVibrationG >= ROOM_CONFIG.earthquakeThresholdG) {
      eventBus.publish(MQTT_TOPICS.FIRE_ALARM, {
        durum: 'aktif',
        tip: 'deprem',
        ivmeG: Number(currentVibrationG.toFixed(2)),
        kaynak: 'ADXL345',
      });
    }
  }

  function clearAlarm() {
    currentVibrationG = 0;
    eventBus.publish(MQTT_TOPICS.FIRE_ALARM, {
      durum: 'normal',
      kaynak: 'panel',
    });
  }

  function update(dtSec) {
    if (dtSec <= 0) return;

    // 1. Sıcaklık fiziği ve fan histerezisi
    if (heaterActive) {
      trueTempC += ROOM_CONFIG.heatRisePerSecC * dtSec;
    } else if (trueTempC > ROOM_CONFIG.ambientTempC) {
      trueTempC = Math.max(
        ROOM_CONFIG.ambientTempC,
        trueTempC - ROOM_CONFIG.naturalCoolPerSecC * dtSec,
      );
    }

    if (fanActive) {
      trueTempC = Math.max(
        ROOM_CONFIG.ambientTempC,
        trueTempC - ROOM_CONFIG.fanCoolingPerSecC * dtSec,
      );
    }

    measuredTempC = Number(
      (trueTempC + symmetricNoise(ROOM_CONFIG.tempNoiseC)).toFixed(1),
    );
    measuredHumidity = Number(
      (ROOM_CONFIG.humidityPercent + symmetricNoise(ROOM_CONFIG.humidityNoisePercent)).toFixed(1),
    );

    if (!fanActive && measuredTempC >= ROOM_CONFIG.fanTurnOnTempC) {
      fanActive = true;
      addLog('uyari', 'server', `Sıcaklık ${measuredTempC}°C oldu, soğutma fanı açıldı`);
      publishServerSensor();
    } else if (fanActive && measuredTempC <= ROOM_CONFIG.fanTurnOffTempC) {
      fanActive = false;
      addLog('bilgi', 'server', `Sıcaklık ${measuredTempC}°C seviyesine düştü, fan kapandı`);
      publishServerSensor();
    }

    // 2. Deprem ivme sönümlenmesi
    if (currentVibrationG > 0) {
      currentVibrationG = Math.max(
        0,
        currentVibrationG - ROOM_CONFIG.quakeDecayPerSecG * dtSec,
      );
    }

    // 3. Alarm LED / Buzzer yanıp sönme fazı
    if (alarmActive) {
      alarmPhaseSec += dtSec;
      const halfCycle = 0.5 / ROOM_CONFIG.alarmBlinkHz;
      alarmBlinkOn = Math.floor(alarmPhaseSec / halfCycle) % 2 === 0;
    } else {
      alarmPhaseSec = 0;
      alarmBlinkOn = false;
    }

    // 4. Periyodik MQTT sensör ve enerji yayını
    publishTimerSec += dtSec;
    if (publishTimerSec >= ROOM_CONFIG.sensorPublishIntervalSec) {
      publishTimerSec %= ROOM_CONFIG.sensorPublishIntervalSec;
      if (currentVibrationG === 0) {
        currentVibrationG = Math.abs(symmetricNoise(ROOM_CONFIG.vibrationNoiseG));
      }
      publishServerSensor();
      publishEnergy();
    } else {
      computeEnergySample();
    }
  }

  function reset() {
    trueTempC = ROOM_CONFIG.ambientTempC;
    measuredTempC = ROOM_CONFIG.ambientTempC;
    measuredHumidity = ROOM_CONFIG.humidityPercent;
    fanActive = false;
    heaterActive = false;
    doorOpen = false;
    powerEnabled = true;
    currentVibrationG = 0;
    alarmActive = false;
    alarmType = null;
    alarmPhaseSec = 0;
    alarmBlinkOn = false;
    publishTimerSec = 0;
    eventLog.length = 0;
    addLog('bilgi', 'sistem', 'Sistem sıfırlandı ve izlemeye hazır');
    publishServerSensor();
    publishEnergy();
  }

  // MQTT abonelikleri (yük takibi, alarm ve olay günlüğü kayıtları)
  const unsubAlarm = eventBus.subscribe(MQTT_TOPICS.FIRE_ALARM, (payload = {}) => {
    if (payload.durum === 'aktif') {
      alarmActive = true;
      alarmType = payload.tip || 'yangin';
      alarmPhaseSec = 0;
      alarmBlinkOn = true;
      const label =
        alarmType === 'deprem'
          ? `DEPREM ALARMI (${payload.ivmeG ?? ''}g)! Bant ve robot kol acil durduruldu`
          : 'YANGIN ALARMI (Panel)! Bant ve robot kol acil durduruldu';
      addLog('alarm', 'yangin', label);
    } else if (payload.durum === 'normal' && alarmActive) {
      alarmActive = false;
      alarmType = null;
      alarmBlinkOn = false;
      addLog('bilgi', 'yangin', 'Alarm kaldırıldı, hat çalışmaya hazır');
    }
  });

  const unsubEnergyCmd = eventBus.subscribe(MQTT_TOPICS.ENERGY_CMD, (payload = {}) => {
    if (typeof payload.enerjiAcik === 'boolean') {
      powerEnabled = payload.enerjiAcik;
      addLog(
        powerEnabled ? 'bilgi' : 'uyari',
        'enerji',
        powerEnabled ? '12V güç hattı açıldı' : '12V güç hattı kesildi',
      );
      publishEnergy();
    }
  });

  const unsubConvStatus = eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (payload = {}) => {
    beltLoadActive = payload.bant === 'calisiyor';
    if (payload.durum === 'karar_zaman_asimi') {
      addLog('uyari', 'konveyor', `Ürün #${payload.urunId} için 5 sn YOLOv8 karar zaman aşımı`);
    } else if (payload.durum === 'kutuya_dustu') {
      addLog('bilgi', 'konveyor', `Ürün #${payload.urunId} bozuk kutusuna ayrıldı`);
    } else if (payload.durum === 'sifirlandi') {
      reset();
    }
  });

  const unsubDecision = eventBus.subscribe(MQTT_TOPICS.CONVEYOR_DECISION, (payload = {}) => {
    addLog(
      payload.sonuc === 'OK' ? 'bilgi' : 'uyari',
      'yolov8',
      `Ürün #${payload.urunId} denetim sonucu: ${payload.sonuc} (%${Math.round((payload.guven || 0) * 100)})`,
    );
  });

  const unsubArmStatus = eventBus.subscribe(MQTT_TOPICS.STORAGE_STATUS, (payload = {}) => {
    armLoadActive = payload.durum === 'mesgul' || payload.durum === 'tekrar_deniyor';
    if (payload.durum === 'tamam') {
      addLog('bilgi', 'depo', `Ürün #${payload.urunId} sağlam haznesi yuva #${payload.slot}'e bırakıldı`);
    } else if (payload.durum === 'tekrar_deniyor') {
      addLog('uyari', 'depo', `Kol tutma tekrarı #${payload.deneme}`);
    } else if (payload.durum === 'ariza') {
      addLog('alarm', 'depo', `Robot kol arızası: ${payload.neden}`);
    }
  });

  addLog('bilgi', 'sistem', 'Dijital ikiz başlatıldı');

  function dispose() {
    unsubAlarm();
    unsubEnergyCmd();
    unsubConvStatus();
    unsubDecision();
    unsubArmStatus();
  }

  function getState() {
    return {
      measuredTempC,
      measuredHumidity,
      fanActive,
      heaterActive,
      doorOpen,
      powerEnabled,
      voltageV,
      currentA,
      powerW,
      currentVibrationG: Number(currentVibrationG.toFixed(2)),
      alarmActive,
      alarmType,
      alarmBlinkOn,
      eventLog: eventLog.map((e) => ({ ...e })),
    };
  }

  return {
    setHeaterActive,
    setDoorOpen,
    toggleDoor,
    triggerFireAlarm,
    triggerEarthquake,
    clearAlarm,
    update,
    reset,
    dispose,
    getState,
  };
}
