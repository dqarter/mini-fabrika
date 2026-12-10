import {
  LAYOUT_2A4,
  MQTT_TOPICS,
  PRODUCT_CONFIG,
  TIMING_CONFIG,
} from '../config.js';

/**
 * Aşama 6 Tam Kontrol ve İzleme Paneli:
 * - Üst sayaç şeridi (Giren, OK, Hatalı, Depolanan, Bozuk Kutusu + H1..H4 hazne yuvaları)
 * - Bant başlat / durdur / hız kaydırıcısı (2–15 cm/s), ürün ekle, sıfırla
 * - YOLOv8 modları ve hata oranı (%0–%100)
 * - Hazır demo senaryoları (Sağlam, Hatalı, 4'lü Üretim, Kol Arıza, Yangın, Deprem, Isıtıcı, Kapı, 12V Güç)
 * - Simülasyon hızı (0.5x / 1x / 2x / 4x)
 * - Sekmeli Olay Günlüğü (`olay`) ve Ürün Kayıtları (`urun`)
 */
export function createPanel(
  container,
  {
    eventBus,
    mockYolo,
    roomLogic,
    scenarioRunner,
    buzzerAudio,
    onSimSpeedChange,
  },
) {
  const initialDefectPct = Math.round(TIMING_CONFIG.defaultDefectRate * 100);
  const [minBeltSpeed, maxBeltSpeed] = PRODUCT_CONFIG.beltSpeedRangeCmPerSec;
  const defaultBeltSpeed = LAYOUT_2A4.conveyor.speedCmPerSec;

  // 1. Sol üst sayaçlar ve hazne yuvası (H1..H4) göstergesi
  const countersBar = document.createElement('div');
  countersBar.id = 'counters-bar';
  countersBar.innerHTML = `
    <div class="counter-chip"><span>Giren</span><strong id="cnt-total">0</strong></div>
    <div class="counter-chip chip-ok"><span>OK</span><strong id="cnt-ok">0</strong></div>
    <div class="counter-chip chip-bad"><span>Hatalı</span><strong id="cnt-defect">0</strong></div>
    <div class="counter-chip chip-ok"><span>Depolanan</span><strong id="cnt-stored">0</strong></div>
    <div class="counter-chip chip-bad"><span>Bozuk Kutu</span><strong id="cnt-reject">0</strong></div>
    <div class="slot-group" id="slot-badges">
      <span class="slot-pill" data-slot="H1">H1</span>
      <span class="slot-pill" data-slot="H2">H2</span>
      <span class="slot-pill" data-slot="H3">H3</span>
      <span class="slot-pill" data-slot="H4">H4</span>
    </div>
  `;
  container.appendChild(countersBar);

  // 2. Sol alt ana kontrol kartı
  const panel = document.createElement('div');
  panel.id = 'control-panel';
  panel.innerHTML = `
    <div id="alarm-banner" class="alarm-banner hidden">
      <strong id="alarm-banner-text">ACİL ALARM AKTİF — HAT VE KOL DURDURULDU</strong>
      <button type="button" id="btn-alarm-clear-top" class="btn-clear-alarm">Alarmı Kaldır</button>
    </div>

    <div class="panel-row panel-actions">
      <button type="button" id="btn-spawn-product" class="btn-primary">+ Ürün Ekle</button>
      <button type="button" id="btn-belt-start">Başlat</button>
      <button type="button" id="btn-belt-stop">Durdur</button>
      <label class="slider-wrap" title="Konveyör bant hızı (cm/s)">
        <span class="status-label">Bant Hızı:</span>
        <input type="range" id="input-belt-speed" min="${minBeltSpeed}" max="${maxBeltSpeed}" step="1" value="${defaultBeltSpeed}" />
        <strong id="label-belt-speed">${defaultBeltSpeed} cm/s</strong>
      </label>
      <button type="button" id="btn-line-reset" class="btn-subtle">Sıfırla</button>
    </div>

    <div class="panel-row panel-scenarios">
      <span class="status-label">Senaryolar:</span>
      <button type="button" class="btn-scenario" data-scenario="ok_flow">Sağlam Akış</button>
      <button type="button" class="btn-scenario" data-scenario="defect_flow">Hatalı Akış</button>
      <button type="button" class="btn-scenario" data-scenario="batch_4">4'lü Üretim</button>
      <button type="button" class="btn-scenario" data-scenario="arm_fault">Kol Arıza</button>
      <button type="button" id="btn-fire-alarm" class="btn-danger">Yangın Alarmı</button>
      <button type="button" id="btn-quake-alarm" class="btn-warn">Deprem</button>
      <button type="button" id="btn-alarm-clear">Alarm Kaldır</button>
    </div>

    <div class="panel-row panel-yolo">
      <span class="status-label">YOLOv8:</span>
      <button type="button" class="btn-yolo active" data-yolo-mode="auto">Oto</button>
      <button type="button" class="btn-yolo" data-yolo-mode="ok">Hep OK</button>
      <button type="button" class="btn-yolo" data-yolo-mode="hatali">Hep HATALI</button>
      <button type="button" class="btn-yolo" data-yolo-mode="timeout">5sn Aşım</button>
      <label class="slider-wrap">
        <span class="status-label">Hata:</span>
        <input type="range" id="input-defect-rate" min="0" max="100" step="5" value="${initialDefectPct}" />
        <strong id="label-defect-rate">%${initialDefectPct}</strong>
      </label>
      <button type="button" id="btn-toggle-heater">Odayı Isıt</button>
      <button type="button" id="btn-toggle-door">Kapı</button>
      <button type="button" id="btn-toggle-power">12V: Açık</button>
      <button type="button" id="btn-toggle-mute" class="btn-subtle">Ses: Açık</button>
      <div class="speed-group" id="sim-speed-group">
        <span class="status-label">Sim:</span>
      </div>
    </div>

    <div class="panel-row panel-status">
      <div class="status-pill">
        <span class="status-label">Bant:</span>
        <strong id="status-belt">Durdu (${defaultBeltSpeed} cm/s)</strong>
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
      <code id="mqtt-last-payload">Hazır — "+ Ürün Ekle" veya bir senaryo seçin</code>
    </div>
  `;
  container.appendChild(panel);

  // 3. Sağ alt sekmeli Olay Günlüğü (`olay`) ve Ürün Kayıtları (`urun`) kutusu
  const logBox = document.createElement('div');
  logBox.id = 'event-log-panel';
  logBox.innerHTML = `
    <div class="log-header">
      <div class="log-tabs">
        <button type="button" class="tab-btn active" data-tab="events">Olay Günlüğü</button>
        <button type="button" class="tab-btn" data-tab="products">Ürün Kayıtları</button>
      </div>
      <span id="log-count" class="status-label">0 kayıt</span>
    </div>
    <ul id="event-log-list"></ul>
    <ul id="product-log-list" class="hidden"></ul>
  `;
  container.appendChild(logBox);

  // Üst kamera çubuğunun yanına panel gizle/göster düğmesi
  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.id = 'btn-toggle-panels';
  toggleBtn.textContent = 'Paneli Gizle';
  let panelsHidden = false;
  toggleBtn.addEventListener('click', () => {
    panelsHidden = !panelsHidden;
    panel.classList.toggle('hidden', panelsHidden);
    logBox.classList.toggle('hidden', panelsHidden);
    countersBar.classList.toggle('hidden', panelsHidden);
    toggleBtn.textContent = panelsHidden ? 'Paneli Göster' : 'Paneli Gizle';
  });
  const camBar = container.querySelector('#camera-bar');
  if (camBar) {
    camBar.appendChild(toggleBtn);
  }

  // Eleman referansları
  const cntTotalEl = countersBar.querySelector('#cnt-total');
  const cntOkEl = countersBar.querySelector('#cnt-ok');
  const cntDefectEl = countersBar.querySelector('#cnt-defect');
  const cntStoredEl = countersBar.querySelector('#cnt-stored');
  const cntRejectEl = countersBar.querySelector('#cnt-reject');
  const slotPills = countersBar.querySelectorAll('.slot-pill');

  const alarmBanner = panel.querySelector('#alarm-banner');
  const alarmBannerText = panel.querySelector('#alarm-banner-text');
  const btnSpawn = panel.querySelector('#btn-spawn-product');
  const btnStart = panel.querySelector('#btn-belt-start');
  const btnStop = panel.querySelector('#btn-belt-stop');
  const beltSpeedSlider = panel.querySelector('#input-belt-speed');
  const beltSpeedLabel = panel.querySelector('#label-belt-speed');
  const btnReset = panel.querySelector('#btn-line-reset');

  const scenarioBtns = panel.querySelectorAll('.btn-scenario');
  const btnFire = panel.querySelector('#btn-fire-alarm');
  const btnQuake = panel.querySelector('#btn-quake-alarm');
  const btnClear = panel.querySelector('#btn-alarm-clear');
  const btnClearTop = panel.querySelector('#btn-alarm-clear-top');
  const btnHeater = panel.querySelector('#btn-toggle-heater');
  const btnDoor = panel.querySelector('#btn-toggle-door');
  const btnPower = panel.querySelector('#btn-toggle-power');
  const btnMute = panel.querySelector('#btn-toggle-mute');

  const defectSlider = panel.querySelector('#input-defect-rate');
  const defectLabel = panel.querySelector('#label-defect-rate');
  const yoloButtons = panel.querySelectorAll('.btn-yolo');

  const beltEl = panel.querySelector('#status-belt');
  const pocketDotEl = panel.querySelector('#status-pocket-dot');
  const pocketTextEl = panel.querySelector('#status-pocket-text');
  const armEl = panel.querySelector('#status-arm');
  const dhtEl = panel.querySelector('#status-dht');
  const fanEl = panel.querySelector('#status-fan');
  const energyEl = panel.querySelector('#status-energy');
  const doorEl = panel.querySelector('#status-door');

  const mqttTopicEl = panel.querySelector('#mqtt-last-topic');
  const mqttPayloadEl = panel.querySelector('#mqtt-last-payload');
  const speedGroupEl = panel.querySelector('#sim-speed-group');

  const tabBtns = logBox.querySelectorAll('.tab-btn');
  const logListEl = logBox.querySelector('#event-log-list');
  const prodListEl = logBox.querySelector('#product-log-list');
  const logCountEl = logBox.querySelector('#log-count');
  let activeTab = 'events';
  let lastEventKey = '';
  let lastProductKey = '';

  // Simülasyon hız çarpanları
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

  function syncYoloModeButtons() {
    const currentMode = mockYolo.getState().mode;
    yoloButtons.forEach((b) => {
      b.classList.toggle('active', b.dataset.yoloMode === currentMode);
    });
  }

  yoloButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      mockYolo.setMode(btn.dataset.yoloMode);
      syncYoloModeButtons();
    });
  });

  defectSlider.addEventListener('input', () => {
    const pct = Number(defectSlider.value);
    defectLabel.textContent = `%${pct}`;
    mockYolo.setDefectRate(pct / 100);
  });

  beltSpeedSlider.addEventListener('input', () => {
    const spd = Number(beltSpeedSlider.value);
    beltSpeedLabel.textContent = `${spd} cm/s`;
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { hiz: spd });
  });

  scenarioBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      buzzerAudio.unlock();
      scenarioRunner.runScenario(btn.dataset.scenario);
      syncYoloModeButtons();
    });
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

  btnPower.addEventListener('click', () => {
    const nextPower = !roomLogic.getState().powerEnabled;
    eventBus.publish(MQTT_TOPICS.ENERGY_CMD, { enerjiAcik: nextPower });
    if (!nextPower) {
      eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'durdur' });
    }
  });

  btnMute.addEventListener('click', () => {
    const nextMuted = !buzzerAudio.isMuted();
    buzzerAudio.setMuted(nextMuted);
    btnMute.textContent = nextMuted ? 'Ses: Kapalı' : 'Ses: Açık';
  });

  btnReset.addEventListener('click', () => {
    btnHeater.classList.remove('active');
    btnHeater.textContent = 'Odayı Isıt';
    beltSpeedSlider.value = String(defaultBeltSpeed);
    beltSpeedLabel.textContent = `${defaultBeltSpeed} cm/s`;
    eventBus.publish(MQTT_TOPICS.CONVEYOR_CMD, { komut: 'sifirla', hiz: defaultBeltSpeed });
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
      logListEl.classList.toggle('hidden', activeTab !== 'events');
      prodListEl.classList.toggle('hidden', activeTab !== 'products');
    });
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
    MQTT_TOPICS.ENERGY_CMD,
  ]) {
    eventBus.subscribe(topic, (payload, t) => showMqtt(t, payload));
  }

  function renderLogs(eventEntries, productEntries) {
    if (activeTab === 'events') {
      logCountEl.textContent = `${eventEntries.length} olay`;
    } else {
      logCountEl.textContent = `${productEntries.length} ürün`;
    }

    const evKey = `${eventEntries[0]?.id ?? 0}:${eventEntries.length}`;
    if (evKey !== lastEventKey) {
      lastEventKey = evKey;
      logListEl.innerHTML = '';
      for (const item of eventEntries.slice(0, 14)) {
        const li = document.createElement('li');
        li.className = `log-item log-${item.seviye}`;
        const timeShort = item.zaman.slice(11, 19);
        li.innerHTML = `<span class="log-time">${timeShort}</span><span class="log-badge">${item.seviye.toUpperCase()}</span><span class="log-msg">[${item.kaynak}] ${item.mesaj}</span>`;
        logListEl.appendChild(li);
      }
    }

    const prKey = productEntries
      .slice(0, 12)
      .map((u) => `${u.id}:${u.sonuc}:${u.raf_no ?? '-'}`)
      .join('|');
    if (prKey !== lastProductKey) {
      lastProductKey = prKey;
      prodListEl.innerHTML = '';
      if (productEntries.length === 0) {
        prodListEl.innerHTML = '<li class="log-item"><span class="status-label">Henüz ürün kaydı yok</span></li>';
      } else {
        for (const u of productEntries.slice(0, 14)) {
          const li = document.createElement('li');
          const cls = u.sonuc === 'OK' ? 'log-bilgi' : u.sonuc === 'BEKLIYOR' ? '' : 'log-alarm';
          li.className = `log-item ${cls}`;
          const conf = u.guven != null ? ` (%${Math.round(u.guven * 100)})` : '';
          const loc = u.raf_no ? ` → ${u.raf_no}` : '';
          li.innerHTML = `<span class="log-time">#${u.id}</span><span class="log-badge">${u.sonuc}</span><span class="log-msg">Güven:${conf || ' —'}${loc}</span>`;
          prodListEl.appendChild(li);
        }
      }
    }
  }

  function updateIndicators(lineState, armState, roomState, storeState) {
    // Sayaçlar ve hazne yuvaları
    const c = storeState.counters;
    cntTotalEl.textContent = String(c.toplamGiren);
    cntOkEl.textContent = String(c.okSayisi);
    cntDefectEl.textContent = String(c.hataliSayisi);
    cntStoredEl.textContent = String(c.depolananSayisi);
    cntRejectEl.textContent = String(c.bozukKutusuSayisi);

    slotPills.forEach((pill, idx) => {
      const slotInfo = storeState.raflar[idx];
      const count = slotInfo ? slotInfo.dolu : 0;
      pill.classList.toggle('filled', count > 0);
      pill.textContent = count > 1 ? `H${idx + 1}(${count})` : `H${idx + 1}`;
    });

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

    dhtEl.textContent = `${roomState.measuredTempC.toFixed(1)}°C · %${Math.round(roomState.measuredHumidity)}`;
    fanEl.textContent = roomState.fanActive ? 'Dönüyor' : 'Kapalı';
    fanEl.className = roomState.fanActive ? 'text-active' : '';

    energyEl.textContent = `${roomState.voltageV.toFixed(1)}V · ${roomState.currentA.toFixed(2)}A · ${roomState.powerW.toFixed(1)}W`;
    btnPower.textContent = roomState.powerEnabled ? '12V: Açık' : '12V: Kesik';
    btnPower.classList.toggle('btn-danger', !roomState.powerEnabled);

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

    renderLogs(roomState.eventLog, storeState.urunler);
  }

  return {
    element: panel,
    countersElement: countersBar,
    logElement: logBox,
    updateIndicators,
  };
}
