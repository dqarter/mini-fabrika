import { STORAGE as S } from '../config.js';
import { box } from './util.js';

export function createRacks(scene) {
  S.racks.forEach(({ x, z }) => {
    box(scene, { x, z, y: [0, S.baseHeight], color: S.baseColor });
    S.shelfLevels.forEach((lv) =>
      box(scene, {
        x: [x[0] + S.shelfInset, x[1] - S.shelfInset],
        z: [z[0] + S.shelfInset, z[1] - S.shelfInset],
        y: [lv + S.baseHeight, lv + S.baseHeight + S.shelfThickness],
        color: S.shelfColor,
      }));
  });
}
