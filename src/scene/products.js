import { createProduct } from './product.js';
import { createProductFlow } from './productFlow.js';

// Fizik gövdeleri ile görsel ürün modellerini eşler (mesh senkronu). Mantık productFlow.js'te.
export function createProductManager({ scene, M, physics, sim, isRunning }) {
  const meshes = new Map();   // fizik kaydı -> mesh

  const flow = createProductFlow({
    physics, sim, isRunning,
    onSpawn: (rec, info) => {
      const mesh = createProduct(M, { defective: info.defective });
      scene.add(mesh);
      meshes.set(rec, mesh);
    },
    onRemove: (rec) => {
      scene.remove(meshes.get(rec));
      meshes.delete(rec);
    },
  });

  return {
    ...flow,
    get defectRate() { return flow.defectRate; },
    meshOf: (rec) => meshes.get(rec),
    update() {
      flow.update();
      for (const [rec, mesh] of meshes) {
        const t = rec.body.translation(), q = rec.body.rotation();
        mesh.position.set(t.x, t.y, t.z);
        mesh.quaternion.set(q.x, q.y, q.z, q.w);
      }
    },
  };
}
