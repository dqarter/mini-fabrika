import { LAYOUT_2A4, MQTT_TOPICS, TIMING_CONFIG } from '../config.js';

/**
 * Aşama 2 Kontrol ve İzleme Paneli:
 * - Ürünü banda koyma (`fabrika/besleme/komut`)
 * - Bant başlat / durdur / sıfırla (`fabrika/konveyor/komut`)
 * - Simülasyon hızı seçici (0.5x / 1x / 2x / 4x)
 * - Canlı bant, IR20 ve `fabrika/konveyor/durum` MQTT mesaj göstergesi
 */
export function createPanel(container, { eventBus, onSimSpeedChange }) {
  const panel = document.createElement('div');
  panel.id = 'control-panel';

  panel.innerHTML = `
    <div class="panel-row panel-actions">
      <button type="button" id="btn-spawn-product" class="btn-primary">+ Ürünü Banda Koy</button>
      <button type="button" id="btn-belt-start">Bandı Başlat</button>
      <button type="button" id="btn-belt-stop">Bandı Durdur</button>
      <button type="button" id="btn-line-reset" class="btn-subtle">Sıfırla</button>
    </div>
    <div class="panel-row panel-status">
      <div class="status-pill">
        <span class="status-label">Bant:</span>
        <strong id="status-belt">Durdu (${LAYOUT_2A4.conveyor.speedCmPerSec} cm/s)</strong>
      </div>
      <div class="status-pill">
        <span class="status-dot" id="status-ir-dot"></span>
        <span class="status-label">İstasyon IR20:</span>
        <strong id="status-ir-text">Boş</strong>
      </div>
      <div class="speed-group" id="sim-speed-group">
        <span class="status-label">Hız:</span>
      </div>
    </div>
    <div class="panel-mqtt">
      <span class="mqtt-topic">${MQTT_TOPICS.CONVEYOR_STATUS}</span>
      <code id="mqtt-last-payload">Henüz olay yok — "Ürünü Banda Koy" butonuna basın</code>
    </div>
  `;

  container.appendChild(panel);

  const btnSpawn = panel.querySelector('#btn-spawn-product');
  const btnStart = panel.querySelector('#btn-belt-start');
  const btnStop = panel.querySelector('#btn-belt-stop');
  const btnReset = panel.querySelector('#btn-line-reset');
  const beltEl = panel.querySelector('#status-belt');
  const irDotEl = panel.querySelector('#status-ir-dot');
  const irTextEl = panel.querySelector('#status-ir-text');
  const mqttPayloadEl = panel.querySelector('#mqtt-last-payload');
  const speedGroupEl = panel.querySelector('#sim-speed-group');

  // Simülasyon hız çarpanı butonları (0.5x / 1x / 2x / 4x)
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

  btnSpawn.addEventListener('click', () => {
    eventBus.publish(MQTT_TOPICS.FEED_CMD, {});
  });

  btnStart.addEventListener('click', () => {
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'baslat' });
  });

  btnStop.addEventListener('click', () => {
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'durdur' });
  });

  btnReset.addEventListener('click', () => {
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'sifirla' });
  });

  function updateIndicators({ beltRunning, beltSpeedCmPerSec, stationIrActive }) {
    beltEl.textContent = beltRunning
      ? `Çalışıyor (${beltSpeedCmPerSec} cm/s)`
      : `Durdu (${beltSpeedCmPerSec} cm/s)`;
    beltEl.classList.toggle('text-active', beltRunning);

    irDotEl.classList.toggle('ir-on', stationIrActive);
    irTextEl.textContent = stationIrActive ? 'Ürün Algılandı' : 'Boş';
  }

  eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (payload) => {
    mqttPayloadEl.textContent = JSON.stringify(payload);
  });

  return {
    element: panel,
    updateIndicators,
  };
}
