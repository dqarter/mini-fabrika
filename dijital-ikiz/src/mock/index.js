import { MQTT_TOPICS } from '../config.js';

/**
 * PC Koordinatör Modülü (Aşama 4):
 * Spesifikasyon 2A.4 kuralı:
 * "Cep IR'ı 'dolu' bildirince PC kola `depo/komut {kol: 'A', hedef: 'hazne'}` gönderir."
 */
export function createPcCoordinator({ eventBus }) {
  let pocketFull = false;
  let armAvailable = true;
  let alarmActive = false;

  function tryDispatchArm() {
    if (!alarmActive && pocketFull && armAvailable) {
      armAvailable = false;
      eventBus.publish(MQTT_TOPICS.STORAGE_CMD, {
        kol: 'A',
        hedef: 'hazne',
      });
    }
  }

  const unsubBuffer = eventBus.subscribe(MQTT_TOPICS.BUFFER_STATUS, (payload = {}) => {
    pocketFull = payload.durum === 'dolu';
    tryDispatchArm();
  });

  const unsubStorage = eventBus.subscribe(MQTT_TOPICS.STORAGE_STATUS, (payload = {}) => {
    if (payload.durum === 'tamam' || payload.durum === 'hazir') {
      armAvailable = true;
      tryDispatchArm();
    } else if (payload.durum === 'mesgul' || payload.durum === 'ariza') {
      armAvailable = false;
    }
  });

  const unsubAlarm = eventBus.subscribe(MQTT_TOPICS.FIRE_ALARM, (payload = {}) => {
    alarmActive = payload.durum === 'aktif';
    if (!alarmActive) {
      tryDispatchArm();
    }
  });

  function dispose() {
    unsubBuffer();
    unsubStorage();
    unsubAlarm();
  }

  return {
    dispose,
  };
}
