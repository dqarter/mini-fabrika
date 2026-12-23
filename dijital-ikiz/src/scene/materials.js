import * as THREE from 'three';
import { MAKET_STYLE } from '../config.js';

/** Modelin kendi malzemeleri dışında, ikizin çizdiği veya rengini değiştirdiği parçaların malzemeleri. */
export function createMaterials() {
  const c = MAKET_STYLE.colors;
  const led = () => new THREE.MeshStandardMaterial({ color: c.irLedOff, emissive: 0x000000, roughness: 0.3 });

  return {
    beltSlat: new THREE.MeshStandardMaterial({ color: c.beltSlat, roughness: 0.9 }),
    fanFrame: new THREE.MeshStandardMaterial({ color: c.fanFrame, roughness: 0.6 }),
    fanBlade: new THREE.MeshStandardMaterial({ color: c.fanBlade, roughness: 0.55 }),
    alarmLed: new THREE.MeshStandardMaterial({ color: c.ledOff, emissive: 0x000000, roughness: 0.35 }),
    irStatusLed: led(),
    pocketIrStatusLed: led(),
    irBeam: new THREE.MeshBasicMaterial({
      color: c.irBeam,
      transparent: true,
      opacity: MAKET_STYLE.dims.irBeamIdleOpacity,
    }),
  };
}
