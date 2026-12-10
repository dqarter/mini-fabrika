import {
  ARM_CONFIG,
  LAYOUT_2A4,
  MAKET_STYLE,
  MQTT_TOPICS,
  PRODUCT_CONFIG,
} from '../config.js';
import { forwardArmKinematics, solveArmIK, stepArmAngles } from './armIK.js';

/**
 * ESP32 #1 Robot Kol Durum Makinesi (Aşama 4).
 *
 * Akış:
 * - `fabrika/depo/komut` (`{ kol: 'A', hedef: 'hazne' }` veya özel `hedefKoordinat`) alır.
 * - Hedeflerin tümü `solveArmIK` ile doğrulanır; menzil veya servo açı limiti dışındaysa
 *   kol `FAULT` durumuna geçer ve `fabrika/depo/durum` `{ durum: 'ariza' }` yayınlar.
 * - Alma cebinden (`-5, 4.6, -8.8`) ürünü alır; tutulamazsa 2 kez yeniden dener
 *   (`maxPickRetries = 2`), yine tutulamazsa `ariza` bildirir.
 * - Sağlam haznesindeki 4 noktaya sırayla bırakır ve `fabrika/depo/durum` `{ durum: 'tamam' }` yayınlar.
 * - Bu modül kesinlikle `three` veya DOM import etmez.
 */
export function createArmLogic({ eventBus, takePocketProduct }) {
  const pocketCenter = LAYOUT_2A4.pickupPocket.productCenter;
  const dropPoints = LAYOUT_2A4.goodBin.dropPoints;
  const halfCube = PRODUCT_CONFIG.sizeCm * 0.5;
  const binFloorRestY = MAKET_STYLE.dims.floorThickness + halfCube;

  let currentAngles = { ...ARM_CONFIG.homeAnglesDeg };
  let state = 'IDLE'; // 'IDLE' | 'BUSY' | 'FAULT'
  let alarmHalted = false;
  let faultReason = null;
  let nextSlotIndex = 0;
  let activeSlotIndex = 0;
  let retriesUsed = 0;
  let forceGripFailCount = 0; // Test veya arıza senaryosu için zorlanmış kaçırma sayacı

  let stepsQueue = [];
  let currentStep = null;
  let stepTimerSec = 0;
  let heldProduct = null;
  const storedProducts = [];
  const slotCounts = [0, 0, 0, 0];

  function publishArmStatus(durum, extra = {}) {
    eventBus.publish(MQTT_TOPICS.STORAGE_STATUS, {
      kol: 'A',
      durum,
      ...extra,
    });
  }

  function triggerFault(neden) {
    state = 'FAULT';
    faultReason = neden;
    stepsQueue = [];
    currentStep = null;
    publishArmStatus('ariza', { neden });
  }

  function buildJointStep(targetPos, gripperDeg, action = null) {
    const ik = solveArmIK(targetPos);
    if (!ik.ok) {
      return { error: ik.reason };
    }
    return {
      targetAngles: {
        ...ik.angles,
        gripperDeg,
      },
      action,
    };
  }

  function enqueuePickRetry() {
    const liftStep = buildJointStep(
      { x: pocketCenter.x, y: ARM_CONFIG.gripRetryLiftTcpY, z: pocketCenter.z },
      ARM_CONFIG.gripperOpenDeg,
    );
    const descendStep = buildJointStep(
      { x: pocketCenter.x, y: ARM_CONFIG.pocketTcpY, z: pocketCenter.z },
      ARM_CONFIG.gripperOpenDeg,
    );
    const gripStep = {
      targetAngles: {
        ...descendStep.targetAngles,
        gripperDeg: ARM_CONFIG.gripperClosedDeg,
      },
      waitSec: ARM_CONFIG.gripActionDurationSec,
      action: 'TRY_GRIP',
    };

    stepsQueue.unshift(liftStep, descendStep, gripStep);
  }

  function buildPlaceSequence(dropTarget) {
    const pocketLift = buildJointStep(
      { x: pocketCenter.x, y: ARM_CONFIG.carryHoverTcpY, z: pocketCenter.z },
      ARM_CONFIG.gripperClosedDeg,
    );
    const binHover = buildJointStep(
      { x: dropTarget.x, y: ARM_CONFIG.carryHoverTcpY, z: dropTarget.z },
      ARM_CONFIG.gripperClosedDeg,
    );
    const binReleasePose = buildJointStep(
      { x: dropTarget.x, y: ARM_CONFIG.binReleaseTcpY, z: dropTarget.z },
      ARM_CONFIG.gripperClosedDeg,
    );
    if (pocketLift.error || binHover.error || binReleasePose.error) {
      return {
        error: pocketLift.error || binHover.error || binReleasePose.error,
      };
    }

    const releaseOpen = {
      targetAngles: {
        ...binReleasePose.targetAngles,
        gripperDeg: ARM_CONFIG.gripperOpenDeg,
      },
      waitSec: ARM_CONFIG.gripActionDurationSec,
      action: 'RELEASE_PRODUCT',
      dropTarget,
    };

    const binLift = buildJointStep(
      { x: dropTarget.x, y: ARM_CONFIG.carryHoverTcpY, z: dropTarget.z },
      ARM_CONFIG.gripperOpenDeg,
    );

    const goHome = {
      targetAngles: { ...ARM_CONFIG.homeAnglesDeg },
      action: 'FINISH_CYCLE',
    };

    return {
      steps: [pocketLift, binHover, binReleasePose, releaseOpen, binLift, goHome],
    };
  }

  function startPickAndPlace(payload = {}) {
    if (alarmHalted || state === 'BUSY' || state === 'FAULT') return false;

    // Özel koordinat verilmişse önce erişilebilirliğini kontrol et
    let dropTarget = null;
    if (payload.hedefKoordinat) {
      const checkCustom = solveArmIK(payload.hedefKoordinat);
      if (!checkCustom.ok) {
        triggerFault(checkCustom.reason);
        return false;
      }
      dropTarget = payload.hedefKoordinat;
      activeSlotIndex = nextSlotIndex;
    } else {
      activeSlotIndex = nextSlotIndex;
      dropTarget = dropPoints[activeSlotIndex];
    }

    const hoverPocket = buildJointStep(
      { x: pocketCenter.x, y: ARM_CONFIG.carryHoverTcpY, z: pocketCenter.z },
      ARM_CONFIG.gripperOpenDeg,
    );
    const descendPocket = buildJointStep(
      { x: pocketCenter.x, y: ARM_CONFIG.pocketTcpY, z: pocketCenter.z },
      ARM_CONFIG.gripperOpenDeg,
    );
    if (hoverPocket.error || descendPocket.error) {
      triggerFault(hoverPocket.error || descendPocket.error);
      return false;
    }

    const placeSeq = buildPlaceSequence(dropTarget);
    if (placeSeq.error) {
      triggerFault(placeSeq.error);
      return false;
    }

    const closeGrip = {
      targetAngles: {
        ...descendPocket.targetAngles,
        gripperDeg: ARM_CONFIG.gripperClosedDeg,
      },
      waitSec: ARM_CONFIG.gripActionDurationSec,
      action: 'TRY_GRIP',
    };

    state = 'BUSY';
    retriesUsed = 0;
    stepsQueue = [hoverPocket, descendPocket, closeGrip, ...placeSeq.steps];
    currentStep = stepsQueue.shift();
    stepTimerSec = currentStep.waitSec || 0;

    publishArmStatus('mesgul', { hedefSlot: activeSlotIndex + 1 });
    return true;
  }

  function executeStepAction(step) {
    if (!step.action) return true;

    if (step.action === 'TRY_GRIP') {
      let gripped = null;
      if (forceGripFailCount > 0) {
        forceGripFailCount -= 1;
      } else {
        gripped = takePocketProduct();
      }

      if (gripped) {
        heldProduct = {
          ...gripped,
          state: 'HELD_BY_ARM',
        };
        publishArmStatus('urun_tutuldu', {
          urunId: gripped.id,
          deneme: retriesUsed + 1,
        });
        return true;
      }

      // Tutulamadı: en fazla 2 kez yeniden dene, sonra arıza bildir
      if (retriesUsed < ARM_CONFIG.maxPickRetries) {
        retriesUsed += 1;
        publishArmStatus('tekrar_deniyor', { deneme: retriesUsed });
        enqueuePickRetry();
        return true;
      }

      triggerFault('tutma_basarisiz');
      return false;
    }

    if (step.action === 'RELEASE_PRODUCT') {
      if (heldProduct) {
        const layer = slotCounts[activeSlotIndex];
        slotCounts[activeSlotIndex] += 1;
        const placed = {
          ...heldProduct,
          x: step.dropTarget.x,
          z: step.dropTarget.z,
          y: binFloorRestY + layer * PRODUCT_CONFIG.sizeCm,
          state: 'IN_GOOD_BIN',
          slot: activeSlotIndex + 1,
        };
        storedProducts.push(placed);
        nextSlotIndex = (activeSlotIndex + 1) % dropPoints.length;
        heldProduct = null;
      }
      return true;
    }

    if (step.action === 'FINISH_CYCLE') {
      state = 'IDLE';
      const lastPlaced = storedProducts.at(-1);
      publishArmStatus('tamam', {
        slot: lastPlaced ? lastPlaced.slot : activeSlotIndex + 1,
        urunId: lastPlaced ? lastPlaced.id : null,
        depolananToplam: storedProducts.length,
      });
      return true;
    }

    return true;
  }

  function update(dtSec) {
    if (dtSec <= 0 || alarmHalted || state !== 'BUSY' || !currentStep) return;

    const { angles, reached } = stepArmAngles(currentAngles, currentStep.targetAngles, dtSec);
    currentAngles = angles;

    if (heldProduct) {
      const fk = forwardArmKinematics(currentAngles);
      heldProduct.x = fk.tcp.x;
      heldProduct.y = fk.tcp.y;
      heldProduct.z = fk.tcp.z;
    }

    if (!reached) return;

    if (stepTimerSec > 0) {
      stepTimerSec = Math.max(0, stepTimerSec - dtSec);
      if (stepTimerSec > 0) return;
    }

    const finishedStep = currentStep;
    currentStep = null;

    const ok = executeStepAction(finishedStep);
    if (!ok) return;

    if (stepsQueue.length > 0 && state === 'BUSY') {
      currentStep = stepsQueue.shift();
      stepTimerSec = currentStep.waitSec || 0;
    }
  }

  function injectGripFailures(count) {
    forceGripFailCount = Math.max(0, Number(count));
  }

  function reset() {
    currentAngles = { ...ARM_CONFIG.homeAnglesDeg };
    state = 'IDLE';
    alarmHalted = false;
    faultReason = null;
    nextSlotIndex = 0;
    activeSlotIndex = 0;
    retriesUsed = 0;
    forceGripFailCount = 0;
    stepsQueue = [];
    currentStep = null;
    stepTimerSec = 0;
    heldProduct = null;
    storedProducts.length = 0;
    for (let i = 0; i < slotCounts.length; i += 1) slotCounts[i] = 0;
    publishArmStatus('hazir');
  }

  const unsubStorageCmd = eventBus.subscribe(MQTT_TOPICS.STORAGE_CMD, (payload = {}) => {
    if (payload.komut === 'sifirla') {
      reset();
      return;
    }
    startPickAndPlace(payload);
  });

  const unsubConveyorCmd = eventBus.subscribe(MQTT_TOPICS.CONVEYOR_CMD, (payload = {}) => {
    if (payload.komut === 'sifirla') {
      reset();
    }
  });

  const unsubAlarm = eventBus.subscribe(MQTT_TOPICS.FIRE_ALARM, (payload = {}) => {
    if (payload.durum === 'aktif') {
      alarmHalted = true;
      publishArmStatus('alarm_durdu');
    } else if (payload.durum === 'normal') {
      alarmHalted = false;
      if (state === 'BUSY') {
        publishArmStatus('mesgul', { hedefSlot: activeSlotIndex + 1 });
      } else if (state === 'IDLE') {
        publishArmStatus('hazir');
      }
    }
  });

  function dispose() {
    unsubStorageCmd();
    unsubConveyorCmd();
    unsubAlarm();
  }

  function getState() {
    const fk = forwardArmKinematics(currentAngles);
    const armProducts = heldProduct
      ? [...storedProducts.map((p) => ({ ...p })), { ...heldProduct }]
      : storedProducts.map((p) => ({ ...p }));

    return {
      state,
      alarmHalted,
      faultReason,
      retriesUsed,
      nextSlotIndex,
      storedCount: storedProducts.length,
      angles: { ...currentAngles },
      joints: fk,
      products: armProducts,
    };
  }

  return {
    startPickAndPlace,
    injectGripFailures,
    update,
    reset,
    dispose,
    getState,
  };
}
