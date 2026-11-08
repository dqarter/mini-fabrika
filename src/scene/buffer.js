import * as THREE from 'three';
import { BUFFER as B, EPS } from '../config.js';
import { createLedMaterial } from './materials.js';
import { cylinder, range, rbox, screw } from './parts.js';

// Tampon plakası: iki katlı levha, ürün girintisi, köşe kılavuzları, IR sensör
export function createBuffer(scene, M) {
  range(scene, B.lower, M.aluminum, 0.06);
  range(scene, B.upper, M.darkSteel, 0.06);
  // Ürün oturma girintisi (koyu pad)
  const r = B.upper.recess;
  range(scene, { x: r.x, z: r.z, y: [B.upper.y[1] - r.depth + EPS, B.upper.y[1] + EPS] }, M.rubber, 0.05, { cast: false });
  // Dört köşe kılavuzu (L şekli) ürün yerini sabitler
  const gx = r.x, gz = r.z, gy = B.upper.y[1];
  [[gx[0], gz[0], 1, 1], [gx[1], gz[0], -1, 1], [gx[0], gz[1], 1, -1], [gx[1], gz[1], -1, -1]].forEach(([x, z, sx, sz]) => {
    rbox(scene, [B.guideSize[0], B.guideSize[1], B.guideSize[2]], M.aluminum,
      [x + sx * (B.guideSize[0] / 2 - 0.1), gy + B.guideSize[1] / 2, z - sz * B.guideSize[2] / 2], 0.05);
    rbox(scene, [B.guideSize[2], B.guideSize[1], B.guideSize[0]], M.aluminum,
      [x - sx * B.guideSize[2] / 2, gy + B.guideSize[1] / 2, z + sz * (B.guideSize[0] / 2 - 0.1)], 0.05);
  });
  // IR sensör: levhanın ortasında gömülü yansıtmalı sensör
  const [cx, cz] = B.center;
  const sensorMat = createLedMaterial(0xff7a1a, 0x5a2a05);
  rbox(scene, B.sensor.size, M.plasticBlack, [cx, gy + B.sensor.size[1] / 2 - 0.1, cz], 0.05);
  cylinder(scene, 'y', B.sensor.ledRadius, 0.06, sensorMat, [cx - 0.4, gy + B.sensor.size[1] / 2 + 0.03, cz], 8, { cast: false });
  cylinder(scene, 'y', B.sensor.ledRadius, 0.06, M.glass, [cx + 0.4, gy + B.sensor.size[1] / 2 + 0.03, cz], 8, { cast: false });
  // Taban vidaları
  [[B.lower.x[0] + 0.5, B.lower.z[0] + 0.5], [B.lower.x[1] - 0.5, B.lower.z[0] + 0.5],
    [B.lower.x[0] + 0.5, B.lower.z[1] - 0.5], [B.lower.x[1] - 0.5, B.lower.z[1] - 0.5]]
    .forEach(([x, z]) => screw(scene, M, [x, B.upper.y[1], z], 'y', 0.22));
  return { sensorLed: sensorMat, spot: new THREE.Vector3(cx, gy, cz) };
}
