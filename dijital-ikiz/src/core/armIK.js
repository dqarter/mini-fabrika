import { ARM_CONFIG, LAYOUT_2A4 } from '../config.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function inRange(val, [minVal, maxVal]) {
  return val >= minVal - 1e-6 && val <= maxVal + 1e-6;
}

/**
 * EEZYbotARM MK2 Ters ve İleri Kinematik + Servo Limitleri (Aşama 4).
 *
 * - Paralelkenar mekanizması tutucu gövdesini daima yatay tutar (`gripperTipOffsetCm` yatay ileride).
 * - Taban açısı (`baseDeg`): +X ekseninden -Z yönüne doğru derece (90° = tam -Z yönü, yani cep hizası).
 * - Ana kol açısı (`mainArmDeg`): yatay düzlemden yukarı doğru mutlak açı (`[30°, 150°]`).
 * - Ön kol açısı (`forearmAbsDeg`): yatay düzlemden mutlak açı (`[-75°, 30°]`; cepte `-67.7°`).
 * - Bu modül kesinlikle `three` import etmez.
 */
export function solveArmIK(target) {
  const base = LAYOUT_2A4.robotArmBase;
  const L1 = ARM_CONFIG.mainArmCm;
  const L2 = ARM_CONFIG.forearmCm;
  const Lg = ARM_CONFIG.gripperTipOffsetCm;

  const dx = target.x - base.x;
  const dz = target.z - base.z;
  const planarR = Math.hypot(dx, dz);

  if (planarR <= Lg + 1e-3) {
    return { ok: false, reason: 'menzil_cok_yakin' };
  }

  let baseDeg = Math.atan2(-dz, dx) * RAD_TO_DEG;
  if (baseDeg < 0) baseDeg += 360;

  const wristR = planarR - Lg;
  const wristDy = target.y - base.shoulderY;
  const distSq = wristR * wristR + wristDy * wristDy;
  const dist = Math.sqrt(distSq);

  const maxReach = L1 + L2;
  const minReach = Math.abs(L1 - L2);
  if (dist > maxReach || dist < minReach) {
    return { ok: false, reason: 'menzil_disi' };
  }

  const cosBeta = Math.max(-1, Math.min(1, (L1 * L1 + distSq - L2 * L2) / (2 * L1 * dist)));
  const alphaRad = Math.atan2(wristDy, wristR);
  const betaRad = Math.acos(cosBeta);

  // Paletleme kolu (dirsek yukarıda): omuz açısı = alpha + beta
  const mainArmRad = alphaRad + betaRad;
  const mainArmDeg = mainArmRad * RAD_TO_DEG;

  const elbowR = L1 * Math.cos(mainArmRad);
  const elbowY = base.shoulderY + L1 * Math.sin(mainArmRad);

  const forearmAbsRad = Math.atan2(target.y - elbowY, wristR - elbowR);
  const forearmAbsDeg = forearmAbsRad * RAD_TO_DEG;

  const lim = ARM_CONFIG.limitsDeg;
  if (!inRange(baseDeg, lim.base)) {
    return {
      ok: false,
      reason: 'taban_aci_limiti',
      angles: { baseDeg, mainArmDeg, forearmAbsDeg },
    };
  }
  if (!inRange(mainArmDeg, lim.mainArm)) {
    return {
      ok: false,
      reason: 'ana_kol_aci_limiti',
      angles: { baseDeg, mainArmDeg, forearmAbsDeg },
    };
  }
  if (!inRange(forearmAbsDeg, lim.forearmAbs)) {
    return {
      ok: false,
      reason: 'on_kol_aci_limiti',
      angles: { baseDeg, mainArmDeg, forearmAbsDeg },
    };
  }

  return {
    ok: true,
    angles: {
      baseDeg,
      mainArmDeg,
      forearmAbsDeg,
    },
  };
}

/**
 * Verilen eklem açılarından omuz, dirsek, ön mafsal (wrist) ve TCP dünya koordinatlarını hesaplar.
 */
export function forwardArmKinematics({ baseDeg, mainArmDeg, forearmAbsDeg }) {
  const base = LAYOUT_2A4.robotArmBase;
  const L1 = ARM_CONFIG.mainArmCm;
  const L2 = ARM_CONFIG.forearmCm;
  const Lg = ARM_CONFIG.gripperTipOffsetCm;

  const baseRad = baseDeg * DEG_TO_RAD;
  const dirX = Math.cos(baseRad);
  const dirZ = -Math.sin(baseRad);

  const t1 = mainArmDeg * DEG_TO_RAD;
  const t2 = forearmAbsDeg * DEG_TO_RAD;

  const shoulder = { x: base.x, y: base.shoulderY, z: base.z };

  const elbowR = L1 * Math.cos(t1);
  const elbowY = base.shoulderY + L1 * Math.sin(t1);
  const elbow = {
    x: base.x + dirX * elbowR,
    y: elbowY,
    z: base.z + dirZ * elbowR,
  };

  const wristR = elbowR + L2 * Math.cos(t2);
  const wristY = elbowY + L2 * Math.sin(t2);
  const wrist = {
    x: base.x + dirX * wristR,
    y: wristY,
    z: base.z + dirZ * wristR,
  };

  const tcpR = wristR + Lg;
  const tcp = {
    x: base.x + dirX * tcpR,
    y: wristY,
    z: base.z + dirZ * tcpR,
  };

  return { shoulder, elbow, wrist, tcp };
}

/**
 * Servo hız sınırına (derece/sn) uyarak eklem açılarını hedefe doğru ilerletir.
 */
export function stepArmAngles(current, target, dtSec) {
  const maxJointStep = ARM_CONFIG.maxJointSpeedDegPerSec * dtSec;
  const maxGripStep = ARM_CONFIG.maxGripSpeedDegPerSec * dtSec;

  function moveTowards(cur, dst, maxStep) {
    const diff = dst - cur;
    if (Math.abs(diff) <= maxStep) return dst;
    return cur + Math.sign(diff) * maxStep;
  }

  const next = {
    baseDeg: moveTowards(current.baseDeg, target.baseDeg, maxJointStep),
    mainArmDeg: moveTowards(current.mainArmDeg, target.mainArmDeg, maxJointStep),
    forearmAbsDeg: moveTowards(current.forearmAbsDeg, target.forearmAbsDeg, maxJointStep),
    gripperDeg: moveTowards(
      current.gripperDeg,
      target.gripperDeg ?? current.gripperDeg,
      maxGripStep,
    ),
  };

  const reached =
    Math.abs(next.baseDeg - target.baseDeg) < 1e-4 &&
    Math.abs(next.mainArmDeg - target.mainArmDeg) < 1e-4 &&
    Math.abs(next.forearmAbsDeg - target.forearmAbsDeg) < 1e-4 &&
    Math.abs(next.gripperDeg - (target.gripperDeg ?? next.gripperDeg)) < 1e-4;

  return { angles: next, reached };
}

export function createArmIK() {
  return {
    solveArmIK,
    forwardArmKinematics,
    stepArmAngles,
  };
}
