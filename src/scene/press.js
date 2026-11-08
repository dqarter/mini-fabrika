import { PRESS } from '../config.js';
import { box } from './util.js';

export function createPress(scene) {
  box(scene, PRESS.body);
  const head = box(scene, PRESS.head);
  return { head };
}
