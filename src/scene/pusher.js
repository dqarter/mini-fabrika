import * as THREE from 'three';
import { PUSHER as P } from '../config.js';
import { crankSliderX } from '../core/actuators.js';
import { addMesh, cylinder, range, rbox, servo } from './parts.js';

// Besleme itici: tepede SG90 + krank, biyel kolu, yarıktan inen gövde ve kürek (krank-kayar).
export function createPusher(scene, M) {
  const s = P.shaft;
  // Kiriş (magazin duvarları arası) ve servo kaidesi
  range(scene, { x: P.bridge.x, z: P.bridge.z, y: P.bridge.y }, M.aluminum, 0.05);
  range(scene, { x: P.plate.x, z: P.plate.z, y: P.plate.y }, M.darkSteel, 0.05);

  const sv = servo(scene, M, { pos: [s.x - 0.6, s.baseY, s.z], hornLen: P.crank.radius + 0.3 });
  const crankCfg = { shaftX: s.x, ...P.crank };

  // Kızak grubu: pim + gövde + kürek + ince kol (x yönünde hareket eder)
  const carriage = new THREE.Group();
  scene.add(carriage);
  const padTop = P.paddle.y0 + P.paddle.height;
  const stemLen = P.rodY - padTop;
  cylinder(carriage, 'y', 0.25, 0.5, M.steel, [0, 0, 0], 10);
  rbox(carriage, [P.stemSize, stemLen, P.stemSize], M.aluminum, [0, -stemLen / 2, 0], 0.05);
  const pz0 = P.paddle.z[0], pz1 = P.paddle.z[1];
  rbox(carriage, [P.paddle.length, P.paddle.height, pz1 - pz0], M.plasticBlack,
    [P.paddle.frontOffset - P.paddle.length / 2, P.paddle.y0 + P.paddle.height / 2 - P.rodY, (pz0 + pz1) / 2 - s.z], 0.08);

  // Biyel kolu: horn ucu -> kızak pimi
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(P.crank.rodRadius, P.crank.rodRadius, 1, 8), M.steel.clone());
  rod.castShadow = true;
  scene.add(rod);
  const tip = new THREE.Vector3(), pin = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  function setAngle(deg) {
    const a = (deg * Math.PI) / 180;
    sv.horn.rotation.y = -a;
    const x = crankSliderX(deg, crankCfg);
    carriage.position.set(x, P.rodY, s.z);
    tip.set(s.x + P.crank.radius * Math.cos(a), P.rodY, s.z + P.crank.radius * Math.sin(a));
    pin.set(x, P.rodY, s.z);
    const d = pin.clone().sub(tip);
    rod.scale.set(1, d.length(), 1);
    rod.position.copy(tip).add(pin).multiplyScalar(0.5);
    rod.quaternion.setFromUnitVectors(up, d.normalize());
    return x;
  }
  setAngle(P.restAngleDeg);
  return { setAngle, paddleX: (deg) => crankSliderX(deg, crankCfg) };
}
