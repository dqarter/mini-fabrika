import * as THREE from 'three';
import { EPS, STORAGE as S } from '../config.js';
import { labelTexture } from './materials.js';
import { plane, range, screw } from './parts.js';

// Üç ahşap raf (her biri 3 kat). Hücre adı: <raf><kat 1..3>, ör. A1, A2, A3
export function createRacks(scene, M) {
  const cells = {};
  S.racks.forEach(({ id, x, z }) => {
    const ps = S.postSize;
    // Taban
    range(scene, { x, z, y: [0, S.baseHeight] }, M.rackDark, 0.05);
    const top = S.shelfTops[S.shelfTops.length - 1] + 1.2;
    // Dört dikme
    [[x[0], z[0]], [x[1] - ps, z[0]], [x[0], z[1] - ps], [x[1] - ps, z[1] - ps]].forEach(([px, pz]) =>
      range(scene, { x: [px, px + ps], z: [pz, pz + ps], y: [S.baseHeight, top] }, M.rackWood, 0.03));
    // Tablalar, arka çıtalar, hücre etiketleri
    S.shelfTops.forEach((yTop, lv) => {
      range(scene, { x, z, y: [yTop - S.shelfThickness, yTop] }, M.rackWood, 0.04);
      // arka çıta (kamera arkadan bakınca da dolu görünsün)
      range(scene, { x: [x[0] + ps, x[1] - ps], z: [z[1] - S.backPanelThickness, z[1]], y: [yTop, yTop + 1.3] }, M.rackDark, 0.03);
      const name = `${id}${lv + 1}`;
      // ön kenarda etiket (-z yüzü)
      plane(scene, labelTexture(name, { w: 96, h: 40, font: 'bold 28px Arial' }), S.labelSize,
        [(x[0] + x[1]) / 2, yTop - S.shelfThickness / 2, z[0] - EPS], [0, Math.PI, 0]);
      cells[name] = new THREE.Vector3((x[0] + x[1]) / 2, yTop + S.productOffsetY, (z[0] + z[1]) / 2);
    });
    // Üst çapraz bağlantı ve vidalar
    range(scene, { x: [x[0] + ps, x[1] - ps], z: [z[0], z[0] + ps], y: [top - 0.3, top] }, M.rackWood, 0.03);
    range(scene, { x: [x[0] + ps, x[1] - ps], z: [z[1] - ps, z[1]], y: [top - 0.3, top] }, M.rackWood, 0.03);
    [[x[0] + ps / 2, z[0] + ps / 2], [x[1] - ps / 2, z[0] + ps / 2]].forEach(([sx, sz]) =>
      screw(scene, M, [sx, top, sz], 'y', 0.18));
  });
  return { cells };
}
