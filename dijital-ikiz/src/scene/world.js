import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SCENE_CONFIG } from '../config.js';
import { buildFactoryScene } from './factoryScene.js';

/**
 * 3D sahne, ışıklandırma, kamera hazır görünümleri ve statik maket yerleşimi.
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.id = 'viewport';
  container.appendChild(renderer.domElement);

  // Ortam, yarımküre ve yönlü ana ışıklandırma
  const ambientLight = new THREE.AmbientLight(
    SCENE_CONFIG.ambientLightColor,
    SCENE_CONFIG.ambientLightIntensity,
  );
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(
    SCENE_CONFIG.hemiSkyColor,
    SCENE_CONFIG.hemiGroundColor,
    SCENE_CONFIG.hemiIntensity,
  );
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(
    SCENE_CONFIG.dirLightColor,
    SCENE_CONFIG.dirLightIntensity,
  );
  dirLight.position.set(
    SCENE_CONFIG.dirLightPosition.x,
    SCENE_CONFIG.dirLightPosition.y,
    SCENE_CONFIG.dirLightPosition.z,
  );
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 160;
  dirLight.shadow.camera.left = -45;
  dirLight.shadow.camera.right = 45;
  dirLight.shadow.camera.top = 35;
  dirLight.shadow.camera.bottom = -35;
  scene.add(dirLight);

  // Maket tabanının hemen altında referans ızgarası (1 kare = 5 cm)
  const gridHelper = new THREE.GridHelper(
    SCENE_CONFIG.grid.size,
    SCENE_CONFIG.grid.divisions,
    SCENE_CONFIG.grid.colorCenterLine,
    SCENE_CONFIG.grid.colorGrid,
  );
  gridHelper.position.y = SCENE_CONFIG.grid.yOffset;
  scene.add(gridHelper);

  // Aşama 1 statik fabrika maketi
  const factory = buildFactoryScene();
  scene.add(factory.root);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(
    SCENE_CONFIG.camera.lookAt.x,
    SCENE_CONFIG.camera.lookAt.y,
    SCENE_CONFIG.camera.lookAt.z,
  );
  controls.enableDamping = true;
  controls.update();

  function setCameraPreset(presetKey) {
    const preset = SCENE_CONFIG.camera.presets[presetKey];
    if (!preset) return false;
    camera.position.set(preset.position.x, preset.position.y, preset.position.z);
    controls.target.set(preset.target.x, preset.target.y, preset.target.z);
    controls.update();
    return true;
  }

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
    factory,
    setCameraPreset,
    render,
  };
}
