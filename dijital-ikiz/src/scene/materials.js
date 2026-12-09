import * as THREE from 'three';
import { MAKET_STYLE } from '../config.js';

/**
 * Maket görünümü için sade PBR malzemeler ve sınır kutusu (bounds) yardımcıları.
 */
export function createMaterials() {
  const c = MAKET_STYLE.colors;

  return {
    plywood: new THREE.MeshStandardMaterial({ color: c.plywood, roughness: 0.85, metalness: 0.05 }),
    zoneProduction: new THREE.MeshStandardMaterial({ color: c.zoneProduction, roughness: 0.8 }),
    zoneVision: new THREE.MeshStandardMaterial({ color: c.zoneVision, roughness: 0.75 }),
    zoneArm: new THREE.MeshStandardMaterial({ color: c.zoneArm, roughness: 0.8 }),
    zoneRoom: new THREE.MeshStandardMaterial({ color: c.zoneRoom, roughness: 0.8 }),

    plaOrange: new THREE.MeshStandardMaterial({ color: c.plaOrange, roughness: 0.55, metalness: 0.05 }),
    plaBlue: new THREE.MeshStandardMaterial({ color: c.plaBlue, roughness: 0.55, metalness: 0.05 }),
    plaDark: new THREE.MeshStandardMaterial({ color: c.plaDark, roughness: 0.65, metalness: 0.08 }),
    plaLight: new THREE.MeshStandardMaterial({ color: c.plaLight, roughness: 0.6, metalness: 0.08 }),
    plaRed: new THREE.MeshStandardMaterial({ color: c.plaRed, roughness: 0.6, metalness: 0.05 }),
    plaGreen: new THREE.MeshStandardMaterial({ color: c.plaGreen, roughness: 0.6, metalness: 0.05 }),

    beltRubber: new THREE.MeshStandardMaterial({ color: c.beltRubber, roughness: 0.92, metalness: 0.02 }),
    mdfWood: new THREE.MeshStandardMaterial({ color: c.mdfWood, roughness: 0.85 }),
    metalSteel: new THREE.MeshStandardMaterial({ color: c.metalSteel, roughness: 0.35, metalness: 0.75 }),
    motorBrass: new THREE.MeshStandardMaterial({ color: c.motorBrass, roughness: 0.4, metalness: 0.65 }),

    servoBlue: new THREE.MeshStandardMaterial({ color: c.servoBlue, roughness: 0.5 }),
    servoBlack: new THREE.MeshStandardMaterial({ color: c.servoBlack, roughness: 0.55 }),

    pcbBlue: new THREE.MeshStandardMaterial({ color: c.pcbBlue, roughness: 0.5, metalness: 0.15 }),
    pcbRed: new THREE.MeshStandardMaterial({ color: c.pcbRed, roughness: 0.5, metalness: 0.15 }),
    pcbGreen: new THREE.MeshStandardMaterial({ color: c.pcbGreen, roughness: 0.5, metalness: 0.15 }),

    oledScreen: new THREE.MeshStandardMaterial({ color: c.oledScreen, roughness: 0.2, metalness: 0.1 }),
    oledGlow: new THREE.MeshStandardMaterial({
      color: c.oledGlow,
      emissive: c.oledGlow,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    }),
    alarmLed: new THREE.MeshStandardMaterial({
      color: c.ledOff,
      emissive: 0x000000,
      roughness: 0.35,
    }),
    buzzerBlack: new THREE.MeshStandardMaterial({ color: c.buzzerBlack, roughness: 0.5 }),

    roomWall: new THREE.MeshStandardMaterial({ color: c.roomWall, roughness: 0.7 }),
    roomDoor: new THREE.MeshStandardMaterial({ color: c.roomDoor, roughness: 0.65 }),
    roomLid: new THREE.MeshStandardMaterial({
      color: c.roomLid,
      roughness: 0.25,
      metalness: 0.05,
      transparent: true,
      opacity: MAKET_STYLE.dims.roomLidOpacity,
    }),
    stationStripe: new THREE.MeshStandardMaterial({ color: c.stationStripe, roughness: 0.5 }),
    beltSlat: new THREE.MeshStandardMaterial({ color: c.beltSlat, roughness: 0.85 }),
    irStatusLed: new THREE.MeshStandardMaterial({
      color: c.irLedOff,
      emissive: 0x000000,
      roughness: 0.3,
    }),
    pocketIrStatusLed: new THREE.MeshStandardMaterial({
      color: c.irLedOff,
      emissive: 0x000000,
      roughness: 0.3,
    }),
    irBeam: new THREE.MeshBasicMaterial({
      color: c.irBeam,
      transparent: true,
      opacity: MAKET_STYLE.dims.irBeamIdleOpacity,
    }),
  };
}

/**
 * [min, max] aralıklarından doğrudan kutu Mesh üretir (merkez hesabı hatasını önler).
 */
export function createBoxFromBounds(xRange, yRange, zRange, material, name = '') {
  const sx = xRange[1] - xRange[0];
  const sy = yRange[1] - yRange[0];
  const sz = zRange[1] - zRange[0];

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(
    (xRange[0] + xRange[1]) * 0.5,
    (yRange[0] + yRange[1]) * 0.5,
    (zRange[0] + zRange[1]) * 0.5,
  );
  if (name) mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
