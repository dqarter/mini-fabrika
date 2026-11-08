import * as THREE from 'three';
import { SERVER } from '../config.js';
import { box, mat } from './util.js';

export function createServerRoom(scene) {
  box(scene, SERVER.box);
  box(scene, SERVER.lid);
  box(scene, SERVER.door);
  box(scene, SERVER.pc);

  const f = SERVER.fan;
  const fan = new THREE.Mesh(
    new THREE.CylinderGeometry(f.radius, f.radius, f.thickness, 24), mat(f.color));
  // Silindir ekseni Y: kapağın üstünde yatay disk olarak durur
  fan.position.set(f.x, f.y, f.z);
  scene.add(fan);
  return { fan };
}
