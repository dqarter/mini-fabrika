/**
 * Durum arayüzü için saf durum deposu (three ve DOM yok).
 * MQTT mesajlarını alır, arayüzün okuyacağı tek bir durum nesnesi tutar.
 */
import { MQTT_TOPICS, STATUS_CONFIG } from '../config.js';

const BROKER_STATES = ['baglaniyor', 'bagli', 'kopuk'];
const ALWAYS_LATEST_TOPICS = [MQTT_TOPICS.SERVER_SENSOR, MQTT_TOPICS.ENERGY_MEASUREMENT];
const KNOWN_TOPICS = Object.values(MQTT_TOPICS);

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isText(value) {
  return typeof value === 'string' && value.length > 0;
}

function createEmptyState() {
  return {
    broker: 'baglaniyor',
    lastMessageAt: null,
    messageCount: 0,
    belt: { running: null, speed: null, event: null },
    pocket: null,
    arm: { state: null, detail: null },
    decision: { result: null, confidence: null, productId: null },
    room: { temperature: null, humidity: null, fan: null, door: null, vibration: null },
    energy: { voltage: null, current: null, power: null },
    alarm: { active: false, type: null },
    messages: [],
  };
}

export function createStatusState() {
  let state = createEmptyState();

  // Her mesajda eski değerleri koruyarak yalnızca gelen alanları günceller
  const handlers = {
    [MQTT_TOPICS.CONVEYOR_STATUS](p) {
      if (isText(p.durum)) state.belt.event = p.durum;
      if (p.bant === 'calisiyor') state.belt.running = true;
      else if (p.bant === 'durdu') state.belt.running = false;
      if (isFiniteNumber(p.hiz)) state.belt.speed = p.hiz;
      if (p.durum === 'sifirlandi') state.decision = createEmptyState().decision;
    },
    [MQTT_TOPICS.BUFFER_STATUS](p) {
      if (p.durum === 'bos' || p.durum === 'dolu') state.pocket = p.durum;
    },
    [MQTT_TOPICS.STORAGE_STATUS](p) {
      if (!isText(p.durum)) return;
      let detail = null;
      if (p.durum === 'ariza' && isText(p.neden)) detail = p.neden;
      else if (p.durum === 'tamam' && p.slot !== undefined && p.slot !== null) detail = `Yuva ${p.slot}`;
      else if (p.durum === 'tekrar_deniyor' && p.deneme !== undefined && p.deneme !== null) {
        detail = `Deneme ${p.deneme}`;
      }
      state.arm = { state: p.durum, detail };
    },
    [MQTT_TOPICS.CONVEYOR_DECISION](p) {
      // Yeni karar eskisinin güvenini taşımaz
      const result = p.sonuc === 'OK' || p.sonuc === 'HATALI' ? p.sonuc : null;
      state.decision = {
        result,
        confidence: isFiniteNumber(p.guven) ? p.guven : null,
        productId: isFiniteNumber(p.urunId) ? p.urunId : null,
      };
    },
    [MQTT_TOPICS.SERVER_SENSOR](p) {
      const room = state.room;
      if (isFiniteNumber(p.sicaklik)) room.temperature = p.sicaklik;
      if (isFiniteNumber(p.nem)) room.humidity = p.nem;
      if (typeof p.fan === 'boolean') room.fan = p.fan;
      if (p.kapi === 'acik' || p.kapi === 'kapali') room.door = p.kapi;
      if (isFiniteNumber(p.titresimG)) room.vibration = p.titresimG;
    },
    [MQTT_TOPICS.ENERGY_MEASUREMENT](p) {
      const energy = state.energy;
      if (isFiniteNumber(p.gerilim)) energy.voltage = p.gerilim;
      if (isFiniteNumber(p.akim)) energy.current = p.akim;
      if (isFiniteNumber(p.guc)) energy.power = p.guc;
    },
    [MQTT_TOPICS.FIRE_ALARM](p) {
      if (p.durum === 'aktif') {
        state.alarm = { active: true, type: p.tip === 'deprem' ? 'deprem' : 'yangin' };
      } else if (p.durum === 'normal') {
        state.alarm = { active: false, type: null };
      }
    },
  };

  return {
    setBroker(value) {
      if (BROKER_STATES.includes(value)) state.broker = value;
    },

    handleMessage(topic, payload, nowMs, { retained = false } = {}) {
      // Bilinmeyen konu ve geçersiz payload tamamen yok sayılır
      if (!KNOWN_TOPICS.includes(topic)) return;
      if (!isPlainObject(payload)) return;

      // Aracının sakladığı eski mesaj son durumu verir ama ikizin şu an açık olduğunu göstermez
      if (retained) {
        handlers[topic]?.(payload);
        return;
      }

      state.messageCount += 1;
      state.lastMessageAt = nowMs;

      // Saniyede bir gelen sensör ve enerji ölçümleri listeyi doldurmasın
      if (ALWAYS_LATEST_TOPICS.includes(topic)) {
        state.messages = state.messages.filter((entry) => entry.topic !== topic);
      }
      state.messages.unshift({ at: nowMs, topic, payload: { ...payload } });
      if (state.messages.length > STATUS_CONFIG.maxMessages) {
        state.messages.length = STATUS_CONFIG.maxMessages;
      }

      handlers[topic]?.(payload);
    },

    getStatus(nowMs) {
      const s = state;
      return {
        broker: s.broker,
        twinOnline:
          s.broker === 'bagli' &&
          s.lastMessageAt !== null &&
          nowMs - s.lastMessageAt <= STATUS_CONFIG.twinTimeoutMs,
        lastMessageAt: s.lastMessageAt,
        messageCount: s.messageCount,
        belt: { ...s.belt },
        pocket: s.pocket,
        arm: { ...s.arm },
        decision: { ...s.decision },
        room: { ...s.room },
        energy: { ...s.energy },
        alarm: { ...s.alarm },
        messages: s.messages.map((entry) => ({
          at: entry.at,
          topic: entry.topic,
          payload: { ...entry.payload },
        })),
      };
    },
  };
}
