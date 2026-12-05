import { DEFECT_BOX, GOOD_BIN, POCKET } from '../config.js';
import { labelTexture } from './materials.js';
import { plane, range } from './parts.js';

// Alma cebi (platform, huni, dayama), bozuk kutusu ve sağlam haznesi (fizik gövdeleri config ile aynı)
export function createStations(scene, M) {
  const pk = POCKET, ft = pk.funnel.thickness;
  range(scene, pk.platform, M.plasticWhite, 0.05);
  range(scene, { x: [pk.platform.x[0] - ft, pk.platform.x[0]], z: pk.funnel.z, y: pk.funnel.y }, M.plasticWhite, 0.05);
  range(scene, { x: [pk.platform.x[1], pk.platform.x[1] + ft], z: pk.funnel.z, y: pk.funnel.y }, M.plasticWhite, 0.05);
  range(scene, pk.stop, M.plasticGrey, 0.05);

  openBox(scene, M, DEFECT_BOX, M.binRed, DEFECT_BOX.lowWallY);
  openBox(scene, M, GOOD_BIN, M.binGreen);
}

// Kutu: taban + dört duvar; ön (+z) duvarında etiket
function openBox(scene, M, b, mat, lowWestY = null) {
  const w = b.wall;
  range(scene, { x: b.x, z: b.z, y: [0, w] }, mat, 0.05);
  range(scene, { x: b.x, z: [b.z[0], b.z[0] + w], y: b.y }, mat, 0.05);
  range(scene, { x: b.x, z: [b.z[1] - w, b.z[1]], y: b.y }, mat, 0.05);
  range(scene, { x: [b.x[0], b.x[0] + w], z: b.z, y: [0, lowWestY ?? b.y[1]] }, mat, 0.05);
  range(scene, { x: [b.x[1] - w, b.x[1]], z: b.z, y: b.y }, mat, 0.05);
  const lw = Math.min(4, b.x[1] - b.x[0] - 1);
  plane(scene, labelTexture(b.label, { w: 192 }), [lw, lw * 0.25],
    [(b.x[0] + b.x[1]) / 2, b.y[1] / 2, b.z[1] + 0.02], [0, 0, 0], { roughness: 0.6 });
}
