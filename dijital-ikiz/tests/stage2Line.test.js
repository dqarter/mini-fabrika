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

  it('ürün IR20 ışınına (x = -6.5) girince algılar, x = -5.0 noktasında ortalayıp bandı durdurur', () => {
    const eventBus = createEventBus();
    const events = [];
    eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (msg) => events.push(msg));

    const line = createLineLogic({ eventBus });
    line.spawnProduct(); // x = -22, hız = 6 cm/s

    // 2.5 sn sonra: -22 + 15 = -7.0 cm (henüz ön yüz x = -5.5, IR'a girmedi)
    line.update(2.5);
    expect(line.getState().products[0].x).toBeCloseTo(-7.0, 4);
    expect(line.getState().stationIrActive).toBe(false);
    expect(line.getState().beltRunning).toBe(true);

    // 0.1 sn daha (+0.6 cm -> x = -6.4 cm): ön yüz x = -4.9, IR ışınına girdi!
    line.update(0.1);
    expect(events.some((e) => e.durum === 'ir_algiladi' && e.ir === true)).toBe(true);
    expect(line.getState().beltRunning).toBe(true);

    // Kalan 1.4 cm mesafe için 0.5 sn verilse bile tam x = -5.0'da durmalı (aşma yapmamalı)
    line.update(0.5);
    const stoppedState = line.getState();
    expect(stoppedState.products[0].x).toBeCloseTo(LAYOUT_2A4.station.x, 5);
    expect(stoppedState.beltRunning).toBe(false);
    expect(stoppedState.stationIrActive).toBe(true);
    expect(events.at(-1)).toMatchObject({
      durum: 'istasyonda_durdu',
      bant: 'durdu',
      ir: true,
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

    // 0.5 sn sonra (+3 cm -> x = -2.0): arka yüz -3.5 olduğu için IR ışınından çıkmış olmalı
    line.update(0.5);
    expect(line.getState().stationIrActive).toBe(false);

    // 4.0 sn daha ilerletince bant sonundan bozuk kutusuna düşer
    line.update(4.0);
    const endState = line.getState();
    expect(endState.products[0].state).toBe('IN_REJECT_BOX');
    expect(events.some((e) => e.durum === 'kutuya_dustu' && e.urunId === 1)).toBe(true);
  });
});
