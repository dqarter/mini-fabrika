import { MQTT_TOPICS, TIMING_CONFIG } from '../config.js';

/**
 * Tek Tıkla Demo Senaryosu Yürütücüsü (Aşama 6).
 * Simülasyon zamanıyla (`update(dtSec)`) çalışır, böylece 0.5x–4x hız çarpanına tam uyumludur.
 */
export function createScenarioRunner({ eventBus, mockYolo, armLogic, roomLogic }) {
  let remainingSpawns = 0;
  let spawnTimerSec = 0;
  let activeScenarioName = null;

  function cancelBatch() {
    remainingSpawns = 0;
    spawnTimerSec = 0;
    activeScenarioName = null;
  }

  function runScenario(key) {
    cancelBatch();
    roomLogic.clearAlarm();

    if (key === 'ok_flow') {
      activeScenarioName = 'Sağlam Ürün Akışı';
      mockYolo.setMode('ok');
      eventBus.publish(MQTT_TOPICS.FEED_CMD, {});
      return activeScenarioName;
    }

    if (key === 'defect_flow') {
      activeScenarioName = 'Hatalı Ürün Ayrımı';
      mockYolo.setMode('hatali');
      eventBus.publish(MQTT_TOPICS.FEED_CMD, {});
      return activeScenarioName;
    }

    if (key === 'timeout_flow') {
      activeScenarioName = '5 sn Karar Zaman Aşımı';
      mockYolo.setMode('timeout');
      eventBus.publish(MQTT_TOPICS.FEED_CMD, {});
      return activeScenarioName;
    }

    if (key === 'arm_fault') {
      activeScenarioName = 'Kol Tutma Arızası (2 Tekrar)';
      mockYolo.setMode('ok');
      armLogic.injectGripFailures(3);
      eventBus.publish(MQTT_TOPICS.FEED_CMD, {});
      return activeScenarioName;
    }

    if (key === 'batch_4') {
      activeScenarioName = "4'lü Otomatik Üretim";
      mockYolo.setMode('auto');
      eventBus.publish(MQTT_TOPICS.FEED_CMD, {});
      remainingSpawns = TIMING_CONFIG.batchScenarioCount - 1;
      spawnTimerSec = TIMING_CONFIG.batchSpawnIntervalSec;
      return activeScenarioName;
    }

    return null;
  }

  function update(dtSec) {
    if (remainingSpawns <= 0 || dtSec <= 0) return;
    if (roomLogic.getState().alarmActive) return;

    spawnTimerSec -= dtSec;
    if (spawnTimerSec <= 0) {
      eventBus.publish(MQTT_TOPICS.FEED_CMD, {});
      remainingSpawns -= 1;
      spawnTimerSec = remainingSpawns > 0 ? TIMING_CONFIG.batchSpawnIntervalSec : 0;
      if (remainingSpawns === 0) {
        activeScenarioName = null;
      }
    }
  }

  eventBus.subscribe(MQTT_TOPICS.CONVEYOR_CMD, (payload = {}) => {
    if (payload.komut === 'sifirla') {
      cancelBatch();
    }
  });

  function getState() {
    return {
      activeScenarioName,
      remainingSpawns,
    };
  }

  return {
    runScenario,
    cancelBatch,
    update,
    getState,
  };
}
