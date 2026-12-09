import { MQTT_TOPICS } from '../config.js';

const VALID_TOPICS = new Set(Object.values(MQTT_TOPICS));

/**
 * Konu tabanlı olay veriyolu.
 * Yalnızca spesifikasyonda tanımlı MQTT konularını kabul eder (three bağımlılığı yoktur).
 */
export function createEventBus() {
  const subscribers = new Map();

  function assertValidTopic(topic) {
    if (!VALID_TOPICS.has(topic)) {
      throw new Error(`Geçersiz MQTT konusu: "${topic}"`);
    }
  }

  function subscribe(topic, handler) {
    assertValidTopic(topic);
    if (!subscribers.has(topic)) {
      subscribers.set(topic, new Set());
    }
    subscribers.get(topic).add(handler);
    return () => {
      subscribers.get(topic)?.delete(handler);
    };
  }

  function publish(topic, payload = {}) {
    assertValidTopic(topic);
    const handlers = subscribers.get(topic);
    if (!handlers) return;
    for (const handler of handlers) {
      handler(payload, topic);
    }
  }

  function clear() {
    subscribers.clear();
  }

  return {
    subscribe,
    publish,
    clear,
  };
}
