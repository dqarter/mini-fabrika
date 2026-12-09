import { MQTT_TOPICS, TIMING_CONFIG } from '../config.js';

/**
 * Sahte YOLOv8 Görüntü İşleme Modülü (Aşama 3).
 *
 * - `fabrika/konveyor/durum` üzerinde `istasyonda_durdu` olayını dinler.
 * - Simülasyon zamanıyla (`update(dtSec)`) gecikmeli çalışır (hız çarpanına uyumludur).
 * - Ayarlanabilir hata oranına (`defectRate`) veya zorlanmış test moduna (`auto` | `ok` | `hatali` | `timeout`)
 *   göre `fabrika/konveyor/karar` yayınlar (`timeout` modunda 5 sn zaman aşımını test etmek için sessiz kalır).
 */
export function createMockYolo({ eventBus, randomFn = Math.random }) {
  let defectRate = TIMING_CONFIG.defaultDefectRate;
  let mode = 'auto'; // 'auto' | 'ok' | 'hatali' | 'timeout'
  let pendingTask = null;

  function sampleRange([minVal, maxVal]) {
    return minVal + (maxVal - minVal) * randomFn();
  }

  function setDefectRate(rate) {
    defectRate = Math.max(0, Math.min(1, Number(rate)));
  }

  function setMode(newMode) {
    mode = newMode;
  }

  const unsubStatus = eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (payload = {}) => {
    if (payload.durum === 'sifirlandi') {
      pendingTask = null;
      return;
    }
    if (payload.durum !== 'istasyonda_durdu') return;

    if (mode === 'timeout') {
      // Zaman aşımı testi: karar yayınlanmaz, ESP32 #1 5 sn sonra ürünü bozuk kutusuna gönderir
      pendingTask = null;
      return;
    }

    pendingTask = {
      urunId: payload.urunId,
      remainingSec: sampleRange(TIMING_CONFIG.yoloDelayRangeSec),
    };
  });

  function update(dtSec) {
    if (!pendingTask || dtSec <= 0) return;

    pendingTask.remainingSec -= dtSec;
    if (pendingTask.remainingSec > 0) return;

    const task = pendingTask;
    pendingTask = null;

    let isDefective = false;
    if (mode === 'ok') {
      isDefective = false;
    } else if (mode === 'hatali') {
      isDefective = true;
    } else {
      isDefective = randomFn() < defectRate;
    }

    const sonuc = isDefective ? 'HATALI' : 'OK';
    const guven = Number(sampleRange(TIMING_CONFIG.yoloConfidenceRange).toFixed(2));

    eventBus.publish(MQTT_TOPICS.CONVEYOR_DECISION, {
      urunId: task.urunId,
      sonuc,
      guven,
    });
  }

  function getState() {
    return {
      defectRate,
      mode,
      analyzing: pendingTask !== null,
    };
  }

  function dispose() {
    unsubStatus();
  }

  return {
    update,
    setDefectRate,
    setMode,
    getState,
    dispose,
  };
}
