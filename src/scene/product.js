import * as THREE from 'three';
import { EPS, PRODUCT } from '../config.js';
import { barcodeTexture } from './materials.js';
import { addMesh, cylinder, plane, rbox } from './parts.js';

let sharedLabel = null;

// Ürün: yuvarlak köşeli enjeksiyon plastik blok, üstte girinti, yanda barkod etiketi.
// Grubun orijini ürünün geometrik merkezidir (y merkez yüksekliği).
export function createProduct(M, { defective = false } = {}) {
  const g = new THREE.Group();
  const [w, h, d] = PRODUCT.size;
  const body = defective ? M.productBad : M.product;
  rbox(g, PRODUCT.size, body, [0, 0, 0], PRODUCT.cornerRadius);
  // üst girinti
  cylinder(g, 'y', PRODUCT.recessRadius, PRODUCT.recessDepth, M.productDark,
    [0, h / 2 - PRODUCT.recessDepth / 2 + EPS, 0], 20, { cast: false });
  // yan etiket (+z yüzü)
  sharedLabel ??= barcodeTexture();
  plane(g, sharedLabel, PRODUCT.labelSize, [0, -h * 0.05, d / 2 + EPS], [0, 0, 0], { roughness: 0.7 });
  if (defective) {                      // hatalı ürün: çizik / çatlak izi
    addMesh(g, new THREE.BoxGeometry(w * 0.7, 0.04, 0.05), M.productDark,
      [0.2, h / 2 + EPS, 0.9], { cast: false }).rotation.y = 0.5;
  }
  g.userData.defective = defective;
  return g;
}
