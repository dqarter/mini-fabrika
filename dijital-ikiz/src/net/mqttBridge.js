import { MQTT_TOPICS } from '../config.js';

/** Son değeri aracıda saklanan (retain) konular: durum sayfası sonradan açılsa da son durumu görür. */
export const RETAINED_TOPICS = Object.freeze([
  MQTT_TOPICS.CONVEYOR_STATUS,
  MQTT_TOPICS.BUFFER_STATUS,
  MQTT_TOPICS.STORAGE_STATUS,
  MQTT_TOPICS.SERVER_SENSOR,
  MQTT_TOPICS.ENERGY_MEASUREMENT,
  MQTT_TOPICS.FIRE_ALARM,
]);

/**
 * İkizin olay veriyolundaki her mesajı aynı konu adıyla Mosquitto'ya gönderir.
 * Tek yönlüdür: dışarıdan komut almaz. Bağlantı yokken ikiz etkilenmeden çalışır,
 * bağlanınca yalnızca konuların son değeri gönderilir (eski mesajlar biriktirilmez).
 *
 * `client`: mqtt.js istemcisi (`connected`, `publish`, `on`, `end`).
 */
export function createMqttBridge({ eventBus, client }) {
  const lastPayloads = new Map();
  const retained = new Set(RETAINED_TOPICS);

  function send(topic, payload) {
    client.publish(topic, JSON.stringify(payload), { qos: 0, retain: retained.has(topic) });
  }

  const unsubscribers = Object.values(MQTT_TOPICS).map((topic) =>
    eventBus.subscribe(topic, (payload = {}) => {
      if (retained.has(topic)) lastPayloads.set(topic, payload);
      if (client.connected) send(topic, payload);
    }),
  );

  client.on('connect', () => {
    for (const [topic, payload] of lastPayloads) send(topic, payload);
  });

  function dispose() {
    for (const unsubscribe of unsubscribers) unsubscribe();
    client.end();
  }

  return { dispose };
}
