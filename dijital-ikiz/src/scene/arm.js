import * as THREE from 'three';
import { ARM_CONFIG, LAYOUT_2A4, MAKET_STYLE } from '../config.js';
import { createBoxFromBounds } from './materials.js';

const DEG_TO_RAD = Math.PI / 180;

/**
 * EEZYbotARM MK2 3D hareketli uzuvlar ve SG90 tutucu (Aşama 4).
 *
 * Bileşenler (cad/KOL_EEZYBOTARM_MK2.md Bölüm 2 & 7.1):
 * - Ana kol (`002_mainarm`, 13.5 cm) + arka paralel bağ (`004_link135`)
 * - Yatay ön kol (`006_horarm`, 14.71 cm + 5.69 cm arka uzantı) + üst paralel bağ (`008_link147`)
 * - Yatay tutucu köprüsü (`014_claw_base` + kızak rayı + SG90 servo) ve sağ/sol parmaklar (`015/016`)
 */
export function createArmLinks(materials, turntableGroup) {
  const b = LAYOUT_2A4.robotArmBase;
  const d = MAKET_STYLE.dims;
  const L1 = ARM_CONFIG.mainArmCm;
  const L2 = ARM_CONFIG.forearmCm;
  const Lback = ARM_CONFIG.driveBackExtCm;
  const Lpara = ARM_CONFIG.parallelogramShortCm * 0.55;
  const Lg = ARM_CONFIG.gripperTipOffsetCm;

  const root = new THREE.Group();
  root.name = 'robotArmLinks';
  root.position.set(b.x, b.y, b.z);

  const yawGroup = new THREE.Group();
  yawGroup.name = 'armYawGroup';
  yawGroup.position.set(0, b.shoulderY, 0);
  root.add(yawGroup);

  const halfW = d.armBeamWidth * 0.5;
  const halfT = d.armBeamThickness * 0.5;
  const halfRod = d.armRodThickness * 0.5;

  // 1. Ana kol (002_mainarm)
  const mainArmPivot = new THREE.Group();
  mainArmPivot.name = 'mainArmPivot';
  yawGroup.add(mainArmPivot);

  const mainBeam = createBoxFromBounds(
    [-halfW, halfW],
    [-halfT, halfT],
    [-L1, 0],
    materials.plaOrange,
    'mainArmBeam',
  );
  mainArmPivot.add(mainBeam);

  // Arka paralelkenar çubuğu (004_link135): omuz arkasındaki sabit mafsaldan yükselir
  const rearLinkPivot = new THREE.Group();
  rearLinkPivot.position.set(0, 0, Lpara);
  yawGroup.add(rearLinkPivot);

  const parallelRearRod = createBoxFromBounds(
    [-halfW - d.armRodThickness * 1.3, -halfW - d.armRodThickness * 0.3],
    [-halfRod, halfRod],
    [-L1, 0],
    materials.plaDark,
    'link135Parallel',
  );
  rearLinkPivot.add(parallelRearRod);

  // Dirsek M4 mafsal mili ve üçgen ara bağlantı (007_trialink)
  const pinLen = d.armBeamWidth * 2.6;
  const pinGeo = new THREE.CylinderGeometry(d.armPinRadius, d.armPinRadius, pinLen, d.rollerSegments);
  pinGeo.rotateZ(Math.PI * 0.5);

  const elbowNode = new THREE.Group();
  elbowNode.name = 'elbowNode';
  yawGroup.add(elbowNode);

  const elbowPin = new THREE.Mesh(pinGeo, materials.metalSteel);
  const elbowBridge = createBoxFromBounds(
    [-halfW - d.armRodThickness * 1.3, halfW],
    [-halfRod, Lpara + halfRod],
    [-halfRod, Lpara + halfRod],
    materials.plaDark,
    'trialinkBridge',
  );
  elbowNode.add(elbowPin, elbowBridge);

  // 2. Yatay ön kol (006_horarm + 008_link147)
  const forearmPivot = new THREE.Group();
  forearmPivot.name = 'forearmPivot';
  elbowNode.add(forearmPivot);

  const forearmBeam = createBoxFromBounds(
    [-halfW * 0.85, halfW * 0.85],
    [-halfT * 0.85, halfT * 0.85],
    [-L2, Lback],
    materials.plaOrange,
    'horarmBeam',
  );
  const upperParallelRod = createBoxFromBounds(
    [halfW * 0.9, halfW * 0.9 + d.armRodThickness],
    [Lpara - halfRod, Lpara + halfRod],
    [-L2, 0],
    materials.plaDark,
    'link147Parallel',
  );
  forearmPivot.add(forearmBeam, upperParallelRod);

  // 3. Ön mafsal (wrist) ve kıskaç kızaklı yatay SG90 tutucu (parmaklar kızak üzerinde kayar, boşlukta kalmaz)
  const wristNode = new THREE.Group();
  wristNode.name = 'wristNode';
  yawGroup.add(wristNode);

  const wristPin = new THREE.Mesh(pinGeo, materials.metalSteel);
  wristNode.add(wristPin);

  const bridgeLen = Lg - d.armFingerLength * 0.55;
  const clawStem = createBoxFromBounds(
    [-d.armClawBridgeWidth * 0.5, d.armClawBridgeWidth * 0.5],
    [-halfT * 0.8, halfT * 0.8],
    [-bridgeLen, 0],
    materials.plaDark,
    'clawBaseStem',
  );
  const clawGuideRail = createBoxFromBounds(
    [-d.armClawRailWidth * 0.5, d.armClawRailWidth * 0.5],
    [-halfT * 0.85, halfT * 0.85],
    [-bridgeLen - d.armFingerThickness, -bridgeLen + d.armFingerThickness],
    materials.plaDark,
    'clawGuideRail',
  );

  const sg90 = d.pusherServoSize;
  const clawServo = createBoxFromBounds(
    [-sg90.x * 0.5, sg90.x * 0.5],
    [halfT * 0.85, halfT * 0.85 + sg90.x],
    [-bridgeLen * 0.85, -bridgeLen * 0.85 + sg90.y * 0.8],
    materials.servoBlue,
    'clawSg90Servo',
  );
  wristNode.add(clawStem, clawGuideRail, clawServo);

  const fingerStartZ = -bridgeLen;
  const fingerEndZ = -(Lg + d.armFingerLength * 0.35);
  const leftFinger = createBoxFromBounds(
    [-d.armFingerThickness, 0],
    [-d.armFingerHeight * 0.5, d.armFingerHeight * 0.5],
    [fingerEndZ, fingerStartZ],
    materials.plaOrange,
    'clawFingerLeft',
  );
  const rightFinger = createBoxFromBounds(
    [0, d.armFingerThickness],
    [-d.armFingerHeight * 0.5, d.armFingerHeight * 0.5],
    [fingerEndZ, fingerStartZ],
    materials.plaOrange,
    'clawFingerRight',
  );
  wristNode.add(leftFinger, rightFinger);

  function setPose(angles) {
    const yawRad = (angles.baseDeg - 90) * DEG_TO_RAD;
    const t1 = angles.mainArmDeg * DEG_TO_RAD;
    const t2 = angles.forearmAbsDeg * DEG_TO_RAD;

    yawGroup.rotation.y = yawRad;
    if (turntableGroup) {
      turntableGroup.rotation.y = yawRad;
    }

    mainArmPivot.rotation.x = t1;
    rearLinkPivot.rotation.x = t1;

    const elbowR = L1 * Math.cos(t1);
    const elbowDy = L1 * Math.sin(t1);
    elbowNode.position.set(0, elbowDy, -elbowR);
    forearmPivot.rotation.x = t2;

    const wristR = elbowR + L2 * Math.cos(t2);
    const wristDy = elbowDy + L2 * Math.sin(t2);
    wristNode.position.set(0, wristDy, -wristR);

    const openRatio = Math.max(
      0,
      Math.min(
        1,
        (angles.gripperDeg - ARM_CONFIG.gripperClosedDeg) /
          (ARM_CONFIG.gripperOpenDeg - ARM_CONFIG.gripperClosedDeg),
      ),
    );
    const halfGap = d.armFingerClosedHalfGap + openRatio * d.armFingerOpenExtraGap;
    leftFinger.position.x = -halfGap;
    rightFinger.position.x = halfGap;
  }

  setPose({ ...ARM_CONFIG.homeAnglesDeg, baseDeg: 90 });

  return {
    group: root,
    setPose,
  };
}
