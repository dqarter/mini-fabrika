import { GATES } from '../config.js';
import { box } from './util.js';

export function createGates(scene) {
  const okGate = box(scene, GATES.ok);
  const badGate = box(scene, GATES.bad);
  box(scene, GATES.okBox);
  box(scene, GATES.badBox);
  return { okGate, badGate };
}
