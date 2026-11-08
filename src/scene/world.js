import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAMERA, EPS, RENDER, WORLD, ZONES } from '../config.js';
import { createMaterials, zoneTexture } from './materials.js';
import { plane, range, screw } from './parts.js';

export function createWorld(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(RENDER.background);

  const camera = new THREE.PerspectiveCamera(
    CAMERA.fov, innerWidth / innerHeight, CAMERA.near, CAMERA.far);
  camera.position.set(...CAMERA.position);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, RENDER.pixelRatioMax));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = RENDER.exposure;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...CAMERA.target);
  controls.enableDamping = true;
  controls.update();

  // Ortam ışığı (yansımalar için) + güneş + hafif dolgu
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = RENDER.envIntensity;
  scene.add(new THREE.HemisphereLight(RENDER.hemiSky, RENDER.hemiGround, RENDER.hemiIntensity));
  const sun = new THREE.DirectionalLight(RENDER.sunColor, RENDER.sunIntensity);
  sun.position.set(...RENDER.sunPosition);
  sun.castShadow = true;
  sun.shadow.mapSize.set(RENDER.shadowMapSize, RENDER.shadowMapSize);
  sun.shadow.bias = RENDER.shadowBias;
  sun.shadow.normalBias = RENDER.shadowNormalBias;
  const e = RENDER.shadowExtent;
  Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 300 });
  scene.add(sun);

  const M = createMaterials();

  // Taban levhası (ahşap kontrplak) ve köşe vidaları
  range(scene, { x: WORLD.x, z: WORLD.z, y: WORLD.y }, M.wood, WORLD.cornerRadius);
  const si = WORLD.screwInset;
  [[WORLD.x[0] + si, WORLD.z[0] + si], [WORLD.x[1] - si, WORLD.z[0] + si],
    [WORLD.x[0] + si, WORLD.z[1] - si], [WORLD.x[1] - si, WORLD.z[1] - si],
    [0, WORLD.z[0] + si], [0, WORLD.z[1] - si]]
    .forEach(([x, z]) => screw(scene, M, [x, WORLD.y[1] - 0.05, z], 'y', WORLD.screwRadius));

  // Bölge zeminleri: boyalı levha + etiketli doku
  ZONES.forEach((z) => {
    const w = z.x[1] - z.x[0], d = z.z[1] - z.z[0];
    const slab = new THREE.MeshStandardMaterial({ color: z.color, roughness: 0.6 });
    range(scene, { x: z.x, z: z.z, y: [0, WORLD.zoneY] }, slab, 0.05);
    plane(scene, zoneTexture(z), [w, d],
      [(z.x[0] + z.x[1]) / 2, WORLD.zoneY + EPS, (z.z[0] + z.z[1]) / 2],
      [-Math.PI / 2, 0, 0], { roughness: 0.55 });
  });

  const grid = new THREE.GridHelper(
    RENDER.grid.size, RENDER.grid.divisions, RENDER.grid.color, RENDER.grid.minor);
  grid.position.y = RENDER.grid.y;
  scene.add(grid);

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  return { scene, camera, renderer, controls, M };
}
