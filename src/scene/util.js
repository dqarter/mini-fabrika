import * as THREE from 'three';

export const mat = (color) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1 });

// Config kutusu ({x:[a,b], z:[a,b], y:[a,b], color}) -> Mesh
export function box(parent, { x, z, y, color }) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(x[1] - x[0], y[1] - y[0], z[1] - z[0]),
    mat(color),
  );
  m.position.set((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Silindir: merkez x,z, yarıçap, yükseklik, alt y
export function cyl(parent, { x, z, radius, height, y0, color }, segments = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), mat(color));
  m.position.set(x, y0 + height / 2, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
