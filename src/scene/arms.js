import * as THREE from 'three';
import { ARM_COMMON as C, BUFFER, COLORS } from '../config.js';
import { box, cyl, mat } from './util.js';

// Kol: taban + üç segment (şimdilik sabit poz, Aşama 5'te hareketlenecek)
export function createArm(scene, { base, points }) {
  const [bx, bz] = base;
  cyl(scene, {
    x: bx, z: bz, radius: C.baseRadius, height: C.baseHeight, y0: 0, color: C.baseColor,
  });
  let prev = new THREE.Vector3(bx, C.baseHeight, bz);
  points.forEach((p) => {
    const cur = new THREE.Vector3(...p);
    const dir = new THREE.Vector3().subVectors(cur, prev);
    const len = dir.length();
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(C.segmentRadius, C.segmentRadius, len, C.radialSegments),
      mat(COLORS.armSegment));
    seg.position.copy(prev).add(cur).multiplyScalar(0.5);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    seg.castShadow = true;
    scene.add(seg);
    const joint = new THREE.Mesh(
      new THREE.SphereGeometry(C.jointRadius, C.radialSegments, C.radialSegments),
      mat(COLORS.armJoint));
    joint.position.copy(cur);
    scene.add(joint);
    prev = cur;
  });
}

export function createBuffer(scene) {
  box(scene, BUFFER.plateLower);
  box(scene, BUFFER.plateUpper);
}
