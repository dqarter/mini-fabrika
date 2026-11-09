// Raf çerçevesi: merkez, yarı boyutlar ve dönüş. Dönüş Three'nin rotation.y kuralıdır: yerel +x -> (cos r, 0, -sin r),
// yerel +z -> (sin r, 0, cos r). toLocal/toWorld dünya (x,z) ile raf yerel (lx,lz) arasında çevirir.
export function rackFrame(rack) {
  const [cx, cz] = rack.center, [w, d] = rack.size, r = rack.rot ?? 0;
  const c = Math.cos(r), s = Math.sin(r);
  return {
    cx, cz, hw: w / 2, hd: d / 2, rot: r,
    toLocal: (x, z) => ({ lx: (x - cx) * c - (z - cz) * s, lz: (x - cx) * s + (z - cz) * c }),
    toWorld: (lx, lz) => ({ x: cx + lx * c + lz * s, z: cz - lx * s + lz * c }),
  };
}

// Eğimli plaka geometrisi (fizik ve görsel aynı hesabı kullanır). three/Rapier'a bağlı değildir.
// spec: { x:[a,b], z:[a,b], topY, bottomY }. axis 'x': x boyunca iner, 'z': z boyunca iner.
// Üst yüzey (başlangıç, topY) -> (bitiş, bottomY) doğrusundan geçer.
// Dönüş: { pos:{x,y,z}, quat:{x,y,z,w}, size:[boyX, boyY, boyZ] (kutunun dünya eksenlerindeki ölçüleri, döndürmeden önce) }
export function chuteTransform({ x, z, topY, bottomY }, axis, thickness = 0.4) {
  const [a0, a1] = axis === 'x' ? x : z;
  const [w0, w1] = axis === 'x' ? z : x;
  const run = a1 - a0, drop = topY - bottomY;
  const len = Math.hypot(run, drop);
  const ang = Math.atan2(drop, run);                      // iniş açısı (pozitif)
  const na = Math.sin(ang), ny = Math.cos(ang);           // yukarı normal bileşenleri (eksen, y)
  const ca = (a0 + a1) / 2 - na * (thickness / 2);
  const cy = (topY + bottomY) / 2 - ny * (thickness / 2);
  const wc = (w0 + w1) / 2, width = w1 - w0;
  if (axis === 'x') {
    return { pos: { x: ca, y: cy, z: wc }, quat: { x: 0, y: 0, z: Math.sin(-ang / 2), w: Math.cos(-ang / 2) },
      size: [len, thickness, width], angle: ang };
  }
  return { pos: { x: wc, y: cy, z: ca }, quat: { x: Math.sin(ang / 2), y: 0, z: 0, w: Math.cos(ang / 2) },
    size: [width, thickness, len], angle: ang };
}
