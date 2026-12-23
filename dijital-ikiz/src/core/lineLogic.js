import {
  LAYOUT_2A4,
  MQTT_TOPICS,
  PRODUCT_CONFIG,
  TIMING_CONFIG,
} from '../config.js';

/**
 * ESP32 #1 Üretim Hattı ve İtici Akış Mantığı (Aşama 2 + Aşama 3).
 *
 * Kurallar (fabrika_maketi_proje.md 2A.4):
 * - Ürün IR20 ışınına (x = -7.5) girince bant, ürün ortalanana (x = -5) kadar ilerleyip durur; karar beklenir.
 *   Duran küp ışının dışında kaldığı için istasyonda IR'ın kendisi boş okur.
 * - OK kararı: alma cebi boşsa itici servo küpü V ağızlı cebe (-5, -8.8) iter ve geri çekilir;
 *   cep IR20 `fabrika/tampon/durum` { durum: 'dolu' } yayınlar. Cep doluysa ürün istasyonda bekler,
 *   cep boşalınca otomatik itilir.
 * - HATALI kararı veya 5 sn karar zaman aşımı: bant devam eder, ürün bant sonundan bozuk kutusuna düşer.
 * - Bu modül kesinlikle `three` veya DOM import etmez.
 */
export function createLineLogic({ eventBus }) {
  const conv = LAYOUT_2A4.conveyor;
  const stationX = LAYOUT_2A4.station.x;
  const pusherCfg = LAYOUT_2A4.pusher;
  const pocketCfg = LAYOUT_2A4.pickupPocket;

  const halfCube = PRODUCT_CONFIG.sizeCm * 0.5;
  const beltCubeY = conv.beltTopY + halfCube;
  const pocketCubeY = pocketCfg.platformTopY + halfCube;
  const rejectRestY = LAYOUT_2A4.rejectBox.floorTopY + halfCube;
  // Işın istasyondan önce: küpün ön yüzü ışına girince bant, küp ortalanana kadar ilerler
  const irX = LAYOUT_2A4.stationIr.x;
  const irTriggerCenterX = irX - halfCube;
  const beltExitCenterX = conv.x[1] + halfCube;

  let beltRunning = false;
  let beltSpeedCmPerSec = conv.speedCmPerSec;
  let beltDistanceCm = 0;
  let nextProductId = 1;
  let rejectSlotIndex = 0;
  let stationIrActive = false;
  let pocketIrActive = false;
  let alarmHalted = false;

  // İtici durumu: 'IDLE' | 'PUSHING' | 'RETRACTING'
  let pusherPhase = 'IDLE';
  let pusherProgress = 0; // 0..1
  let pushingProduct = null;

  const products = [];

  function computeStationIr() {
    return products.some(
      (p) =>
        p.state !== 'IN_REJECT_BOX' &&
        p.state !== 'IN_POCKET' &&
        Math.abs(p.x - irX) <= halfCube + 1e-6 &&
        Math.abs(p.z - conv.productLineZ) <= halfCube + 1e-6,
    );
  }

  function getPocketProduct() {
    return products.find((p) => p.state === 'IN_POCKET') || null;
  }

  function computePocketIr() {
    return getPocketProduct() !== null;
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

  function publishPocketStatus(durum, urunId = null) {
    pocketIrActive = computePocketIr();
    eventBus.publish(MQTT_TOPICS.BUFFER_STATUS, {
      durum,
      cepIr: pocketIrActive,
      urunId,
    });
  }

  function hasStationBlocker() {
    return (
      pusherPhase !== 'IDLE' ||
      products.some(
        (p) =>
          p.state === 'AT_STATION' ||
          p.state === 'WAITING_FOR_POCKET' ||
          p.state === 'BEING_PUSHED',
      )
    );
  }

  function hasBeltCandidates() {
    return products.some(
      (p) =>
        p.state === 'MOVING_TO_STATION' ||
        p.state === 'CENTERING' ||
        p.state === 'PAST_STATION',
    );
  }

  function maybeResumeBelt() {
    if (alarmHalted) return;
    if (!beltRunning && !hasStationBlocker() && hasBeltCandidates()) {
      beltRunning = true;
      publishStatus('calisiyor');
    }
  }

  function isSpawnAreaBlocked() {
    return products.some(
      (p) =>
        p.state !== 'IN_REJECT_BOX' &&
        p.state !== 'IN_POCKET' &&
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
      stationWaitSec: 0,
      decision: null,
    };
    products.push(product);

    if (!beltRunning && !hasStationBlocker() && !alarmHalted) {
      beltRunning = true;
    }

    publishStatus('urun_kondu', {
      urunId: product.id,
      x: product.x,
    });

    return product;
  }

  function beginPush(product) {
    beltRunning = false;
    product.state = 'BEING_PUSHED';
    pushingProduct = product;
    pusherPhase = 'PUSHING';
    pusherProgress = 0;
    publishStatus('itici_ileri', { urunId: product.id });
  }

  function releaseAsRejected(product, reason) {
    product.state = 'PAST_STATION';
    beltRunning = true;
    publishStatus(reason, { urunId: product.id });
  }

  function handleDecision(payload = {}) {
    if (alarmHalted) return;
    const stationProduct = products.find(
      (p) =>
        p.state === 'AT_STATION' &&
        (payload.urunId === undefined || p.id === payload.urunId),
    );
    if (!stationProduct) return;

    const sonuc = String(payload.sonuc || '').toUpperCase();
    stationProduct.decision = sonuc;

    if (sonuc === 'OK') {
      stationProduct.kind = 'ok';
      if (!getPocketProduct() && pusherPhase === 'IDLE') {
        beginPush(stationProduct);
      } else {
        // Cep doluysa bant istasyonda bekler, cep boşalınca itilir (2A.4 kuralı)
        stationProduct.state = 'WAITING_FOR_POCKET';
        beltRunning = false;
        publishStatus('cep_dolu_bekliyor', { urunId: stationProduct.id });
      }
    } else {
      stationProduct.kind = 'defective';
      releaseAsRejected(stationProduct, 'hatali_devam');
    }
  }

  /**
   * Alma cebindeki ürünü alır/boşaltır (Aşama 4'te robot kol çağırır, Aşama 3'te test/panel butonu da kullanabilir).
   */
  function takePocketProduct() {
    const idx = products.findIndex((p) => p.state === 'IN_POCKET');
    if (idx === -1) return null;

    const [removed] = products.splice(idx, 1);
    publishPocketStatus('bos', removed.id);

    // İstasyonda cep boşalmasını bekleyen OK ürün varsa hemen it
    const waitingProduct = products.find((p) => p.state === 'WAITING_FOR_POCKET');
    if (waitingProduct && pusherPhase === 'IDLE') {
      beginPush(waitingProduct);
    } else {
      maybeResumeBelt();
    }

    return removed;
  }

  function startBelt() {
    if (alarmHalted || pusherPhase !== 'IDLE') return;
    for (const p of products) {
      if (p.state === 'AT_STATION') {
        p.state = 'PAST_STATION';
      }
    }
    if (!hasStationBlocker()) {
      beltRunning = true;
      publishStatus('calisiyor');
    }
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

  function updatePusher(dtSec) {
    if (pusherPhase === 'IDLE') return;

    if (pusherPhase === 'PUSHING') {
      pusherProgress = Math.min(1, pusherProgress + dtSec / TIMING_CONFIG.pusherForwardSec);
      const paddleFrontZ =
        pusherCfg.frontFaceZ[0] +
        (pusherCfg.frontFaceZ[1] - pusherCfg.frontFaceZ[0]) * pusherProgress;

      if (pushingProduct) {
        const pushedCenterZ = Math.max(conv.productLineZ, paddleFrontZ + halfCube);
        pushingProduct.z = Math.min(pocketCfg.productCenter.z, pushedCenterZ);
        pushingProduct.y = pocketCubeY;
      }

      if (pusherProgress >= 1) {
        if (pushingProduct) {
          pushingProduct.x = pocketCfg.productCenter.x;
          pushingProduct.z = pocketCfg.productCenter.z;
          pushingProduct.y = pocketCubeY;
          pushingProduct.state = 'IN_POCKET';
          publishPocketStatus('dolu', pushingProduct.id);
        }
        pushingProduct = null;
        pusherPhase = 'RETRACTING';
      }
      return;
    }

    if (pusherPhase === 'RETRACTING') {
      pusherProgress = Math.max(0, pusherProgress - dtSec / TIMING_CONFIG.pusherReturnSec);
      if (pusherProgress <= 0) {
        pusherProgress = 0;
        pusherPhase = 'IDLE';
        publishStatus('itici_hazir');
        maybeResumeBelt();
      }
    }
  }

  function updateDecisionTimeouts(dtSec) {
    for (const p of products) {
      if (p.state === 'AT_STATION') {
        p.stationWaitSec += dtSec;
        if (p.stationWaitSec >= TIMING_CONFIG.decisionTimeoutSec) {
          p.kind = 'defective';
          p.decision = 'TIMEOUT';
          releaseAsRejected(p, 'karar_zaman_asimi');
        }
      }
    }
  }

  function updateBelt(dtSec) {
    if (!beltRunning || dtSec <= 0) return;

    let remainingStepCm = beltSpeedCmPerSec * dtSec;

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
      if (
        p.state === 'IN_REJECT_BOX' ||
        p.state === 'IN_POCKET' ||
        p.state === 'BEING_PUSHED' ||
        p.state === 'WAITING_FOR_POCKET'
      ) {
        continue;
      }

      const prevX = p.x;
      p.x += remainingStepCm;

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
      stoppingProduct.stationWaitSec = 0;
      beltRunning = false;
      publishStatus('istasyonda_durdu', {
        urunId: stoppingProduct.id,
        x: stationX,
      });
    }
  }

  function update(dtSec) {
    if (dtSec <= 0 || alarmHalted) {
      stationIrActive = computeStationIr();
      pocketIrActive = computePocketIr();
      return;
    }

    updatePusher(dtSec);
    updateDecisionTimeouts(dtSec);
    updateBelt(dtSec);

    stationIrActive = computeStationIr();
    pocketIrActive = computePocketIr();
  }

  function reset() {
    products.length = 0;
    beltRunning = false;
    beltDistanceCm = 0;
    rejectSlotIndex = 0;
    stationIrActive = false;
    pocketIrActive = false;
    alarmHalted = false;
    pusherPhase = 'IDLE';
    pusherProgress = 0;
    pushingProduct = null;
    publishPocketStatus('bos', null);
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

  const unsubDecision = eventBus.subscribe(MQTT_TOPICS.CONVEYOR_DECISION, (payload) => {
    handleDecision(payload);
  });

  const unsubAlarm = eventBus.subscribe(MQTT_TOPICS.FIRE_ALARM, (payload = {}) => {
    if (payload.durum === 'aktif') {
      alarmHalted = true;
      beltRunning = false;
      publishStatus('alarm_durdu');
    } else if (payload.durum === 'normal') {
      alarmHalted = false;
      maybeResumeBelt();
    }
  });

  function dispose() {
    unsubFeed();
    unsubCmd();
    unsubDecision();
    unsubAlarm();
  }

  function getState() {
    return {
      beltRunning,
      beltSpeedCmPerSec,
      beltDistanceCm,
      stationIrActive,
      pocketIrActive,
      alarmHalted,
      pusherPhase,
      pusherProgress,
      products: products.map((p) => ({ ...p })),
    };
  }

  return {
    spawnProduct,
    takePocketProduct,
    startBelt,
    stopBelt,
    setBeltSpeed,
    update,
    reset,
    dispose,
    getState,
  };
}
