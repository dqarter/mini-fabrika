import { FEED as F } from '../config.js';
import { range, screw } from './parts.js';

// Besleme magazini: dikey kolon, tabanda çıkış yuvası. Ürünler fizik katmanından gelir.
export function createFeed(scene, M) {
  const mg = F.magazine, w = mg.wall;
  const [x0, x1] = mg.x, [z0, z1] = mg.z, [y0, y1] = mg.y;

  // Kaide (bant yüzeyi yüksekliğine kadar dolu)
  range(scene, { x: mg.x, z: mg.z, y: [y0, mg.floorY] }, M.magazineGrey, 0.1);
  // Duvarlar (üstü açık). +x duvarında altta çıkış yuvası, üstte itici gövdesi için dar yarık
  const slotTop = mg.floorY + mg.slotHeight;
  range(scene, { x: [x0, x1], z: [z0, z0 + w], y: [mg.floorY, y1] }, M.magazineGrey, 0.05);
  range(scene, { x: [x0, x1], z: [z1 - w, z1], y: [mg.floorY, y1] }, M.magazineGrey, 0.05);
  range(scene, { x: [x0, x0 + w], z: mg.z, y: [mg.floorY, y1] }, M.magazineGrey, 0.05);
  range(scene, { x: [x1 - w, x1], z: [z0, mg.slit.z[0]], y: [slotTop, y1] }, M.magazineGrey, 0.05);
  range(scene, { x: [x1 - w, x1], z: [mg.slit.z[1], z1], y: [slotTop, y1] }, M.magazineGrey, 0.05);
  range(scene, { x: mg.backGuide.x, z: mg.backGuide.z, y: [slotTop, y1] }, M.aluminum, 0.04);
  // Köşe profilleri ve vidalar
  [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([x, z]) => {
    const sx = x === x0 ? 1 : -1, sz = z === z0 ? 1 : -1;
    range(scene, { x: [x, x + sx * 0.7].sort((a, b) => a - b), z: [z, z + sz * 0.7].sort((a, b) => a - b), y: [y0, y1] },
      M.aluminum, 0.05);
  });
  [4.5, 7].forEach((y) => [z0, z1].forEach((z) =>
    screw(scene, M, [(x0 + x1) / 2, y, z + (z === z0 ? -0.05 : 0.05)], z === z0 ? '-z' : 'z', 0.22)));

  // Çıkış rampası (bant başlangıcına köprü)
  range(scene, { x: F.ramp.x, z: F.ramp.z, y: F.ramp.y }, M.steel, 0.03);
}
