import * as THREE from 'three';
import { EPS, PRESS as P } from '../config.js';
import { labelTexture } from './materials.js';
import { cylinder, plane, range, rbox, screw, servo } from './parts.js';

// Servo pres: bant üstünde 4 bacaklı köprü gövde, üstte servo, aşağı inen kafa
export function createPress(scene, M) {
  // Bacaklar (alüminyum profil)
  P.legs.xs.forEach((lx) => P.legs.zs.forEach((lz) =>
    range(scene, { x: lx, z: lz, y: [0, P.legs.top] }, M.aluminum, 0.05)));

  // Gövde
  const b = P.body;
  range(scene, { x: b.x, z: b.z, y: b.y }, M.pressGrey, b.radius);
  const cx = (b.x[0] + b.x[1]) / 2, cz = (b.z[0] + b.z[1]) / 2;
  // Ön etiket (+z yüzü) ve havalandırma yuvaları
  plane(scene, labelTexture('PRES', { bg: '#2a2d33', fg: '#f2f2f2', w: 160, h: 60 }),
    [3, 1.1], [cx, (b.y[0] + b.y[1]) / 2, b.z[1] + EPS], [0, 0, 0]);
  for (let i = -2; i <= 2; i++)
    range(scene, { x: [cx + i * 0.9 - 0.15, cx + i * 0.9 + 0.15], z: [b.z[1], b.z[1] + 0.04], y: [b.y[0] + 0.4, b.y[0] + 1.0] },
      M.darkSteel, 0, { cast: false });
  [[b.x[0] + 0.6, b.z[0] + 0.6], [b.x[1] - 0.6, b.z[0] + 0.6], [b.x[0] + 0.6, b.z[1] - 0.6], [b.x[1] - 0.6, b.z[1] - 0.6]]
    .forEach(([x, z]) => screw(scene, M, [x, b.y[1] - 0.05, z], 'y', 0.25));

  // Üst servo
  const sv = servo(scene, M, { pos: [cx, b.y[1], cz], scale: P.servo.scale });

  // Pres kafası: orijin = dinlenme konumundaki alt yüz merkezi. Yukarı/aşağı hareket eder.
  const h = P.head;
  const head = new THREE.Group();
  head.position.set((h.x[0] + h.x[1]) / 2, h.restBottom, (h.z[0] + h.z[1]) / 2);
  const hw = h.x[1] - h.x[0], hd = h.z[1] - h.z[0];
  rbox(head, [hw, h.padHeight, hd], M.rubber, [0, h.padHeight / 2, 0], 0.1);                   // lastik uç
  rbox(head, [hw, h.height - h.padHeight, hd], M.darkSteel, [0, h.padHeight + (h.height - h.padHeight) / 2, 0], 0.15);
  cylinder(head, 'y', P.rod.radius, h.height + P.rod.extraUp + 1, M.steel, [0, h.height + (P.rod.extraUp) / 2 + 0.5, 0], 14);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) =>
    screw(head, M, [sx * (hw / 2 - 0.5), h.height - 0.02, sz * (hd / 2 - 0.5)], 'y', 0.22));
  scene.add(head);

  return {
    head, restY: h.restBottom, pressY: h.pressBottom, horn: sv.horn,
    setHeadBottom(y) { head.position.y = y; },
  };
}
