import { CONVEYOR, FEED, IR, WEBCAM } from '../config.js';
import { box, cyl } from './util.js';

// Besleme magazini, bant, IR sensör ve webcam
export function createConveyor(scene) {
  box(scene, FEED.magazine);
  box(scene, FEED.pusher);

  const belt = box(scene, CONVEYOR.belt);
  box(scene, CONVEYOR.sideA);
  box(scene, CONVEYOR.sideB);
  CONVEYOR.rollerXs.forEach((x) =>
    cyl(scene, {
      x, z: CONVEYOR.rollerZ, radius: CONVEYOR.rollerRadius,
      height: CONVEYOR.rollerHeight, y0: 0, color: CONVEYOR.rollerColor,
    }));

  box(scene, IR.pole);
  cyl(scene, IR.led, 16);

  box(scene, WEBCAM.head);
  box(scene, WEBCAM.pole);

  return { belt };
}
