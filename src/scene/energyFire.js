import { ENERGY_FIRE as E } from '../config.js';
import { box, cyl } from './util.js';

export function createEnergyFire(scene) {
  box(scene, E.body);
  box(scene, E.lid);
  box(scene, E.oled);
  box(scene, E.relay);
  box(scene, E.ina219);
  const alarmLed = box(scene, E.alarmLed);
  const buzzer = cyl(scene, E.buzzer);
  return { alarmLed, buzzer };
}
