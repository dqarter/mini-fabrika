import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SCENE_CONFIG } from '../config.js';

/**
 * Aşama 0: Boş 3D sahne, kamera, ışıklandırma ve yörünge kontrolü.
 */
export function createWorld(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SCENE_CONFIG.backgroundColor);

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const camera = new THREE.PerspectiveCamera(
    SCENE_CONFIG.camera.fov,
    width / height,
    SCENE_CONFIG.camera.near,
    SCENE_CONFIG.camera.far,
  );
  camera.position.set(
    SCENE_CONFIG.camera.initialPosition.x,
    SCENE_CONFIG.camera.initialPosition.y,
    SCENE_CONFIG.camera.initialPosition.z,
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(window.devicePixelRatio || 1);
  renderer.domElement.id = 'viewport';
  container.appendChild(renderer.domElement);

  const ambientLight = new THREE.AmbientLight(
    SCENE_CONFIG.ambientLightColor,
    SCENE_CONFIG.ambientLightIntensity,
  );
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(
    SCENE_CONFIG.dirLightColor,
    SCENE_CONFIG.dirLightIntensity,
  );
  dirLight.position.set(
    SCENE_CONFIG.dirLightPosition.x,
    SCENE_CONFIG.dirLightPosition.y,
    SCENE_CONFIG.dirLightPosition.z,
  );
  scene.add(dirLight);

  // Koordinat düzlemini doğrulamak için referans ızgarası (1 kare = 5 cm)
  const gridHelper = new THREE.GridHelper(
    SCENE_CONFIG.grid.size,
    SCENE_CONFIG.grid.divisions,
    SCENE_CONFIG.grid.colorCenterLine,
    SCENE_CONFIG.grid.colorGrid,
  );
  scene.add(gridHelper);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(
    SCENE_CONFIG.camera.lookAt.x,
    SCENE_CONFIG.camera.lookAt.y,
    SCENE_CONFIG.camera.lookAt.z,
  );
  controls.enableDamping = true;
  controls.update();

  function handleResize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  window.addEventListener('resize', handleResize);

  function render() {
    controls.update();
    renderer.render(scene, camera);
  }

  return {
    scene,
    camera,
    renderer,
    controls,
    render,
  };
}
