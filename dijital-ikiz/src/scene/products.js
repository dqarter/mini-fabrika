import * as THREE from 'three';
import { PRODUCT_CONFIG, toSceneZ } from '../config.js';

/**
 * 3 x 3 x 3 cm ahşap ürün küplerinin 3D sahne katmanı.
 * Çekirdekten (`lineLogic.getState().products`) gelen veri listesiyle senkronize çalışır.
 */
export function createProductsLayer() {
  const group = new THREE.Group();
  group.name = 'productsLayer';

  const size = PRODUCT_CONFIG.sizeCm;
  const boxGeo = new THREE.BoxGeometry(size, size, size);
  const edgesGeo = new THREE.EdgesGeometry(boxGeo);
  const edgeMat = new THREE.LineBasicMaterial({ color: PRODUCT_CONFIG.colors.woodEdge });

  const materialByKind = {
    woodDefault: new THREE.MeshStandardMaterial({
      color: PRODUCT_CONFIG.colors.woodDefault,
      roughness: 0.78,
      metalness: 0.04,
    }),
    ok: new THREE.MeshStandardMaterial({
      color: PRODUCT_CONFIG.colors.ok,
      roughness: 0.65,
      metalness: 0.05,
    }),
    defective: new THREE.MeshStandardMaterial({
      color: PRODUCT_CONFIG.colors.defective,
      roughness: 0.65,
      metalness: 0.05,
    }),
  };

  const meshById = new Map();

  function syncProducts(productStates, heldYawRad = 0) {
    const activeIds = new Set();

    for (const item of productStates) {
      activeIds.add(item.id);
      let entry = meshById.get(item.id);

      if (!entry) {
        const mat = materialByKind[item.kind] || materialByKind.woodDefault;
        const cubeMesh = new THREE.Mesh(boxGeo, mat);
        cubeMesh.name = `productCube_${item.id}`;
        cubeMesh.castShadow = true;
        cubeMesh.receiveShadow = true;

        const outline = new THREE.LineSegments(edgesGeo, edgeMat);
        cubeMesh.add(outline);

        group.add(cubeMesh);
        entry = { mesh: cubeMesh, kind: item.kind };
        meshById.set(item.id, entry);
      }

      if (entry.kind !== item.kind) {
        entry.mesh.material = materialByKind[item.kind] || materialByKind.woodDefault;
        entry.kind = item.kind;
      }

      entry.mesh.position.set(item.x, item.y, toSceneZ(item.z));
      // Tutulan küp kolla döner; bırakılınca o açıyla kalır
      if (item.state === 'HELD_BY_ARM') entry.mesh.rotation.y = heldYawRad;
    }

    // Silinen veya sıfırlanan küpleri sahneden temizle
    for (const [id, entry] of meshById.entries()) {
      if (!activeIds.has(id)) {
        group.remove(entry.mesh);
        meshById.delete(id);
      }
    }
  }

  return {
    group,
    syncProducts,
    getCount: () => meshById.size,
  };
}
