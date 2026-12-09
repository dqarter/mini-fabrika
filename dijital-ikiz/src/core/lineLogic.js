import {
  LAYOUT_2A4,
  MAKET_STYLE,
  MQTT_TOPICS,
  PRODUCT_CONFIG,
  TIMING_CONFIG,
} from '../config.js';

/**
 * ESP32 #1 Üretim Hattı Akış Mantığı (Aşama 2: Bant, Ürün ve IR20 Algılama).
 *
 * Kurallar (fabrika_maketi_proje.md 2A.4):
 * - Ürün banda elle (butonla / besleme komutuyla) konur, z = -14 çizgisinde +x yönünde ilerler.
 * - Ürünün ön yüzü istasyon IR20 ışınına (x = -5) girdiğinde (küp merkezi x = -6.5) IR algılar,
 *   bant küp tam ortalanacak kadar (1.5 cm) ilerleyip x = -5.0 noktasında durur.
 * - Durum değişimleri MQTT konusu `fabrika/konveyor/durum` üzerinden yayınlanır.
 * - Bu modül kesinlikle `three` veya DOM import etmez.
 */
export function createLineLogic({ eventBus }) {
  const conv = LAYOUT_2A4.conveyor;
  const stationX = LAYOUT_2A4.station.x;
  const halfCube = PRODUCT_CONFIG.sizeCm * 0.5;
  const beltCubeY = conv.beltTopY + halfCube;
  const rejectRestY = MAKET_STYLE.dims.floorThickness + halfCube;
  const irTriggerCenterX = stationX - TIMING_CONFIG.irCenteringDistanceCm;
  const beltExitCenterX = conv.x[1] + halfCube;

  let beltRunning = false;
  let beltSpeedCmPerSec = conv.speedCmPerSec;
  let beltDistanceCm = 0;
  let nextProductId = 1;
  let rejectSlotIndex = 0;
  let stationIrActive = false;

  const products = [];

  function computeStationIr() {
    return products.some(
      (p) =>
        p.state !== 'IN_REJECT_BOX' &&
        Math.abs(p.x - stationX) <= halfCube + 1e-6,
    );
  }

  function publishStatus(durum, extra = {}) {
    stationIrActive = computeStationIr();
    eventBus.publish(MQTT_TOPICS.CONVEYOR_STATUS, {
      durum,
      bant: beltRunning ? 'calisiyor' : 'durdu',
      hiz: beltSpeedCmPerSec,
      ir: stationIrActive,
      ...extra,
    });
  }

  function hasProductWaitingAtStation() {
    return products.some((p) => p.state === 'AT_STATION');
  }

  function isSpawnAreaBlocked() {
    return products.some(
      (p) =>
        p.state !== 'IN_REJECT_BOX' &&
        Math.abs(p.x - PRODUCT_CONFIG.spawnX) < PRODUCT_CONFIG.minSpawnGapCm,
    );
  }

  function spawnProduct(options = {}) {
    if (isSpawnAreaBlocked()) {
      publishStatus('giris_dolu');
      return null;
    }

    const product = {
      id: nextProductId++,
      x: PRODUCT_CONFIG.spawnX,
      y: beltCubeY,
      z: conv.productLineZ,
      kind: options.kind || 'woodDefault',
      state: 'MOVING_TO_STATION',
    };
    products.push(product);

    // İstasyonda bekleyen başka bir ürün yoksa ürün konunca bant çalışmaya başlar
    if (!beltRunning && !hasProductWaitingAtStation()) {
      beltRunning = true;
    }

    publishStatus('urun_kondu', {
      urunId: product.id,
      x: product.x,
    });

    return product;
  }

  function startBelt() {
    // İstasyonda durmuş ürün varsa devam komutuyla istasyondan ayrılmasına izin verilir
    for (const p of products) {
      if (p.state === 'AT_STATION') {
        p.state = 'PAST_STATION';
      }
    }
    beltRunning = true;
    publishStatus('calisiyor');
  }

  function stopBelt() {
    beltRunning = false;
    publishStatus('durdu');
  }

  function setBeltSpeed(newSpeed) {
    const [minS, maxS] = PRODUCT_CONFIG.beltSpeedRangeCmPerSec;
    beltSpeedCmPerSec = Math.max(minS, Math.min(maxS, Number(newSpeed)));
    publishStatus('hiz_degisti');
  }

  function update(dtSec) {
    if (!beltRunning || dtSec <= 0) {
      stationIrActive = computeStationIr();
      return;
    }

    let remainingStepCm = beltSpeedCmPerSec * dtSec;

    // İstasyona yaklaşan bir ürün bu adımda x = -5 merkezine ulaşacaksa adımı tam merkeze kısalt
    let stoppingProduct = null;
    for (const p of products) {
      if (p.state === 'MOVING_TO_STATION' || p.state === 'CENTERING') {
        const distToCenter = stationX - p.x;
        if (distToCenter >= 0 && distToCenter <= remainingStepCm) {
          remainingStepCm = distToCenter;
          stoppingProduct = p;
        }
      }
    }

    beltDistanceCm += remainingStepCm;

    for (const p of products) {
      if (p.state === 'IN_REJECT_BOX') continue;

      const prevX = p.x;
      p.x += remainingStepCm;

      // Ön kenar IR20 ışınına (x = -5) ilk kez değdiğinde (küp merkezi x = -6.5)
      if (
        p.state === 'MOVING_TO_STATION' &&
        prevX < irTriggerCenterX &&
        p.x >= irTriggerCenterX
      ) {
        p.state = 'CENTERING';
        publishStatus('ir_algiladi', {
          urunId: p.id,
          x: Number(p.x.toFixed(2)),
        });
      }

      // Bant sonuna ulaşan ürün bozuk kutusuna düşer
      if (p.state === 'PAST_STATION' && p.x >= beltExitCenterX) {
        const slots = PRODUCT_CONFIG.rejectBoxRestSlots;
        const slot = slots[rejectSlotIndex % slots.length];
        const stackLayer = Math.floor(rejectSlotIndex / slots.length);
        rejectSlotIndex += 1;

        p.state = 'IN_REJECT_BOX';
        p.x = slot.x;
        p.z = slot.z;
        p.y = rejectRestY + stackLayer * PRODUCT_CONFIG.sizeCm;

        publishStatus('kutuya_dustu', {
          urunId: p.id,
          x: p.x,
        });
      }
    }

    if (stoppingProduct) {
      stoppingProduct.x = stationX;
      stoppingProduct.state = 'AT_STATION';
      beltRunning = false;
      publishStatus('istasyonda_durdu', {
        urunId: stoppingProduct.id,
        x: stationX,
      });
    } else {
      stationIrActive = computeStationIr();
    }
  }

  function reset() {
    products.length = 0;
    beltRunning = false;
    beltDistanceCm = 0;
    rejectSlotIndex = 0;
    stationIrActive = false;
    publishStatus('sifirlandi');
  }

  const unsubFeed = eventBus.subscribe(MQTT_TOPICS.FEED_CMD, (payload) => {
    spawnProduct(payload);
  });

  const unsubCmd = eventBus.subscribe(MQTT_TOPICS.CONVEYOR_CMD, (payload = {}) => {
    if (typeof payload.hiz === 'number') {
      setBeltSpeed(payload.hiz);
    }
    if (payload.komut === 'baslat') {
      startBelt();
    } else if (payload.komut === 'durdur') {
      stopBelt();
    } else if (payload.komut === 'sifirla') {
      reset();
    }
  });

  function dispose() {
    unsubFeed();
    unsubCmd();
  }

  function getState() {
    return {
      beltRunning,
      beltSpeedCmPerSec,
      beltDistanceCm,
      stationIrActive,
      products: products.map((p) => ({ ...p })),
    };
  }

  return {
    spawnProduct,
    startBelt,
    stopBelt,
    setBeltSpeed,
    update,
    reset,
    dispose,
    getState,
  };
}
