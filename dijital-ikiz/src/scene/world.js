import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SCENE_CONFIG } from '../config.js';
import { buildFactoryScene } from './factoryScene.js';

/**
 * 3D sahne, ışıklandırma, kamera hazır görünümleri ve gerçek maket modeli.
 */
export function createWorld(container, model) {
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
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(window.devicePixelRatio || 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.id = 'viewport';
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment()).texture;
  scene.environmentIntensity = SCENE_CONFIG.environmentIntensity;
  pmrem.dispose();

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
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.bias = -0.0004;
  dirLight.shadow.normalBias = 0.05;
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

  const factory = buildFactoryScene(model);
  scene.add(factory.root);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  function setCameraPreset(presetKey) {
    const preset = SCENE_CONFIG.camera.presets[presetKey];
    if (!preset) return false;
    controls.target.set(preset.target.x, preset.target.y, preset.target.z);
    // Dar pencerede aynı genişlik sığsın diye kamera geri çekilir
    const pullBack = Math.max(1, SCENE_CONFIG.camera.presetAspect / camera.aspect);
    camera.position
      .set(preset.position.x, preset.position.y, preset.position.z)
      .sub(controls.target)
      .multiplyScalar(pullBack)
      .add(controls.target);
    controls.update();
    return true;
  }

  setCameraPreset('perspective');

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
