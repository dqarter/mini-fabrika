import { LAYOUT_2A4, MQTT_TOPICS, TIMING_CONFIG } from '../config.js';

/**
 * Spesifikasyon Bölüm 11 Veri Tabanı Şemasına Uygun Bellek İçi Kayıt ve Sayaç Modülü (Aşama 6).
 *
 * Tablolar:
 * - `urun`: { id, giris_zamani, sonuc, guven, raf_no, depolama_zamani }
 * - `sensor_olcum`: { id, zaman, kaynak, tip, deger }
 * - `raf`: { raf_no, dolu, urun_id } (H1..H4 sağlam haznesi yuvaları)
 *
 * Bu modül kesinlikle `three` veya DOM import etmez.
 */
export function createDataStore({
  eventBus,
  nowIsoFn = () => new Date().toISOString(),
}) {
  const slotCount = LAYOUT_2A4.goodBin.dropPoints.length;

  const urunMap = new Map();
  const sensorOlcum = [];
  let nextSensorId = 1;

  const rafList = Array.from({ length: slotCount }, (_, idx) => ({
    raf_no: `H${idx + 1}`,
    dolu: 0,
    urun_id: null,
  }));

  const counters = {
    toplamGiren: 0,
    okSayisi: 0,
    hataliSayisi: 0,
    depolananSayisi: 0,
    bozukKutusuSayisi: 0,
  };

  function addSensorRecord(kaynak, tip, deger) {
    sensorOlcum.unshift({
      id: nextSensorId++,
      zaman: nowIsoFn(),
      kaynak,
      tip,
      deger,
    });
    if (sensorOlcum.length > TIMING_CONFIG.maxSensorRecords) {
      sensorOlcum.length = TIMING_CONFIG.maxSensorRecords;
    }
  }

  function resetData() {
    urunMap.clear();
    sensorOlcum.length = 0;
    nextSensorId = 1;
    for (const r of rafList) {
      r.dolu = 0;
      r.urun_id = null;
    }
    counters.toplamGiren = 0;
    counters.okSayisi = 0;
    counters.hataliSayisi = 0;
    counters.depolananSayisi = 0;
    counters.bozukKutusuSayisi = 0;
  }

  const unsubConvStatus = eventBus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (payload = {}) => {
    if (payload.durum === 'sifirlandi') {
      resetData();
      return;
    }

    if (payload.durum === 'urun_kondu' && payload.urunId != null) {
      counters.toplamGiren += 1;
      urunMap.set(payload.urunId, {
        id: payload.urunId,
        giris_zamani: nowIsoFn(),
        sonuc: 'BEKLIYOR',
        guven: null,
        raf_no: null,
        depolama_zamani: null,
      });
    } else if (payload.durum === 'karar_zaman_asimi' && payload.urunId != null) {
      counters.hataliSayisi += 1;
      const rec = urunMap.get(payload.urunId);
      if (rec) {
        rec.sonuc = 'ZAMAN_ASIMI';
      }
    } else if (payload.durum === 'kutuya_dustu') {
      counters.bozukKutusuSayisi += 1;
      if (payload.urunId != null) {
        const rec = urunMap.get(payload.urunId);
        if (rec && !rec.raf_no) {
          rec.raf_no = 'BOZUK';
        }
      }
    }
  });

  const unsubDecision = eventBus.subscribe(MQTT_TOPICS.CONVEYOR_DECISION, (payload = {}) => {
    if (payload.sonuc === 'OK') {
      counters.okSayisi += 1;
    } else {
      counters.hataliSayisi += 1;
    }

    const rec = urunMap.get(payload.urunId);
    if (rec) {
      rec.sonuc = payload.sonuc;
      rec.guven = payload.guven ?? null;
    }
  });

  const unsubStorageStatus = eventBus.subscribe(MQTT_TOPICS.STORAGE_STATUS, (payload = {}) => {
    if (payload.durum === 'tamam' && payload.slot != null) {
      counters.depolananSayisi += 1;
      const rafNo = `H${payload.slot}`;
      const slotEntry = rafList[payload.slot - 1];
      if (slotEntry) {
        slotEntry.dolu += 1;
        slotEntry.urun_id = payload.urunId ?? null;
      }

      if (payload.urunId != null) {
        const rec = urunMap.get(payload.urunId);
        if (rec) {
          rec.raf_no = rafNo;
          rec.depolama_zamani = nowIsoFn();
        }
      }
    }
  });

  const unsubServer = eventBus.subscribe(MQTT_TOPICS.SERVER_SENSOR, (payload = {}) => {
    if (typeof payload.sicaklik === 'number') {
      addSensorRecord('server', 'sicaklik', payload.sicaklik);
    }
    if (typeof payload.nem === 'number') {
      addSensorRecord('server', 'nem', payload.nem);
    }
  });

  const unsubEnergy = eventBus.subscribe(MQTT_TOPICS.ENERGY_MEASUREMENT, (payload = {}) => {
    if (typeof payload.akim === 'number') {
      addSensorRecord('enerji', 'akim', payload.akim);
    }
    if (typeof payload.guc === 'number') {
      addSensorRecord('enerji', 'guc', payload.guc);
    }
  });

  function dispose() {
    unsubConvStatus();
    unsubDecision();
    unsubStorageStatus();
    unsubServer();
    unsubEnergy();
  }

  function getState() {
    return {
      counters: { ...counters },
      urunler: Array.from(urunMap.values())
        .sort((a, b) => b.id - a.id)
        .map((u) => ({ ...u })),
      raflar: rafList.map((r) => ({ ...r })),
      sensorOlcum: sensorOlcum.map((s) => ({ ...s })),
    };
  }

  return {
    getState,
    resetData,
    dispose,
  };
}
