import { describe, expect, it } from 'vitest';
import { MQTT_TOPICS, STATUS_CONFIG } from '../src/config.js';
import { createStatusState } from '../src/core/statusState.js';

describe('Durum deposu (statusState)', () => {
  it('başlangıç durumu boş ve broker baglaniyor', () => {
    const status = createStatusState().getStatus(0);
    expect(status.broker).toBe('baglaniyor');
    expect(status.twinOnline).toBe(false);
    expect(status.lastMessageAt).toBeNull();
    expect(status.messageCount).toBe(0);
    expect(status.belt).toEqual({ running: null, speed: null, event: null });
    expect(status.pocket).toBeNull();
    expect(status.arm).toEqual({ state: null, detail: null });
    expect(status.decision).toEqual({ result: null, confidence: null, productId: null });
    expect(status.room).toEqual({ temperature: null, humidity: null, fan: null, door: null, vibration: null });
    expect(status.energy).toEqual({ voltage: null, current: null, power: null });
    expect(status.alarm).toEqual({ active: false, type: null });
    expect(status.messages).toEqual([]);
  });

  it('getStatus her çağrıda yeni nesne döndürür', () => {
    const s = createStatusState();
    const a = s.getStatus(0);
    a.belt.speed = 99;
    a.messages.push({ x: 1 });
    expect(s.getStatus(0).belt.speed).toBeNull();
    expect(s.getStatus(0).messages).toEqual([]);
  });

  it('konveyör durumu bant, hız ve olayı günceller; eksik alan eskiyi korur', () => {
    const s = createStatusState();
    s.handleMessage(MQTT_TOPICS.CONVEYOR_STATUS, { durum: 'basladi', bant: 'calisiyor', hiz: 6 }, 1000);
    let belt = s.getStatus(1000).belt;
    expect(belt).toEqual({ running: true, speed: 6, event: 'basladi' });

    s.handleMessage(MQTT_TOPICS.CONVEYOR_STATUS, { bant: 'durdu' }, 1100);
    belt = s.getStatus(1100).belt;
    expect(belt).toEqual({ running: false, speed: 6, event: 'basladi' });
  });

  it("konveyör 'sifirlandi' kararı sıfırlar", () => {
    const s = createStatusState();
    s.handleMessage(MQTT_TOPICS.CONVEYOR_DECISION, { urunId: 3, sonuc: 'HATALI', guven: 0.9 }, 0);
    s.handleMessage(MQTT_TOPICS.CONVEYOR_STATUS, { durum: 'sifirlandi' }, 10);
    expect(s.getStatus(10).decision).toEqual({ result: null, confidence: null, productId: null });
  });

  it('tampon durumu pocket alanına yazılır, geçersiz değer yok sayılır', () => {
    const s = createStatusState();
    s.handleMessage(MQTT_TOPICS.BUFFER_STATUS, { durum: 'dolu' }, 0);
    expect(s.getStatus(0).pocket).toBe('dolu');
    s.handleMessage(MQTT_TOPICS.BUFFER_STATUS, { durum: 'belki' }, 1);
    expect(s.getStatus(1).pocket).toBe('dolu');
  });

  it('depo durumu kol durumunu ve ayrıntısını doğru eşler', () => {
    const s = createStatusState();
    const t = MQTT_TOPICS.STORAGE_STATUS;

    s.handleMessage(t, { durum: 'ariza', neden: 'servo kilitli' }, 0);
    expect(s.getStatus(0).arm).toEqual({ state: 'ariza', detail: 'servo kilitli' });

    s.handleMessage(t, { durum: 'tamam', slot: 2 }, 1);
    expect(s.getStatus(1).arm).toEqual({ state: 'tamam', detail: 'Yuva 2' });

    s.handleMessage(t, { durum: 'tekrar_deniyor', deneme: 3 }, 2);
    expect(s.getStatus(2).arm).toEqual({ state: 'tekrar_deniyor', detail: 'Deneme 3' });

    s.handleMessage(t, { durum: 'hareket' }, 3);
    expect(s.getStatus(3).arm).toEqual({ state: 'hareket', detail: null });
  });

  it('karar sonucu, güven ve ürün kimliği yeni karar eskisini taşımadan yazılır', () => {
    const s = createStatusState();
    s.handleMessage(MQTT_TOPICS.CONVEYOR_DECISION, { urunId: 7, sonuc: 'HATALI', guven: 0.81 }, 0);
    expect(s.getStatus(0).decision).toEqual({ result: 'HATALI', confidence: 0.81, productId: 7 });

    s.handleMessage(MQTT_TOPICS.CONVEYOR_DECISION, { urunId: 8, sonuc: 'OK' }, 1);
    expect(s.getStatus(1).decision).toEqual({ result: 'OK', confidence: null, productId: 8 });
  });

  it('sunucu sensörü oda değerlerini günceller', () => {
    const s = createStatusState();
    s.handleMessage(
      MQTT_TOPICS.SERVER_SENSOR,
      { sicaklik: 24.5, nem: 41, fan: true, kapi: 'kapali', titresimG: 0.02 },
      0,
    );
    expect(s.getStatus(0).room).toEqual({
      temperature: 24.5,
      humidity: 41,
      fan: true,
      door: 'kapali',
      vibration: 0.02,
    });
    s.handleMessage(MQTT_TOPICS.SERVER_SENSOR, { kapi: 'acik' }, 1);
    expect(s.getStatus(1).room.door).toBe('acik');
    expect(s.getStatus(1).room.temperature).toBe(24.5);
  });

  it('enerji ölçümü voltaj, akım ve gücü yazar', () => {
    const s = createStatusState();
    s.handleMessage(MQTT_TOPICS.ENERGY_MEASUREMENT, { gerilim: 12.1, akim: 1.4, guc: 16.9 }, 0);
    expect(s.getStatus(0).energy).toEqual({ voltage: 12.1, current: 1.4, power: 16.9 });
  });

  it('yangın alarmı aktif/normal ve tip alanını eşler', () => {
    const s = createStatusState();
    const t = MQTT_TOPICS.FIRE_ALARM;

    s.handleMessage(t, { durum: 'aktif', tip: 'deprem' }, 0);
    expect(s.getStatus(0).alarm).toEqual({ active: true, type: 'deprem' });

    s.handleMessage(t, { durum: 'aktif' }, 1);
    expect(s.getStatus(1).alarm).toEqual({ active: true, type: 'yangin' });

    s.handleMessage(t, { durum: 'normal', tip: 'yangin' }, 2);
    expect(s.getStatus(2).alarm).toEqual({ active: false, type: null });
  });

  it('bağlantı durumu kopuk iken twinOnline false olur', () => {
    const s = createStatusState();
    s.setBroker('bagli');
    s.handleMessage(MQTT_TOPICS.BUFFER_STATUS, { durum: 'bos' }, 1000);
    expect(s.getStatus(1000).twinOnline).toBe(true);

    s.setBroker('kopuk');
    expect(s.getStatus(1000).broker).toBe('kopuk');
    expect(s.getStatus(1000).twinOnline).toBe(false);
  });

  it('zaman aşımı sınırında twinOnline doğru değişir', () => {
    const s = createStatusState();
    s.setBroker('bagli');
    const t0 = 10000;
    s.handleMessage(MQTT_TOPICS.BUFFER_STATUS, { durum: 'bos' }, t0);

    expect(STATUS_CONFIG.twinTimeoutMs).toBeGreaterThan(0);
    const limit = t0 + STATUS_CONFIG.twinTimeoutMs;
    expect(s.getStatus(limit).twinOnline).toBe(true);
    expect(s.getStatus(limit + 1).twinOnline).toBe(false);
  });

  it('bağlı değilken (baglaniyor) mesaj gelse de twinOnline false kalır', () => {
    const s = createStatusState();
    s.handleMessage(MQTT_TOPICS.BUFFER_STATUS, { durum: 'bos' }, 0);
    expect(s.getStatus(0).twinOnline).toBe(false);
  });

  it('geçersiz broker değeri yok sayılır', () => {
    const s = createStatusState();
    s.setBroker('bilinmiyor');
    expect(s.getStatus(0).broker).toBe('baglaniyor');
  });

  it('mesaj listesi en fazla maxMessages kadar tutulur, en yenisi başta', () => {
    const s = createStatusState();
    const total = STATUS_CONFIG.maxMessages + 5;
    for (let i = 0; i < total; i += 1) {
      s.handleMessage(MQTT_TOPICS.CONVEYOR_DECISION, { urunId: i, sonuc: 'OK' }, i);
    }
    const status = s.getStatus(total);
    expect(status.messages).toHaveLength(STATUS_CONFIG.maxMessages);
    expect(status.messages[0].at).toBe(total - 1);
    expect(status.messages[0].payload.urunId).toBe(total - 1);
    expect(status.messageCount).toBe(total);
  });

  it('saniyelik sensör ve enerji mesajları listede yalnızca en yeni birer kayıt tutar', () => {
    const s = createStatusState();
    s.handleMessage(MQTT_TOPICS.FIRE_ALARM, { durum: 'normal' }, 0);
    for (let i = 1; i <= 5; i += 1) {
      s.handleMessage(MQTT_TOPICS.SERVER_SENSOR, { sicaklik: 20 + i }, i * 1000);
      s.handleMessage(MQTT_TOPICS.ENERGY_MEASUREMENT, { guc: i }, i * 1000);
    }
    const { messages } = s.getStatus(6000);
    const sensorEntries = messages.filter((m) => m.topic === MQTT_TOPICS.SERVER_SENSOR);
    const energyEntries = messages.filter((m) => m.topic === MQTT_TOPICS.ENERGY_MEASUREMENT);
    expect(sensorEntries).toHaveLength(1);
    expect(sensorEntries[0].payload.sicaklik).toBe(25);
    expect(energyEntries).toHaveLength(1);
    expect(energyEntries[0].payload.guc).toBe(5);
    // Olay mesajı sensör akışıyla itilmemeli
    expect(messages.some((m) => m.topic === MQTT_TOPICS.FIRE_ALARM)).toBe(true);
  });

  it('komut konuları sayılır ve listelenir', () => {
    const s = createStatusState();
    s.handleMessage(MQTT_TOPICS.PRESS_CMD, { komut: 'baslat' }, 500);
    const status = s.getStatus(500);
    expect(status.messageCount).toBe(1);
    expect(status.messages[0]).toEqual({ at: 500, topic: MQTT_TOPICS.PRESS_CMD, payload: { komut: 'baslat' } });
  });

  it('bilinmeyen konu ve geçersiz payload tamamen yok sayılır', () => {
    const s = createStatusState();
    s.setBroker('bagli');
    s.handleMessage('baska/konu', { durum: 'aktif' }, 100);
    s.handleMessage(MQTT_TOPICS.FIRE_ALARM, null, 100);
    s.handleMessage(MQTT_TOPICS.FIRE_ALARM, 'aktif', 100);
    s.handleMessage(MQTT_TOPICS.FIRE_ALARM, [{ durum: 'aktif' }], 100);
    s.handleMessage(MQTT_TOPICS.FIRE_ALARM, undefined, 100);

    const status = s.getStatus(100);
    expect(status.messageCount).toBe(0);
    expect(status.messages).toEqual([]);
    expect(status.lastMessageAt).toBeNull();
    expect(status.twinOnline).toBe(false);
    expect(status.alarm).toEqual({ active: false, type: null });
  });

  it('yanlış tipteki alanlar eski değeri bozmaz', () => {
    const s = createStatusState();
    s.handleMessage(MQTT_TOPICS.SERVER_SENSOR, { sicaklik: 22, fan: true }, 0);
    s.handleMessage(MQTT_TOPICS.SERVER_SENSOR, { sicaklik: '30', fan: 'evet', kapi: 'yarim' }, 1);
    const room = s.getStatus(1).room;
    expect(room.temperature).toBe(22);
    expect(room.fan).toBe(true);
    expect(room.door).toBeNull();
  });

  it('aracıda saklanan eski mesaj değeri günceller ama ikizi açık göstermez', () => {
    const state = createStatusState();
    state.setBroker('bagli');
    state.handleMessage(MQTT_TOPICS.BUFFER_STATUS, { durum: 'dolu' }, 1000, { retained: true });
    const status = state.getStatus(1000);
    expect(status.pocket).toBe('dolu');
    expect(status.twinOnline).toBe(false);
    expect(status.messageCount).toBe(0);
    expect(status.messages).toEqual([]);
  });
});
