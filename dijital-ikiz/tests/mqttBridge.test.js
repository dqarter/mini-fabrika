import { describe, expect, it } from 'vitest';
import { MQTT_TOPICS } from '../src/config.js';
import { createEventBus } from '../src/core/eventBus.js';
import { createMqttBridge } from '../src/net/mqttBridge.js';

function createFakeClient() {
  const handlers = {};
  return {
    connected: false,
    sent: [],
    publish(topic, body, options) {
      this.sent.push({ topic, payload: JSON.parse(body), retain: options.retain });
    },
    on(name, fn) {
      handlers[name] = fn;
    },
    connect() {
      this.connected = true;
      handlers.connect();
    },
    end() {},
  };
}

describe('MQTT köprüsü: ikizden Mosquitto\'ya', () => {
  it('bağlıyken her mesajı aynı konuyla gönderir, yalnızca durumları saklatır', () => {
    const eventBus = createEventBus();
    const client = createFakeClient();
    createMqttBridge({ eventBus, client });
    client.connect();

    eventBus.publish(MQTT_TOPICS.CONVEYOR_STATUS, { durum: 'calisiyor' });
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'durdur' });

    expect(client.sent).toEqual([
      { topic: 'fabrika/konveyor/durum', payload: { durum: 'calisiyor' }, retain: true },
      { topic: 'fabrika/konveyor/komut', payload: { komut: 'durdur' }, retain: false },
    ]);
  });

  it('bağlantı yokken biriktirmez, bağlanınca yalnızca son durumu gönderir', () => {
    const eventBus = createEventBus();
    const client = createFakeClient();
    createMqttBridge({ eventBus, client });

    eventBus.publish(MQTT_TOPICS.BUFFER_STATUS, { durum: 'dolu' });
    eventBus.publish(MQTT_TOPICS.BUFFER_STATUS, { durum: 'bos' });
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'baslat' });
    expect(client.sent).toEqual([]);

    client.connect();
    expect(client.sent).toEqual([
      { topic: 'fabrika/tampon/durum', payload: { durum: 'bos' }, retain: true },
    ]);
  });
});
