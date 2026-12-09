import * as THREE from 'three';
import { LAYOUT_2A4, MAKET_STYLE } from '../config.js';
import { createBoxFromBounds } from './materials.js';

/**
 * Bozuk kutusu (bant sonu) ve sağlam ürün haznesi (4 bırakma noktalı).
 */
export function createBins(materials) {
  const d = MAKET_STYLE.dims;
  const wt = d.wallThickness;
  const ft = d.floorThickness;

  // 1. Bozuk kutusu: x[15.3, 21.3], z[-17.5, -10.5], y[0, 3.5], -x duvarı alçak (1.5)
  const r = LAYOUT_2A4.rejectBox;
  const rejectGroup = new THREE.Group();
  rejectGroup.name = 'rejectBox';

  rejectGroup.add(
    createBoxFromBounds(r.x, [r.y[0], ft], r.z, materials.plaRed, 'rejectFloor'),
    createBoxFromBounds([r.x[0], r.x[0] + wt], [ft, r.lowWestWallHeight], r.z, materials.plaRed, 'rejectWestLowWall'),
    createBoxFromBounds([r.x[1] - wt, r.x[1]], [ft, r.y[1]], r.z, materials.plaRed, 'rejectEastWall'),
    createBoxFromBounds([r.x[0] + wt, r.x[1] - wt], [ft, r.y[1]], [r.z[0], r.z[0] + wt], materials.plaRed, 'rejectNorthWall'),
    createBoxFromBounds([r.x[0] + wt, r.x[1] - wt], [ft, r.y[1]], [r.z[1] - wt, r.z[1]], materials.plaRed, 'rejectSouthWall'),
  );

  // 2. Sağlam haznesi: x[-26.5, -15.5], z[-6.5, 3], y[0, 5] + 4 bırakma yuvası işareti
  const g = LAYOUT_2A4.goodBin;
  const goodGroup = new THREE.Group();
  goodGroup.name = 'goodBin';

  goodGroup.add(
    createBoxFromBounds(g.x, [g.y[0], ft], g.z, materials.plaDark, 'goodFloor'),
    createBoxFromBounds([g.x[0], g.x[0] + wt], [ft, g.y[1]], g.z, materials.plaGreen, 'goodWestWall'),
    createBoxFromBounds([g.x[1] - wt, g.x[1]], [ft, g.y[1]], g.z, materials.plaGreen, 'goodEastWall'),
    createBoxFromBounds([g.x[0] + wt, g.x[1] - wt], [ft, g.y[1]], [g.z[0], g.z[0] + wt], materials.plaGreen, 'goodNorthWall'),
    createBoxFromBounds([g.x[0] + wt, g.x[1] - wt], [ft, g.y[1]], [g.z[1] - wt, g.z[1]], materials.plaGreen, 'goodSouthWall'),
  );

  const halfPad = d.binSlotMarkerSize * 0.5;
  g.dropPoints.forEach((pt, idx) => {
    const pad = createBoxFromBounds(
      [pt.x - halfPad, pt.x + halfPad],
      [ft, ft + d.binSlotMarkerHeight],
      [pt.z - halfPad, pt.z + halfPad],
      materials.plaGreen,
      `goodDropSlot_${idx + 1}`,
    );
    goodGroup.add(pad);
  });

  return {
    rejectBox: rejectGroup,
    goodBin: goodGroup,
  };
}
