import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA, COLORS, LIGHTS, WORLD, ZONES } from '../config.js';
import { box } from './util.js';

export function createWorld(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.background);

  const camera = new THREE.PerspectiveCamera(
    CAMERA.fov, innerWidth / innerHeight, CAMERA.near, CAMERA.far);
  camera.position.set(...CAMERA.position);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...CAMERA.target);
  controls.enableDamping = true;
  controls.update();

  scene.add(new THREE.HemisphereLight(LIGHTS.hemiSky, LIGHTS.hemiGround, LIGHTS.hemiIntensity));
  const sun = new THREE.DirectionalLight(0xffffff, LIGHTS.sunIntensity);
  sun.position.set(...LIGHTS.sunPosition);
  sun.castShadow = true;
  sun.shadow.mapSize.set(LIGHTS.shadowMap, LIGHTS.shadowMap);
  const e = LIGHTS.shadowExtent;
  Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e });
  scene.add(sun);

  // Taban ve bölge zeminleri
  box(scene, { x: WORLD.x, z: WORLD.z, y: WORLD.baseY, color: COLORS.base });
  ZONES.forEach((z) => box(scene, z));

  const grid = new THREE.GridHelper(
    WORLD.gridSize, WORLD.gridDivisions, COLORS.grid, COLORS.gridMinor);
  grid.position.y = WORLD.gridY;
  scene.add(grid);

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  return { scene, camera, renderer, controls };
}
