import { describe, expect, it } from 'vitest';
import { LAYOUT_2A4, MQTT_TOPICS, PRODUCT_CONFIG } from '../src/config.js';
import { createEventBus } from '../src/core/eventBus.js';
import { createLineLogic } from '../src/core/lineLogic.js';

describe('Aşama 2: Konveyör bant, ürün hareketi ve IR20 algılama mantığı', () => {
  it('fabrika/besleme/komut ile 3 cm küpü banda koyar ve bandı başlatır', () => {
    const eventBus = createEventBus();
    const events = [];
    eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (msg) => events.push(msg));

    const line = createLineLogic({ eventBus });
    eventBus.publish(MQTT_TOPICS.FEED_CMD, {});

    const state = line.getState();
    expect(state.beltRunning).toBe(true);
    expect(state.beltSpeedCmPerSec).toBe(LAYOUT_2A4.conveyor.speedCmPerSec);
    expect(state.products).toHaveLength(1);
    expect(state.products[0]).toMatchObject({
      id: 1,
      x: PRODUCT_CONFIG.spawnX,
      y: LAYOUT_2A4.conveyor.beltTopY + PRODUCT_CONFIG.sizeCm * 0.5,
      z: LAYOUT_2A4.conveyor.productLineZ,
    });
    expect(events[0]).toMatchObject({
      durum: 'urun_kondu',
      bant: 'calisiyor',
      urunId: 1,
    });
  });

  it('giriş noktası doluyken üst üste ikinci küp koyulmasını engeller', () => {
    const eventBus = createEventBus();
    const events = [];
    eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (msg) => events.push(msg));

    const line = createLineLogic({ eventBus });
    line.spawnProduct();
    const second = line.spawnProduct();

    expect(second).toBeNull();
    expect(line.getState().products).toHaveLength(1);
    expect(events.at(-1).durum).toBe('giris_dolu');
  });

  it('küpün ön yüzü IR20 ışınına (x = -7.5) girince algılar, x = -5 noktasında ortalayıp bandı durdurur', () => {
    const eventBus = createEventBus();
    const events = [];
    eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (msg) => events.push(msg));

    const line = createLineLogic({ eventBus });
    line.spawnProduct(); // x = -22, hız = 6 cm/s

    // 2.1 sn: x = -9.4, ön yüz -7.9: ışına girmedi
    line.update(2.1);
    expect(line.getState().products[0].x).toBeCloseTo(-9.4, 4);
    expect(line.getState().stationIrActive).toBe(false);

    // 0.1 sn daha: x = -8.8, ön yüz -7.3: ışında, bant hâlâ çalışıyor
    line.update(0.1);
    expect(events.some((e) => e.durum === 'ir_algiladi' && e.ir === true)).toBe(true);
    expect(line.getState().stationIrActive).toBe(true);
    expect(line.getState().beltRunning).toBe(true);

    // Kalan 3.8 cm için fazla süre verilse bile tam x = -5'te durmalı; küp artık ışının önünde değil
    line.update(1.0);
    const stoppedState = line.getState();
    expect(stoppedState.products[0].x).toBeCloseTo(LAYOUT_2A4.station.x, 5);
    expect(stoppedState.beltRunning).toBe(false);
    expect(stoppedState.stationIrActive).toBe(false);
    expect(events.at(-1)).toMatchObject({
      durum: 'istasyonda_durdu',
      bant: 'durdu',
      ir: false,
      urunId: 1,
      x: -5,
    });
  });

  it('fabrika/konveyor/komut baslat ile ürün istasyondan ayrılır ve bant sonunda bozuk kutusuna düşer', () => {
    const eventBus = createEventBus();
    const events = [];
    eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (msg) => events.push(msg));

    const line = createLineLogic({ eventBus });
    line.spawnProduct();
    line.update(3.5); // x = -5.0 istasyonda durdu
    expect(line.getState().beltRunning).toBe(false);

    // Bandı tekrar başlat: x = -5 -> +16.5 arası 21.5 cm (~3.58 sn)
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'baslat' });
    expect(line.getState().beltRunning).toBe(true);

    // 4.5 sn ilerletince bant sonundan bozuk kutusuna düşer
    line.update(4.5);
    const endState = line.getState();
    expect(endState.products[0].state).toBe('IN_REJECT_BOX');
    expect(events.some((e) => e.durum === 'kutuya_dustu' && e.urunId === 1)).toBe(true);
  });
});
