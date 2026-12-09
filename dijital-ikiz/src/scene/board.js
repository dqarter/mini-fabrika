import * as THREE from 'three';
import { BOARD_CONFIG, ZONES_CONFIG } from '../config.js';
import { createBoxFromBounds } from './materials.js';

/**
 * 70 x 40 x 1 cm kontrplak taban ve üç bölge zemini (üretim hattı, robot kol, kontrol odası).
 */
export function createBoard(materials) {
  const group = new THREE.Group();
  group.name = 'boardAndZones';

  // Ana kontrplak taban: y [-1, 0]
  const basePlate = createBoxFromBounds(
    BOARD_CONFIG.x,
    BOARD_CONFIG.y,
    BOARD_CONFIG.z,
    materials.plywood,
    'basePlate',
  );
  group.add(basePlate);

  const t = ZONES_CONFIG.floorOverlayThickness;
  const zoneY = [0, t];

  // 1. Üretim hattı bölgesi: x[-30, 22], z[-20, -6.5]
  const prodZone = createBoxFromBounds(
    ZONES_CONFIG.productionLine.x,
    zoneY,
    ZONES_CONFIG.productionLine.z,
    materials.zoneProduction,
    'zoneProductionLine',
  );
  group.add(prodZone);

  // Görüntü izleme alt şeridi: x[-9, 1], z[-20, -6.5]
  const visionOverlayY = [t, t * 1.25];
  const visionZone = createBoxFromBounds(
    ZONES_CONFIG.productionLine.visionX,
    visionOverlayY,
    ZONES_CONFIG.productionLine.z,
    materials.zoneVision,
    'zoneVisionSection',
  );
  group.add(visionZone);

  // 2. Robot kol bölgesi: x[-30, 8], z[-6.5, 19]
  const armZone = createBoxFromBounds(
    ZONES_CONFIG.robotArm.x,
    zoneY,
    ZONES_CONFIG.robotArm.z,
    materials.zoneArm,
    'zoneRobotArm',
  );
  group.add(armZone);

  // 3. Kontrol odası bölgesi: x[22.5, 35], z[-20, 20]
  const roomZone = createBoxFromBounds(
    ZONES_CONFIG.controlRoom.x,
    zoneY,
    ZONES_CONFIG.controlRoom.z,
    materials.zoneRoom,
    'zoneControlRoom',
  );
  group.add(roomZone);

  return group;
}
