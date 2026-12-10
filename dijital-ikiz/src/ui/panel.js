import { LAYOUT_2A4, MQTT_TOPICS, TIMING_CONFIG } from '../config.js';

/**
 * Aşama 5 Kontrol, Oda Sensörleri, Alarm ve Olay Günlüğü Paneli.
 */
export function createPanel(
  container,
  {
    eventBus,
    mockYolo,
    roomLogic,
    buzzerAudio,
    onInjectArmSlip,
    onSimSpeedChange,
  },
) {
  const panel = document.createElement('div');
  panel.id = 'control-panel';

  const initialDefectPct = Math.round(TIMING_CONFIG.defaultDefectRate * 100);

  panel.innerHTML = `
    <div id="alarm-banner" class="alarm-banner hidden">
      <strong id="alarm-banner-text">ACİL ALARM AKTİF — HAT VE KOL DURDURULDU</strong>
      <button type="button" id="btn-alarm-clear-top" class="btn-clear-alarm">Alarmı Kaldır</button>
    </div>
    <div class="panel-row panel-actions">
      <button type="button" id="btn-spawn-product" class="btn-primary">+ Ürünü Banda Koy</button>
      <button type="button" id="btn-belt-start">Bandı Başlat</button>
      <button type="button" id="btn-belt-stop">Bandı Durdur</button>
      <button type="button" id="btn-arm-slip">Kol Tutma Hatası</button>
      <button type="button" id="btn-line-reset" class="btn-subtle">Sıfırla</button>
    </div>
    <div class="panel-row panel-alarms">
      <span class="status-label">Oda &amp; Alarm:</span>
      <button type="button" id="btn-fire-alarm" class="btn-danger">Yangın Alarmı</button>
      <button type="button" id="btn-quake-alarm" class="btn-warn">Deprem (ADXL345)</button>
      <button type="button" id="btn-alarm-clear">Alarmı Kaldır</button>
      <button type="button" id="btn-toggle-heater">Odayı Isıt</button>
      <button type="button" id="btn-toggle-door">Kapı Aç/Kapat</button>
      <button type="button" id="btn-toggle-mute" class="btn-subtle">Ses: Açık</button>
    </div>
    <div class="panel-row panel-yolo">
      <span class="status-label">YOLOv8:</span>
      <button type="button" class="btn-yolo active" data-yolo-mode="auto">Oto</button>
      <button type="button" class="btn-yolo" data-yolo-mode="ok">Hep OK</button>
      <button type="button" class="btn-yolo" data-yolo-mode="hatali">Hep HATALI</button>
      <button type="button" class="btn-yolo" data-yolo-mode="timeout">5sn Zaman Aşımı</button>
      <label class="slider-wrap">
        <span class="status-label">Hata:</span>
        <input type="range" id="input-defect-rate" min="0" max="100" step="5" value="${initialDefectPct}" />
        <strong id="label-defect-rate">%${initialDefectPct}</strong>
      </label>
      <div class="speed-group" id="sim-speed-group">
        <span class="status-label">Hız:</span>
      </div>
    </div>
    <div class="panel-row panel-status">
      <div class="status-pill">
        <span class="status-label">Bant:</span>
        <strong id="status-belt">Durdu (${LAYOUT_2A4.conveyor.speedCmPerSec} cm/s)</strong>
      </div>
      <div class="status-pill">
        <span class="status-dot" id="status-pocket-dot"></span>
        <span class="status-label">Cep:</span>
        <strong id="status-pocket-text">Boş</strong>
      </div>
      <div class="status-pill">
        <span class="status-label">Kol:</span>
        <strong id="status-arm">Hazır</strong>
      </div>
      <div class="status-pill">
        <span class="status-label">Hazne:</span>
        <strong id="status-bin-count">0 (#1)</strong>
      </div>
      <div class="status-pill">
        <span class="status-label">DHT22:</span>
        <strong id="status-dht">25.0°C · %48</strong>
      </div>
      <div class="status-pill">
        <span class="status-label">Fan:</span>
        <strong id="status-fan">Kapalı</strong>
      </div>
      <div class="status-pill">
        <span class="status-label">INA219:</span>
        <strong id="status-energy">12.0V · 0.25A · 3.0W</strong>
      </div>
      <div class="status-pill">
        <span class="status-label">Kapı:</span>
        <strong id="status-door">Kapalı</strong>
      </div>
    </div>
    <div class="panel-mqtt">
      <span class="mqtt-topic" id="mqtt-last-topic">${MQTT_TOPICS.CONVEYOR_STATUS}</span>
      <code id="mqtt-last-payload">Henüz olay yok — "Ürünü Banda Koy" butonuna basın</code>
    </div>
  `;

  container.appendChild(panel);

  // Sağ altta Bölüm 11 `olay` şemasına uygun canlı Olay Günlüğü kutusu
  const logBox = document.createElement('div');
  logBox.id = 'event-log-panel';
  logBox.innerHTML = `
    <div class="log-header">
      <strong>Olay Günlüğü</strong>
      <span id="log-count" class="status-label">0 kayıt</span>
    </div>
    <ul id="event-log-list"></ul>
  `;
  container.appendChild(logBox);

  const alarmBanner = panel.querySelector('#alarm-banner');
  const alarmBannerText = panel.querySelector('#alarm-banner-text');
  const btnSpawn = panel.querySelector('#btn-spawn-product');
  const btnStart = panel.querySelector('#btn-belt-start');
  const btnStop = panel.querySelector('#btn-belt-stop');
  const btnArmSlip = panel.querySelector('#btn-arm-slip');
  const btnReset = panel.querySelector('#btn-line-reset');

  const btnFire = panel.querySelector('#btn-fire-alarm');
  const btnQuake = panel.querySelector('#btn-quake-alarm');
  const btnClear = panel.querySelector('#btn-alarm-clear');
  const btnClearTop = panel.querySelector('#btn-alarm-clear-top');
  const btnHeater = panel.querySelector('#btn-toggle-heater');
  const btnDoor = panel.querySelector('#btn-toggle-door');
  const btnMute = panel.querySelector('#btn-toggle-mute');

  const defectSlider = panel.querySelector('#input-defect-rate');
  const defectLabel = panel.querySelector('#label-defect-rate');
  const yoloButtons = panel.querySelectorAll('.btn-yolo');

  const beltEl = panel.querySelector('#status-belt');
  const pocketDotEl = panel.querySelector('#status-pocket-dot');
  const pocketTextEl = panel.querySelector('#status-pocket-text');
  const armEl = panel.querySelector('#status-arm');
  const binCountEl = panel.querySelector('#status-bin-count');
  const dhtEl = panel.querySelector('#status-dht');
  const fanEl = panel.querySelector('#status-fan');
  const energyEl = panel.querySelector('#status-energy');
  const doorEl = panel.querySelector('#status-door');

  const mqttTopicEl = panel.querySelector('#mqtt-last-topic');
  const mqttPayloadEl = panel.querySelector('#mqtt-last-payload');
  const speedGroupEl = panel.querySelector('#sim-speed-group');

  const logListEl = logBox.querySelector('#event-log-list');
  const logCountEl = logBox.querySelector('#log-count');
  let lastRenderedEventId = -1;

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
    buzzerAudio.unlock();
    eventBus.publish(MQTT_TOPICS.FEED_CMD, {});
  });

  btnStart.addEventListener('click', () => {
    buzzerAudio.unlock();
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'baslat' });
  });

  btnStop.addEventListener('click', () => {
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'durdur' });
  });

  btnArmSlip.addEventListener('click', () => {
    onInjectArmSlip(1);
    btnArmSlip.classList.add('active');
    setTimeout(() => btnArmSlip.classList.remove('active'), 600);
  });

  btnFire.addEventListener('click', () => {
    buzzerAudio.unlock();
    roomLogic.triggerFireAlarm();
  });

  btnQuake.addEventListener('click', () => {
    buzzerAudio.unlock();
    roomLogic.triggerEarthquake();
  });

  function handleClearAlarm() {
    roomLogic.clearAlarm();
  }
  btnClear.addEventListener('click', handleClearAlarm);
  btnClearTop.addEventListener('click', handleClearAlarm);

  btnHeater.addEventListener('click', () => {
    const next = !roomLogic.getState().heaterActive;
    roomLogic.setHeaterActive(next);
    btnHeater.classList.toggle('active', next);
    btnHeater.textContent = next ? 'Isıtıcı: Açık' : 'Odayı Isıt';
  });

  btnDoor.addEventListener('click', () => {
    roomLogic.toggleDoor();
  });

  btnMute.addEventListener('click', () => {
    const nextMuted = !buzzerAudio.isMuted();
    buzzerAudio.setMuted(nextMuted);
    btnMute.textContent = nextMuted ? 'Ses: Kapalı' : 'Ses: Açık';
  });

  btnReset.addEventListener('click', () => {
    btnHeater.classList.remove('active');
    btnHeater.textContent = 'Odayı Isıt';
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'sifirla' });
  });

  function showMqtt(topic, payload) {
    mqttTopicEl.textContent = topic;
    mqttPayloadEl.textContent = JSON.stringify(payload);
  }

  for (const topic of [
    MQTT_TOPICS.CONVEYOR_STATUS,
    MQTT_TOPICS.CONVEYOR_DECISION,
    MQTT_TOPICS.BUFFER_STATUS,
    MQTT_TOPICS.STORAGE_CMD,
    MQTT_TOPICS.STORAGE_STATUS,
    MQTT_TOPICS.FIRE_ALARM,
  ]) {
    eventBus.subscribe(topic, (payload, t) => showMqtt(t, payload));
  }

  function renderEventLog(entries) {
    const topId = entries[0]?.id ?? 0;
    if (topId === lastRenderedEventId && entries.length === logListEl.childElementCount) {
      return;
    }
    lastRenderedEventId = topId;
    logCountEl.textContent = `${entries.length} kayıt`;

    logListEl.innerHTML = '';
    for (const item of entries.slice(0, 12)) {
      const li = document.createElement('li');
      li.className = `log-item log-${item.seviye}`;
      const timeShort = item.zaman.slice(11, 19);
      li.innerHTML = `<span class="log-time">${timeShort}</span><span class="log-badge">${item.seviye.toUpperCase()}</span><span class="log-msg">[${item.kaynak}] ${item.mesaj}</span>`;
      logListEl.appendChild(li);
    }
  }

  function updateIndicators(lineState, armState, roomState) {
    if (lineState.alarmHalted) {
      beltEl.textContent = 'ALARM DURDU';
      beltEl.className = 'text-danger';
    } else {
      beltEl.textContent = lineState.beltRunning
        ? `Çalışıyor (${lineState.beltSpeedCmPerSec} cm/s)`
        : `Durdu (${lineState.beltSpeedCmPerSec} cm/s)`;
      beltEl.className = lineState.beltRunning ? 'text-active' : '';
    }

    pocketDotEl.classList.toggle('ir-on', lineState.pocketIrActive);
    pocketTextEl.textContent = lineState.pocketIrActive ? 'Dolu' : 'Boş';

    if (armState.alarmHalted) {
      armEl.textContent = 'ALARM DURDU';
      armEl.className = 'text-danger';
    } else if (armState.state === 'FAULT') {
      armEl.textContent = `ARIZA (${armState.faultReason})`;
      armEl.className = 'text-danger';
    } else if (armState.state === 'BUSY') {
      armEl.textContent =
        armState.retriesUsed > 0 ? `Meşgul (#${armState.retriesUsed})` : 'Meşgul';
      armEl.className = 'text-active';
    } else {
      armEl.textContent = 'Hazır';
      armEl.className = '';
    }

    binCountEl.textContent = `${armState.storedCount} (#${armState.nextSlotIndex + 1})`;

    dhtEl.textContent = `${roomState.measuredTempC.toFixed(1)}°C · %${Math.round(roomState.measuredHumidity)}`;
    fanEl.textContent = roomState.fanActive ? 'Dönüyor' : 'Kapalı';
    fanEl.className = roomState.fanActive ? 'text-active' : '';

    energyEl.textContent = `${roomState.voltageV.toFixed(1)}V · ${roomState.currentA.toFixed(2)}A · ${roomState.powerW.toFixed(1)}W`;

    doorEl.textContent = roomState.doorOpen ? 'Açık' : 'Kapalı';
    doorEl.className = roomState.doorOpen ? 'text-warn' : '';
    btnDoor.classList.toggle('active', roomState.doorOpen);

    alarmBanner.classList.toggle('hidden', !roomState.alarmActive);
    if (roomState.alarmActive) {
      const label =
        roomState.alarmType === 'deprem'
          ? 'DEPREM ALARMI (ADXL345) — BANT VE ROBOT KOL DURDURULDU!'
          : 'YANGIN ALARMI — BANT VE ROBOT KOL DURDURULDU!';
      alarmBannerText.textContent = label;
    }

    renderEventLog(roomState.eventLog);
  }

  return {
    element: panel,
    logElement: logBox,
    updateIndicators,
  };
}
