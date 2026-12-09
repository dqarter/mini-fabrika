import { describe, expect, it } from 'vitest';
import { LAYOUT_2A4, MQTT_TOPICS, TIMING_CONFIG } from '../src/config.js';
import { createEventBus } from '../src/core/eventBus.js';
import { createLineLogic } from '../src/core/lineLogic.js';
import { createMockYolo } from '../src/mock/yolo.js';

function stepSimulation(systems, totalSec, stepSec = 0.05) {
  let elapsed = 0;
  while (elapsed < totalSec - 1e-9) {
    const dt = Math.min(stepSec, totalSec - elapsed);
    for (const sys of systems) sys.update(dt);
    elapsed += dt;
  }
}

describe('Aşama 3: Sahte YOLOv8 kararı, krank-kayar itici ve 5 sn zaman aşımı', () => {
  it('OK kararında itici servo küpü alma cebine (-5, -8.8) iter ve fabrika/tampon/durum dolu yayınlar', () => {
    const eventBus = createEventBus();
    const decisions = [];
    const pocketEvents = [];
    eventBus.subscribe(MQTT_TOPICS.CONVEYOR_DECISION, (m) => decisions.push(m));
    eventBus.subscribe(MQTT_TOPICS.BUFFER_STATUS, (m) => pocketEvents.push(m));

    const line = createLineLogic({ eventBus });
    const yolo = createMockYolo({ eventBus, randomFn: () => 0.9 }); // 0.9 >= 0.25 -> OK

    line.spawnProduct();
    // Ürün istasyona ulaşsın (~2.84 sn) + YOLOv8 gecikmesi (~0.8 sn) + itici ileri/geri (0.8 sn)
    stepSimulation([yolo, line], 5.0);

    expect(decisions).toHaveLength(1);
    expect(decisions[0]).toMatchObject({ urunId: 1, sonuc: 'OK' });

    const state = line.getState();
    expect(state.pocketIrActive).toBe(true);
    expect(state.pusherPhase).toBe('IDLE');
    expect(state.pusherProgress).toBe(0);
    expect(state.products[0]).toMatchObject({
      id: 1,
      state: 'IN_POCKET',
      kind: 'ok',
      x: LAYOUT_2A4.pickupPocket.productCenter.x,
      z: LAYOUT_2A4.pickupPocket.productCenter.z,
    });
    expect(pocketEvents.at(-1)).toMatchObject({ durum: 'dolu', cepIr: true, urunId: 1 });
  });

  it('cep doluyken ikinci OK ürünü istasyonda bekletir, cep boşalınca otomatik iter', () => {
    const eventBus = createEventBus();
    const line = createLineLogic({ eventBus });
    const yolo = createMockYolo({ eventBus });
    yolo.setMode('ok');

    // 1. ürün cebe girsin
    line.spawnProduct();
    stepSimulation([yolo, line], 5.0);
    expect(line.getState().products[0].state).toBe('IN_POCKET');

    // 2. ürün banda konsun ve istasyonda OK kararı alsın
    line.spawnProduct();
    stepSimulation([yolo, line], 4.0);

    const waitingState = line.getState();
    const second = waitingState.products.find((p) => p.id === 2);
    expect(second.state).toBe('WAITING_FOR_POCKET');
    expect(waitingState.beltRunning).toBe(false);

    // Cep boşaltılınca 2. ürün otomatik olarak cebe itilmeli
    const taken = line.takePocketProduct();
    expect(taken.id).toBe(1);
    stepSimulation([yolo, line], 1.2);

    const finalSecond = line.getState().products.find((p) => p.id === 2);
    expect(finalSecond.state).toBe('IN_POCKET');
    expect(line.getState().pocketIrActive).toBe(true);
  });

  it('HATALI kararında itici çalışmaz, bant devam eder ve ürün bozuk kutusuna düşer', () => {
    const eventBus = createEventBus();
    const decisions = [];
    eventBus.subscribe(MQTT_TOPICS.CONVEYOR_DECISION, (m) => decisions.push(m));

    const line = createLineLogic({ eventBus });
    const yolo = createMockYolo({ eventBus });
    yolo.setMode('hatali');

    line.spawnProduct();
    stepSimulation([yolo, line], 8.0);

    expect(decisions[0]).toMatchObject({ urunId: 1, sonuc: 'HATALI' });
    const state = line.getState();
    expect(state.pocketIrActive).toBe(false);
    expect(state.products[0]).toMatchObject({
      id: 1,
      kind: 'defective',
      state: 'IN_REJECT_BOX',
    });
  });

  it('5 sn içinde karar gelmezse zaman aşımıyla ürünü bozuk kutusuna gönderir', () => {
    const eventBus = createEventBus();
    const statuses = [];
    eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (m) => statuses.push(m));

    const line = createLineLogic({ eventBus });
    const yolo = createMockYolo({ eventBus });
    yolo.setMode('timeout'); // Karar göndermeyecek

    line.spawnProduct();
    // İstasyona varış (~2.84 sn) + 4.5 sn bekleme = henüz 5 sn dolmadı
    stepSimulation([yolo, line], 2.84 + 4.5);
    expect(line.getState().products[0].state).toBe('AT_STATION');

    // Kalan süreyi ve bant sonuna gidişi tamamla (+5 sn)
    stepSimulation([yolo, line], TIMING_CONFIG.decisionTimeoutSec);

    expect(statuses.some((s) => s.durum === 'karar_zaman_asimi')).toBe(true);
    expect(line.getState().products[0].state).toBe('IN_REJECT_BOX');
  });
});
