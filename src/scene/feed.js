import * as THREE from 'three';
import { EPS, FEED as F } from '../config.js';
import { createProduct } from './product.js';
import { range, rbox, screw, servo } from './parts.js';

// Besleme magazini: üstten dolan dikey kolon, tabanda çıkış yuvası, itici servo ve kol
export function createFeed(scene, M) {
  const mg = F.magazine, w = mg.wall;
  const [x0, x1] = mg.x, [z0, z1] = mg.z, [y0, y1] = mg.y;

  // Kaide (bant yüzeyine kadar) ve zemin plakası
  range(scene, { x: mg.x, z: mg.z, y: [y0, mg.floorY] }, M.magazineGrey, 0.1);
  // Dört duvar (üstü açık). Çıkış yuvası +x duvarında, ürün yüksekliği kadar
  const slotTop = mg.floorY + 2.6;
  range(scene, { x: [x0, x1], z: [z0, z0 + w], y: [mg.floorY, y1] }, M.magazineGrey, 0.05);
  range(scene, { x: [x0, x1], z: [z1 - w, z1], y: [mg.floorY, y1] }, M.magazineGrey, 0.05);
  range(scene, { x: [x0, x0 + w], z: [z0, z1], y: [mg.floorY, y1] }, M.magazineGrey, 0.05);
  range(scene, { x: [x1 - w, x1], z: [z0, z1], y: [slotTop, y1] }, M.magazineGrey, 0.05);
  // Çıkış yuvası çevresi (alt eşik)
  range(scene, { x: [x1 - w, x1], z: [z0, z1], y: [mg.floorY, mg.floorY + 0.05] }, M.darkSteel, 0, { cast: false });
  // Köşe profilleri ve vidalar
  [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([x, z]) => {
    const sx = x === x0 ? 1 : -1, sz = z === z0 ? 1 : -1;
    range(scene, { x: [x - sx * 0.0, x + sx * 0.7].sort((a, b) => a - b),
      z: [z - sz * 0.0, z + sz * 0.7].sort((a, b) => a - b), y: [y0, y1] }, M.aluminum, 0.05);
  });
  [2, 5.5, 8].forEach((y) => [z0, z1].forEach((z) =>
    screw(scene, M, [(x0 + x1) / 2, y, z + (z === z0 ? -0.05 : 0.05)], z === z0 ? '-z' : 'z', 0.22)));

  // Kolondaki ürünler
  for (let i = 0; i < mg.stackCount; i++) {
    const p = createProduct(M);
    const h = 2.4;
    p.position.set(mg.column.x, mg.floorY + h / 2 + i * (h + mg.stackGap), mg.column.z);
    scene.add(p);
  }

  // İtici servo (spec konumu) + kol
  const pz = F.pusher;
  const px = (pz.x[0] + pz.x[1]) / 2, pzc = (pz.z[0] + pz.z[1]) / 2, py = pz.y[0];
  rbox(scene, [pz.x[1] - pz.x[0], 0.3, pz.z[1] - pz.z[0]], M.aluminum, [px, py - 0.15, pzc], 0.05);
  const sv = servo(scene, M, { pos: [px, py, pzc], rotY: Math.PI / 2 });
  // Servo gövdesinin altı: dikme
  range(scene, { x: [px - 0.4, px + 0.4], z: [pzc - 0.4, pzc + 0.4], y: [F.ramp.y[0], py - 0.3] }, M.aluminum, 0.05);
  const L = pz.lever;
  rbox(sv.horn, [L.length, L.height, L.width], M.aluminum, [L.length / 2, 0.2, 0], 0.08);
  rbox(sv.horn, L.paddle, M.plasticBlack, [L.length, 0.2, 0], 0.1);

  // Çıkış rampası (bant başlangıcına köprü)
  range(scene, { x: F.ramp.x, z: F.ramp.z, y: F.ramp.y }, M.steel, 0.03);

  return { pusherHorn: sv.horn };
}
