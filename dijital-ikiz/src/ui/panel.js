import { LAYOUT_2A4, MQTT_TOPICS, TIMING_CONFIG } from '../config.js';

/**
 * Aşama 3 Kontrol ve İzleme Paneli:
 * - Ürün koyma, bant kontrolü, cebi elle boşaltma (Aşama 4 robot kol öncesi test kolaylığı)
 * - Sahte YOLOv8 modları (Otomatik oran / Hep OK / Hep HATALI / 5 sn Zaman Aşımı) ve hata oranı kaydırıcısı
 * - Simülasyon hızı (0.5x / 1x / 2x / 4x)
 * - Canlı Bant, İstasyon IR20, Alma Cebi IR20, Son Karar ve MQTT olay göstergesi
 */
export function createPanel(
  container,
  { eventBus, mockYolo, onTakePocketProduct, onSimSpeedChange },
) {
  const panel = document.createElement('div');
  panel.id = 'control-panel';

  const initialDefectPct = Math.round(TIMING_CONFIG.defaultDefectRate * 100);

  panel.innerHTML = `
    <div class="panel-row panel-actions">
      <button type="button" id="btn-spawn-product" class="btn-primary">+ Ürünü Banda Koy</button>
      <button type="button" id="btn-take-pocket">Cebi Boşalt</button>
      <button type="button" id="btn-belt-start">Bandı Başlat</button>
      <button type="button" id="btn-belt-stop">Bandı Durdur</button>
      <button type="button" id="btn-line-reset" class="btn-subtle">Sıfırla</button>
    </div>
    <div class="panel-row panel-yolo">
      <span class="status-label">YOLOv8:</span>
      <button type="button" class="btn-yolo active" data-yolo-mode="auto">Oto</button>
      <button type="button" class="btn-yolo" data-yolo-mode="ok">Hep OK</button>
      <button type="button" class="btn-yolo" data-yolo-mode="hatali">Hep HATALI</button>
      <button type="button" class="btn-yolo" data-yolo-mode="timeout">5sn Zaman Aşımı</button>
      <label class="slider-wrap" title="Otomatik modda hatalı ürün olasılığı">
        <span class="status-label">Hata:</span>
        <input type="range" id="input-defect-rate" min="0" max="100" step="5" value="${initialDefectPct}" />
        <strong id="label-defect-rate">%${initialDefectPct}</strong>
      </label>
    </div>
    <div class="panel-row panel-status">
      <div class="status-pill">
        <span class="status-label">Bant:</span>
        <strong id="status-belt">Durdu (${LAYOUT_2A4.conveyor.speedCmPerSec} cm/s)</strong>
      </div>
      <div class="status-pill">
        <span class="status-dot" id="status-ir-dot"></span>
        <span class="status-label">İstasyon IR:</span>
        <strong id="status-ir-text">Boş</strong>
      </div>
      <div class="status-pill">
        <span class="status-dot" id="status-pocket-dot"></span>
        <span class="status-label">Alma Cebi:</span>
        <strong id="status-pocket-text">Boş</strong>
      </div>
      <div class="status-pill">
        <span class="status-label">Son Karar:</span>
        <strong id="status-decision">—</strong>
      </div>
      <div class="speed-group" id="sim-speed-group">
        <span class="status-label">Hız:</span>
      </div>
    </div>
    <div class="panel-mqtt">
      <span class="mqtt-topic" id="mqtt-last-topic">${MQTT_TOPICS.CONVEYOR_STATUS}</span>
      <code id="mqtt-last-payload">Henüz olay yok — "Ürünü Banda Koy" butonuna basın</code>
    </div>
  `;

  container.appendChild(panel);

  const btnSpawn = panel.querySelector('#btn-spawn-product');
  const btnTakePocket = panel.querySelector('#btn-take-pocket');
  const btnStart = panel.querySelector('#btn-belt-start');
  const btnStop = panel.querySelector('#btn-belt-stop');
  const btnReset = panel.querySelector('#btn-line-reset');
  const defectSlider = panel.querySelector('#input-defect-rate');
  const defectLabel = panel.querySelector('#label-defect-rate');
  const yoloButtons = panel.querySelectorAll('.btn-yolo');

  const beltEl = panel.querySelector('#status-belt');
  const irDotEl = panel.querySelector('#status-ir-dot');
  const irTextEl = panel.querySelector('#status-ir-text');
  const pocketDotEl = panel.querySelector('#status-pocket-dot');
  const pocketTextEl = panel.querySelector('#status-pocket-text');
  const decisionEl = panel.querySelector('#status-decision');
  const mqttTopicEl = panel.querySelector('#mqtt-last-topic');
  const mqttPayloadEl = panel.querySelector('#mqtt-last-payload');
  const speedGroupEl = panel.querySelector('#sim-speed-group');

  const speedButtons = new Map();
  for (const mult of TIMING_CONFIG.simSpeedMultipliers) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-speed';
    btn.dataset.speed = String(mult);
    btn.textContent = `${mult}x`;
    if (mult === TIMING_CONFIG.defaultSimSpeed) {
      btn.classList.add('active');
    }
    btn.addEventListener('click', () => {
      for (const b of speedButtons.values()) b.classList.remove('active');
      btn.classList.add('active');
      onSimSpeedChange(mult);
    });
    speedButtons.set(mult, btn);
    speedGroupEl.appendChild(btn);
  }

  yoloButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      yoloButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      mockYolo.setMode(btn.dataset.yoloMode);
    });
  });

  defectSlider.addEventListener('input', () => {
    const pct = Number(defectSlider.value);
    defectLabel.textContent = `%${pct}`;
    mockYolo.setDefectRate(pct / 100);
  });

  btnSpawn.addEventListener('click', () => {
    eventBus.publish(MQTT_TOPICS.FEED_CMD, {});
  });

  btnTakePocket.addEventListener('click', () => {
    onTakePocketProduct();
  });

  btnStart.addEventListener('click', () => {
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'baslat' });
  });

  btnStop.addEventListener('click', () => {
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'durdur' });
  });

  btnReset.addEventListener('click', () => {
    decisionEl.textContent = '—';
    decisionEl.className = '';
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'sifirla' });
  });

  function showMqtt(topic, payload) {
    mqttTopicEl.textContent = topic;
    mqttPayloadEl.textContent = JSON.stringify(payload);
  }

  eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (payload, topic) => {
    showMqtt(topic, payload);
    if (payload.durum === 'karar_zaman_asimi') {
      decisionEl.textContent = 'ZAMAN AŞIMI (5sn)';
      decisionEl.className = 'text-danger';
    }
  });

  eventBus.subscribe(MQTT_TOPICS.CONVEYOR_DECISION, (payload, topic) => {
    showMqtt(topic, payload);
    decisionEl.textContent = `${payload.sonuc} (${Math.round((payload.guven || 0) * 100)}%)`;
    decisionEl.className = payload.sonuc === 'OK' ? 'text-active' : 'text-danger';
  });

  eventBus.subscribe(MQTT_TOPICS.BUFFER_STATUS, (payload, topic) => {
    showMqtt(topic, payload);
  });

  function updateIndicators({
    beltRunning,
    beltSpeedCmPerSec,
    stationIrActive,
    pocketIrActive,
  }) {
    beltEl.textContent = beltRunning
      ? `Çalışıyor (${beltSpeedCmPerSec} cm/s)`
      : `Durdu (${beltSpeedCmPerSec} cm/s)`;
    beltEl.classList.toggle('text-active', beltRunning);

    irDotEl.classList.toggle('ir-on', stationIrActive);
    irTextEl.textContent = stationIrActive ? 'Algıladı' : 'Boş';

    pocketDotEl.classList.toggle('ir-on', pocketIrActive);
    pocketTextEl.textContent = pocketIrActive ? 'Dolu' : 'Boş';
  }

  return {
    element: panel,
    updateIndicators,
  };
}
