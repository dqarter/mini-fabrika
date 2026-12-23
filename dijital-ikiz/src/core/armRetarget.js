import { LAYOUT_2A4, REAL_ARM_CONFIG } from '../config.js';
import { forwardArmKinematics } from './armIK.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));

/**
 * Çekirdeğin kol açılarını, basılan kolun gerçek geometrisindeki eklem açılarına çevirir.
 *
 * Çekirdek spesifikasyondaki tahmini ölçüleri kullanır (omuz 10 cm, tutucu 7,5 cm); basılan
 * parçalarda omuz 9,37 cm, tutucu merkezi bilekten 9,5 cm ileride ve 0,7 cm aşağıdadır.
 * Aynı açılar gerçek kolda başka noktaya gider, bu yüzden uç noktası (TCP) korunup açılar yeniden çözülür.
 * Dönen açılar: `yawDeg` taban, `mainDeg` ana kol, `forearmDeg` yatay kol (ikisi yere göre), `fingerDeg` parmak.
 */
export function solveRealArmPose(coreAngles, gripRatioOpen) {
  const cfg = REAL_ARM_CONFIG;
  const base = LAYOUT_2A4.robotArmBase;
  const { tcp } = forwardArmKinematics(coreAngles);

  const wristR = Math.hypot(tcp.x - base.x, tcp.z - base.z) - cfg.tipForwardCm;
  const wristY = tcp.y + cfg.tipDropCm - cfg.shoulderY;
  const L1 = cfg.mainArmCm;
  const L2 = cfg.forearmCm;

  const rawDist = Math.hypot(wristR, wristY);
  const dist = clamp(rawDist, [Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3]);
  const alpha = Math.atan2(wristY, wristR);
  const beta = Math.acos((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist));
  const main = alpha + beta;
  const forearm = Math.atan2(
    dist * Math.sin(alpha) - L1 * Math.sin(main),
    dist * Math.cos(alpha) - L1 * Math.cos(main),
  );

  const wanted = {
    yawDeg: cfg.yawAtPocketDeg - (coreAngles.baseDeg - cfg.coreBaseAtPocketDeg),
    mainDeg: main * RAD_TO_DEG,
    forearmDeg: forearm * RAD_TO_DEG,
  };
  const pose = {
    yawDeg: clamp(wanted.yawDeg, cfg.limitsDeg.yaw),
    mainDeg: clamp(wanted.mainDeg, cfg.limitsDeg.main),
    forearmDeg: clamp(wanted.forearmDeg, cfg.limitsDeg.forearm),
    fingerDeg:
      cfg.fingerClosedDeg + (cfg.fingerOpenDeg - cfg.fingerClosedDeg) * clamp(gripRatioOpen, [0, 1]),
  };
  const reachable =
    rawDist === dist && ['yawDeg', 'mainDeg', 'forearmDeg'].every((k) => Math.abs(pose[k] - wanted[k]) < 1e-6);
  return { ...pose, reachable };
}

/** Gerçek kol açılarından uç noktasının taban eksenine uzaklığını (r) ve yüksekliğini (y) verir. */
export function realArmTip({ mainDeg, forearmDeg }) {
  const cfg = REAL_ARM_CONFIG;
  const a = mainDeg * DEG_TO_RAD;
  const b = forearmDeg * DEG_TO_RAD;
  return {
    r: cfg.mainArmCm * Math.cos(a) + cfg.forearmCm * Math.cos(b) + cfg.tipForwardCm,
    y: cfg.shoulderY + cfg.mainArmCm * Math.sin(a) + cfg.forearmCm * Math.sin(b) - cfg.tipDropCm,
  };
}
