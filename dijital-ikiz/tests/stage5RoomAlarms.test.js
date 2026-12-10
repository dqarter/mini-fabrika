import { describe, expect, it } from 'vitest';
import { MQTT_TOPICS, ROOM_CONFIG } from '../src/config.js';
import { createArmLogic } from '../src/core/armLogic.js';
import { createEventBus } from '../src/core/eventBus.js';
import { createLineLogic } from '../src/core/lineLogic.js';
import { createRoomLogic } from '../src/core/roomLogic.js';
import { createPcCoordinator } from '../src/mock/index.js';
import { createMockYolo } from '../src/mock/yolo.js';

function stepSimulation(systems, totalSec, stepSec = 0.05) {
  let elapsed = 0;
  while (elapsed < totalSec - 1e-9) {
    const dt = Math.min(stepSec, totalSec - elapsed);
    for (const sys of systems) sys.update(dt);
    elapsed += dt;
  }
}

describe('Aşama 5: Kontrol odası sensörleri, fan eşiği, enerji ve yangın/deprem alarmları', () => {
  it('DHT22 sıcaklığı yükselince 28°C eşiğinde fanı açar, soğuyunca 26.5°C altında kapatır', () => {
    const eventBus = createEventBus();
    const sensorMsgs = [];
    eventBus.subscribe(MQTT_TOPICS.SERVER_SENSOR, (m) => sensorMsgs.push(m));

    const room = createRoomLogic({ eventBus, randomFn: () => 0.5 });
    room.setHeaterActive(true);

    // 25°C -> >28°C (1.6 °C/sn ile ~2.5 sn yeterli)
    stepSimulation([room], 3.0);
    expect(room.getState().fanActive).toBe(true);
    expect(sensorMsgs.some((m) => m.fan === true)).toBe(true);

    // Isıtıcıyı kapatınca fan odayı soğutup 26.5°C altında kapanmalı
    room.setHeaterActive(false);
    stepSimulation([room], 4.0);
    expect(room.getState().fanActive).toBe(false);
  });

  it('INA219 enerji modelinde bant ve kol aktifken akım ve güç artar, enerji komutuyla kesilir', () => {
    const eventBus = createEventBus();
    const energyMsgs = [];
    eventBus.subscribe(MQTT_TOPICS.ENERGY_MEASUREMENT, (m) => energyMsgs.push(m));

    const line = createLineLogic({ eventBus });
    const room = createRoomLogic({ eventBus, randomFn: () => 0.5 });

    stepSimulation([room], 1.1);
    const idleCurrent = room.getState().currentA;
    expect(idleCurrent).toBeCloseTo(ROOM_CONFIG.idleCurrentA, 2);

    line.spawnProduct(); // Bant çalışmaya başladı (+0.8A)
    stepSimulation([line, room], 1.1);
    expect(room.getState().currentA).toBeGreaterThan(idleCurrent + 0.5);
    expect(energyMsgs.length).toBeGreaterThan(0);

    // fabrika/enerji/komut ile gücü kes
    eventBus.publish(MQTT_TOPICS.ENERGY_CMD, { enerjiAcik: false });
    expect(room.getState().powerW).toBe(0);
  });

  it('kapı reed sensörü değişimini fabrika/server/sensor ve olay günlüğüne yazar', () => {
    const eventBus = createEventBus();
    const sensorMsgs = [];
    eventBus.subscribe(MQTT_TOPICS.SERVER_SENSOR, (m) => sensorMsgs.push(m));

    const room = createRoomLogic({ eventBus, randomFn: () => 0.5 });
    room.setDoorOpen(true);

    expect(room.getState().doorOpen).toBe(true);
    expect(sensorMsgs.at(-1).kapi).toBe('acik');
    expect(room.getState().eventLog[0].seviye).toBe('uyari');
  });

  it('panel yangın alarmı ve ADXL345 deprem alarmı bant ve robot kolu anında durdurur, olay günlüğüne kaydeder', () => {
    const eventBus = createEventBus();
    const line = createLineLogic({ eventBus });
    const arm = createArmLogic({
      eventBus,
      takePocketProduct: () => line.takePocketProduct(),
    });
    const room = createRoomLogic({ eventBus, randomFn: () => 0.5 });
    createPcCoordinator({ eventBus });
    const yolo = createMockYolo({ eventBus });
    yolo.setMode('ok');

    // 1. ürün cebe girsin ve kol hareket halinde (BUSY) olsun, 2. ürün bantta yürüsün
    line.spawnProduct();
    stepSimulation([yolo, line, arm, room], 4.8);
    line.spawnProduct();
    stepSimulation([yolo, line, arm, room], 0.4);

    expect(line.getState().beltRunning).toBe(true);
    expect(arm.getState().state).toBe('BUSY');

    const beltDistBefore = line.getState().beltDistanceCm;
    const armBaseBefore = arm.getState().angles.baseDeg;

    // ADXL345 deprem alarmı tetikle
    room.triggerEarthquake(0.75);

    expect(room.getState().alarmActive).toBe(true);
    expect(room.getState().alarmType).toBe('deprem');
    expect(line.getState().alarmHalted).toBe(true);
    expect(line.getState().beltRunning).toBe(false);
    expect(arm.getState().alarmHalted).toBe(true);
    expect(room.getState().eventLog[0]).toMatchObject({
      seviye: 'alarm',
      kaynak: 'yangin',
    });

    // Alarm aktifken zaman ilerlese de bant ve kol kıpırdamamalı
    stepSimulation([yolo, line, arm, room], 2.0);
    expect(line.getState().beltDistanceCm).toBeCloseTo(beltDistBefore, 5);
    expect(arm.getState().angles.baseDeg).toBeCloseTo(armBaseBefore, 5);

    // Alarm kaldırılınca hat ve kol kaldığı yerden güvenle devam edebilmeli
    room.clearAlarm();
    expect(room.getState().alarmActive).toBe(false);
    stepSimulation([yolo, line, arm, room], 10.0);
    expect(arm.getState().storedCount).toBeGreaterThanOrEqual(1);
  });
});
