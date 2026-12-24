import mqtt from 'mqtt';
import { MQTT_CONFIG } from '../config.js';

/** Mosquitto'ya WebSocket ile bağlanır; koparsa kendiliğinden yeniden dener. */
export function connectBroker() {
  return mqtt.connect(MQTT_CONFIG.url, {
    reconnectPeriod: MQTT_CONFIG.reconnectPeriodMs,
    connectTimeout: MQTT_CONFIG.connectTimeoutMs,
    queueQoSZero: false,
  });
}
