import * as THREE from 'three';
import { EPS, STORAGE as S } from '../config.js';
import { rackFrame } from '../core/geometry.js';
import { labelTexture } from './materials.js';
import { plane, range, screw } from './parts.js';

// Üç ahşap raf (her biri 3 kat), tabana dönük. Hücre adı: <raf><kat 1..3>, ör. A1, A2, A3.
// Her raf kendi merkezinde dönen bir grup; içeriği yerel koordinatlarda (merkez 0,0) kurulur.
export function createRacks(scene, M) {
  const cells = {};
  S.racks.forEach((rack) => {
    const f = rackFrame(rack);
    const g = new THREE.Group();
    g.position.set(f.cx, 0, f.cz);
    g.rotation.y = f.rot;
    scene.add(g);
    const x = [-f.hw, f.hw], z = [-f.hd, f.hd], ps = S.postSize;

    range(g, { x, z, y: [0, S.baseHeight] }, M.rackDark, 0.05);                     // taban
    const top = S.shelfTops[S.shelfTops.length - 1] + 1.2;
    [[x[0], z[0]], [x[1] - ps, z[0]], [x[0], z[1] - ps], [x[1] - ps, z[1] - ps]].forEach(([px, pz]) =>
      range(g, { x: [px, px + ps], z: [pz, pz + ps], y: [S.baseHeight, top] }, M.rackWood, 0.03)); // dikmeler
    S.shelfTops.forEach((yTop, lv) => {
      range(g, { x, z, y: [yTop - S.shelfThickness, yTop] }, M.rackWood, 0.04);                   // tabla
      range(g, { x: [x[0] + ps, x[1] - ps], z: [z[1] - S.backPanelThickness, z[1]], y: [yTop, yTop + 1.3] }, M.rackDark, 0.03);   // arka çıta
      const name = `${rack.id}${lv + 1}`;
      // ön kenarda etiket (yerel -z yüzü, tabana bakar)
      plane(g, labelTexture(name, { w: 96, h: 40, font: 'bold 28px Arial' }), S.labelSize,
        [0, yTop - S.shelfThickness / 2, z[0] - EPS], [0, Math.PI, 0]);
      cells[name] = new THREE.Vector3(f.cx, yTop + S.productOffsetY, f.cz);
    });
    range(g, { x: [x[0] + ps, x[1] - ps], z: [z[0], z[0] + ps], y: [top - 0.3, top] }, M.rackWood, 0.03);   // üst bağlantılar
    range(g, { x: [x[0] + ps, x[1] - ps], z: [z[1] - ps, z[1]], y: [top - 0.3, top] }, M.rackWood, 0.03);
    [[x[0] + ps / 2, z[0] + ps / 2], [x[1] - ps / 2, z[0] + ps / 2]].forEach(([sx, sz]) =>
      screw(g, M, [sx, top, sz], 'y', 0.18));
  });
  return { cells };
}
