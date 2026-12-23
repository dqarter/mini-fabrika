import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Gerçek maket modeli (public/models/maket.glb): basılan parçaların kendi STL'leri ve modellenen
 * donanım. `tools/build_model.mjs` üretir. Eklem eksenleri sahne `extras` alanındadır.
 */
export function parseMaketModel(arrayBuffer) {
  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(arrayBuffer, '', (gltf) => resolve(toGroups(gltf.scene)), reject);
  });
}

export async function loadMaketModel(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Maket modeli yüklenemedi (${res.status}): ${url}`);
  return parseMaketModel(await res.arrayBuffer());
}

function toGroups(scene) {
  const { joints } = scene.userData;
  const groups = {};
  const meshes = [];
  scene.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  for (const mesh of meshes) {
    const name = mesh.userData.group;
    if (!groups[name]) {
      groups[name] = new THREE.Group();
      groups[name].name = name;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    groups[name].add(mesh);
  }

  const vec = (a) => new THREE.Vector3(...a);
  const axes = {};
  for (const [name, j] of Object.entries(joints)) {
    axes[name] = { point: vec(j.point), axis: vec(j.axis).normalize(), value: j.value, limits: j.limits };
  }
  return { groups, joints: axes };
}

/**
 * Bir grubu eklem noktasından dönecek hale getirir: dönen pivot, içinde yerinde duran parça.
 * `parentPoint` verilirse pivot, o noktaya göre yerel konuma konur.
 */
export function makePivot(name, children, point, parentPoint = new THREE.Vector3()) {
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.copy(point).sub(parentPoint);
  for (const child of children) {
    child.position.sub(point);
    pivot.add(child);
  }
  return pivot;
}
