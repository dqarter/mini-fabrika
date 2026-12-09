import * as THREE from 'three';
import { LAYOUT_2A4, MAKET_STYLE } from '../config.js';
import { createBoxFromBounds } from './materials.js';

/**
 * EEZYbotARM MK2 statik kol tabanı (Aşama 1).
 * Konum: (-5, 0, 15), taban yarıçapı 4.5 cm, omuz mafsal yüksekliği y = 10 cm.
 * Aşama 4'te hareketli kol uzuvları doğrudan buradaki shoulderPivot noktasına takılacaktır.
 */
export function createArmBase(materials) {
  const b = LAYOUT_2A4.robotArmBase;
  const d = MAKET_STYLE.dims;

  const root = new THREE.Group();
  root.name = 'robotArmBase';
  root.position.set(b.x, b.y, b.z);

  // Alt sabit taban (013_lower_base, r = 4.5 cm)
  const lowerGeo = new THREE.CylinderGeometry(
    b.baseRadius,
    b.baseRadius,
    d.armLowerBaseHeight,
    d.cylinderSegments,
  );
  const lowerBase = new THREE.Mesh(lowerGeo, materials.plaOrange);
  lowerBase.position.y = d.armLowerBaseHeight * 0.5;
  lowerBase.castShadow = true;
  lowerBase.receiveShadow = true;
  root.add(lowerBase);

  // Arka MG996R taban servo yuvası çıkıntısı (012_mainbase, +z yönünde)
  const sv = d.armServoBlockSize;
  const rearServoHousing = createBoxFromBounds(
    [-sv.x * 0.7, sv.x * 0.7],
    [0, d.armLowerBaseHeight + d.armTurntableHeight * 0.5],
    [b.baseRadius * 0.35, b.baseRadius],
    materials.plaDark,
    'baseServoHousing',
  );
  root.add(rearServoHousing);

  // Dönen tabla grubu (011_gearmast + 001_base yan yanaklar)
  const turntableGroup = new THREE.Group();
  turntableGroup.name = 'armTurntable';

  const gearRadius = b.baseRadius * 0.88;
  const gearGeo = new THREE.CylinderGeometry(
    gearRadius,
    gearRadius,
    d.armTurntableHeight,
    d.cylinderSegments,
  );
  const gearDisc = new THREE.Mesh(gearGeo, materials.plaDark);
  gearDisc.position.y = d.armLowerBaseHeight + d.armTurntableHeight * 0.5;
  gearDisc.castShadow = true;
  turntableGroup.add(gearDisc);

  // Omuz eksenini (y = 10 cm) taşıyan sağ/sol yan yanaklar (001_base)
  const cheekBottomY = d.armLowerBaseHeight + d.armTurntableHeight;
  const cheekTopY = b.shoulderY + d.armSidePlateThickness;
  const halfSpace = d.armSidePlateSpacingX * 0.5;
  const halfWidth = d.armSidePlateWidth * 0.5;

  const leftCheek = createBoxFromBounds(
    [-halfSpace - d.armSidePlateThickness, -halfSpace],
    [cheekBottomY, cheekTopY],
    [-halfWidth, halfWidth],
    materials.plaOrange,
    'armBaseLeftCheek',
  );
  const rightCheek = createBoxFromBounds(
    [halfSpace, halfSpace + d.armSidePlateThickness],
    [cheekBottomY, cheekTopY],
    [-halfWidth, halfWidth],
    materials.plaOrange,
    'armBaseRightCheek',
  );
  turntableGroup.add(leftCheek, rightCheek);

  // Gövde içi MG996R omuz/dirsek servo bloğu (görsel temsil)
  const innerServo = createBoxFromBounds(
    [-halfSpace, halfSpace],
    [cheekBottomY, cheekBottomY + sv.y],
    [-sv.z * 0.45, sv.z * 0.45],
    materials.servoBlack,
    'shoulderServoBlock',
  );
  turntableGroup.add(innerServo);

  // Omuz M4 mafsal mili (y = 10 cm)
  const axleLen = (halfSpace + d.armSidePlateThickness) * 2 + d.armPinRadius * 2;
  const axleGeo = new THREE.CylinderGeometry(
    d.armPinRadius,
    d.armPinRadius,
    axleLen,
    d.rollerSegments,
  );
  axleGeo.rotateZ(Math.PI * 0.5);
  const shoulderAxle = new THREE.Mesh(axleGeo, materials.metalSteel);
  shoulderAxle.position.y = b.shoulderY;
  turntableGroup.add(shoulderAxle);

  const shoulderPivot = new THREE.Group();
  shoulderPivot.name = 'shoulderPivot';
  shoulderPivot.position.set(0, b.shoulderY, 0);
  turntableGroup.add(shoulderPivot);

  root.add(turntableGroup);

  return {
    group: root,
    turntableGroup,
    shoulderPivot,
  };
}
