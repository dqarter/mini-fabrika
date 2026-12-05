import * as THREE from 'three';
import { PUSHER as P } from '../config.js';
import { crankSlider } from '../core/actuators.js';
import { cylinder, range, rbox, servo } from './parts.js';

// İtici: bandın -z tarafında kaide üstünde SG90, krank + biyel kolu, kızak pimi ve aşağı inen gövdeyle kürek.
// Kürek z yönünde kayar (krank-kayar); ürünü banttan alma cebine iter.
export function createPusher(scene, M) {
  const s = P.shaft;
  range(scene, P.pedestal, M.aluminum, 0.06);
  // Servo uzun ekseni z boyunca: mil (yerel +x ucu) dünya +z'ye bakar
  const sv = servo(scene, M, { pos: [s.x, P.servoBaseY, s.z - 0.6], rotY: -Math.PI / 2, hornLen: P.crank.radius + 0.3 });
  const hornY = P.servoBaseY + 2.9;                  // servo boynuzu yüksekliği (parts.servo: H + 0.7)
  const crank = { shaft: s.z, ...P.crank };

  // Kızak: pim + gövde + kürek (z yönünde hareket eder)
  const carriage = new THREE.Group();
  scene.add(carriage);
  const pd = P.paddle, stemLen = hornY - pd.y[1];
  cylinder(carriage, 'y', 0.25, 0.5, M.steel, [0, 0, 0], 10);
  rbox(carriage, [P.stemSize, stemLen, P.stemSize], M.aluminum, [0, -stemLen / 2, 0], 0.05);
  rbox(carriage, [pd.width, pd.y[1] - pd.y[0], pd.depth], M.plasticBlack, [0, (pd.y[0] + pd.y[1]) / 2 - hornY, 0], 0.08);

  // Biyel kolu: boynuz ucu -> kızak pimi
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(P.crank.rodRadius, P.crank.rodRadius, 1, 8), M.steel);
  rod.castShadow = true;
  scene.add(rod);
  const tip = new THREE.Vector3(), pin = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  // Servo açısı (derece) -> görsel; dönüş: kızak pimi z
  function setAngle(deg) {
    const a = (deg * Math.PI) / 180;
    sv.horn.rotation.y = a;
    const z = crankSlider(deg, crank);
    carriage.position.set(s.x, hornY, z);
    tip.set(s.x + P.crank.radius * Math.sin(a), hornY, s.z + P.crank.radius * Math.cos(a));
    pin.set(s.x, hornY, z);
    const d = pin.clone().sub(tip);
    rod.scale.set(1, d.length(), 1);
    rod.position.copy(tip).add(pin).multiplyScalar(0.5);
    rod.quaternion.setFromUnitVectors(up, d.normalize());
    return z;
  }
  setAngle(P.restAngleDeg);
  return { setAngle };
}
