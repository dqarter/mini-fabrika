import { describe, expect, it } from 'vitest';
import { MQTT_TOPICS } from '../src/config.js';
import { createArmLogic } from '../src/core/armLogic.js';
import { createDataStore } from '../src/core/dataStore.js';
import { createEventBus } from '../src/core/eventBus.js';
import { createLineLogic } from '../src/core/lineLogic.js';
import { createRoomLogic } from '../src/core/roomLogic.js';
import { createPcCoordinator } from '../src/mock/index.js';
import { createScenarioRunner } from '../src/mock/scenarios.js';
import { createMockYolo } from '../src/mock/yolo.js';

function stepSimulation(systems, totalSec, stepSec = 0.05) {
  let elapsed = 0;
  while (elapsed < totalSec - 1e-9) {
    const dt = Math.min(stepSec, totalSec - elapsed);
    for (const sys of systems) sys.update(dt);
    elapsed += dt;
  }
}

describe('Aşama 6: Bölüm 11 veri deposu, sayaçlar, bant hızı ve hazır senaryolar', () => {
  it('sağlam ve hatalı ürün senaryolarında sayaçları, urun tablosunu ve H1..H4 yuvalarını günceller', () => {
    const eventBus = createEventBus();
    const line = createLineLogic({ eventBus });
    const arm = createArmLogic({
      eventBus,
      takePocketProduct: () => line.takePocketProduct(),
    });
    const room = createRoomLogic({ eventBus, randomFn: () => 0.5 });
    const store = createDataStore({ eventBus });
    createPcCoordinator({ eventBus });
    const yolo = createMockYolo({ eventBus, randomFn: () => 0.9 });
    const scenarios = createScenarioRunner({
      eventBus,
      mockYolo: yolo,
      armLogic: arm,
      roomLogic: room,
    });

    // 1. Senaryo: Sağlam ürün akışı -> H1 yuvasına depolanmalı
    scenarios.runScenario('ok_flow');
    stepSimulation([scenarios, yolo, line, arm, room], 12.0);

    // 2. Senaryo: Hatalı ürün akışı -> Bozuk kutusuna düşmeli
    scenarios.runScenario('defect_flow');
    stepSimulation([scenarios, yolo, line, arm, room], 8.0);

    const st = store.getState();
    expect(st.counters).toEqual({
      toplamGiren: 2,
      okSayisi: 1,
      hataliSayisi: 1,
      depolananSayisi: 1,
      bozukKutusuSayisi: 1,
    });

    expect(st.raflar[0]).toEqual({ raf_no: 'H1', dolu: 1, urun_id: 1 });
    expect(st.urunler.find((u) => u.id === 1)).toMatchObject({
      id: 1,
      sonuc: 'OK',
      raf_no: 'H1',
    });
    expect(st.urunler.find((u) => u.id === 2)).toMatchObject({
      id: 2,
      sonuc: 'HATALI',
      raf_no: 'BOZUK',
    });
    expect(st.sensorOlcum.length).toBeGreaterThan(0);
  });

  it("4'lü otomatik üretim senaryosunu ve bant hız değişimini (fabrika/konveyor/komut) doğrular", () => {
    const eventBus = createEventBus();
    const line = createLineLogic({ eventBus });
    const arm = createArmLogic({
      eventBus,
      takePocketProduct: () => line.takePocketProduct(),
    });
    const room = createRoomLogic({ eventBus, randomFn: () => 0.5 });
    const store = createDataStore({ eventBus });
    createPcCoordinator({ eventBus });
    const yolo = createMockYolo({ eventBus, randomFn: () => 0.8 }); // OK
    const scenarios = createScenarioRunner({
      eventBus,
      mockYolo: yolo,
      armLogic: arm,
      roomLogic: room,
    });

    // Bant hızını 10 cm/s yap
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { hiz: 10 });
    expect(line.getState().beltSpeedCmPerSec).toBe(10);

    scenarios.runScenario('batch_4');
    stepSimulation([scenarios, yolo, line, arm, room], 42.0);

    const st = store.getState();
    expect(st.counters.toplamGiren).toBe(4);
    expect(st.counters.depolananSayisi).toBe(4);
    expect(st.raflar.every((r) => r.dolu === 1)).toBe(true);

    // Sıfırlama tüm sayaçları temizlemeli
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'sifirla' });
    expect(store.getState().counters.toplamGiren).toBe(0);
  });
});
