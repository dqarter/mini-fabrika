import { ARM } from '../config.js';

// Robot kol kinematiği (three/Rapier'dan bağımsız). Açılar radyan.
// Kol: yaw (taban dönüşü, Y ekseni), omuz ve dirsek (dönme düzlemi içinde). Tutucu paralel bağla yatay kalır.
// Yerel kurala göre: ileri yön = (cos yaw, 0, -sin yaw) (rig'deki Y dönüşüyle aynı).
const DEG = Math.PI / 180;
export const SHOULDER_H = ARM.base.height + ARM.turntable.height + ARM.shoulderY;   // omuz ekseni yüksekliği
const L1 = ARM.upperLength, L2 = ARM.foreLength, LT = ARM.tcpOffset;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// (radyal, yükseklik) düzleminden dünya noktasına
function toWorld(spec, yaw, r, h) {
  return { x: spec.base[0] + r * Math.cos(yaw), y: h, z: spec.base[1] - r * Math.sin(yaw) };
}

// İleri kinematik: omuz, dirsek, bilek ve tcp (ped merkezi) dünya konumları
export function fk(spec, { yaw, shoulder, elbow }) {
  const a1 = shoulder, a2 = shoulder + elbow;
  const rE = L1 * Math.cos(a1), hE = SHOULDER_H + L1 * Math.sin(a1);
  const rW = rE + L2 * Math.cos(a2), hW = hE + L2 * Math.sin(a2);
  return {
    shoulder: toWorld(spec, yaw, 0, SHOULDER_H),
    elbow: toWorld(spec, yaw, rE, hE),
    wrist: toWorld(spec, yaw, rW, hW),
    tcp: toWorld(spec, yaw, rW + LT, hW),                  // tutucu yatay: bilekten radyal LT ileride
  };
}

// Ters kinematik. target: {x,y,z} tcp. Dönüş: {yaw,shoulder,elbow} ya da {error}
export function ik(spec, target) {
  const ux = target.x - spec.base[0], uz = target.z - spec.base[1];
  const r = Math.hypot(ux, uz);
  const yaw = Math.atan2(-uz, ux);
  const rw = r - LT, hw = target.y - SHOULDER_H;
  const d = Math.hypot(rw, hw);
  if (rw < 1) return { error: 'cok_yakin' };
  if (d > L1 + L2 - 0.05) return { error: 'erisilemez' };
  if (d < Math.abs(L1 - L2) + 0.05) return { error: 'cok_yakin' };
  const elbow = -Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));        // dirsek yukarıda
  const shoulder = Math.atan2(hw, rw) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const lim = ARM.limits;
  if (shoulder < lim.shoulder[0] * DEG || shoulder > lim.shoulder[1] * DEG) return { error: 'omuz_siniri' };
  if (elbow < lim.elbow[0] * DEG || elbow > lim.elbow[1] * DEG) return { error: 'dirsek_siniri' };
  return { yaw, shoulder, elbow };
}

// Açı farkını [-pi, pi] aralığına sar (yaw için kısa yol)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Eklem uzayında koordineli hareket: tüm eklemler aynı anda biter. Quintic profil (başta/sonda ivme 0).
// Zirve hız = 1.875 d/T, zirve ivme = 5.77 d/T^2.
export function planJoint(from, to, motion = ARM.motion) {
  const vmax = motion.vmaxDeg * DEG, amax = motion.amaxDeg * DEG;
  const keys = ['yaw', 'shoulder', 'elbow'];
  const delta = {};
  let T = 0;
  for (const k of keys) {
    delta[k] = k === 'yaw' ? wrap(to[k] - from[k]) : to[k] - from[k];
    const d = Math.abs(delta[k]);
    T = Math.max(T, (1.875 * d) / vmax, Math.sqrt((5.77 * d) / amax));
  }
  T = Math.max(T, 0.05);
  const s = (u) => { const c = clamp(u, 0, 1); return c * c * c * (10 - 15 * c + 6 * c * c); };
  return {
    duration: T,
    at(t) { const k = s(t / T); return { yaw: from.yaw + delta.yaw * k, shoulder: from.shoulder + delta.shoulder * k, elbow: from.elbow + delta.elbow * k }; },
  };
}

// Kartezyen doğrusal hareket: p0 -> p1 arasında IK örnekleri; süre eklem hız sınırından hesaplanır.
// Dönüş: {duration, at(t)} ya da {error}
export function planLinear(spec, p0, p1, motion = ARM.motion, step = 0.4) {
  const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
  const n = Math.max(2, Math.ceil(dist / step));
  const samples = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const q = ik(spec, { x: p0.x + (p1.x - p0.x) * u, y: p0.y + (p1.y - p0.y) * u, z: p0.z + (p1.z - p0.z) * u });
    if (q.error) return { error: q.error, at: u };
    samples.push(q);
  }
  // Her eklemin toplam yolu: süre sınırı
  const vmax = motion.vmaxDeg * DEG, amax = motion.amaxDeg * DEG;
  let T = 0.05;
  for (const k of ['yaw', 'shoulder', 'elbow']) {
    let total = 0;
    for (let i = 1; i < samples.length; i++) total += Math.abs(k === 'yaw' ? wrap(samples[i][k] - samples[i - 1][k]) : samples[i][k] - samples[i - 1][k]);
    T = Math.max(T, (1.875 * total) / vmax, Math.sqrt((5.77 * total) / amax));
  }
  const s = (u) => { const c = clamp(u, 0, 1); return c * c * c * (10 - 15 * c + 6 * c * c); };
  return {
    duration: T,
    at(t) {
      const f = s(t / T) * n, i = Math.min(n - 1, Math.floor(f)), w = f - i;
      const a = samples[i], b = samples[i + 1];
      return { yaw: a.yaw + wrap(b.yaw - a.yaw) * w, shoulder: a.shoulder + (b.shoulder - a.shoulder) * w, elbow: a.elbow + (b.elbow - a.elbow) * w };
    },
  };
}

// --- Çarpışma yardımcıları (test ve planlama doğrulaması için) -------------------------------------
// Nokta-doğru parçası mesafesi ve doğru parçası-kutu mesafesi (örnekleme ile)
function pointBoxDist(p, b) {
  const dx = Math.max(b.x[0] - p.x, 0, p.x - b.x[1]);
  const dy = Math.max(b.y[0] - p.y, 0, p.y - b.y[1]);
  const dz = Math.max(b.z[0] - p.z, 0, p.z - b.z[1]);
  return Math.hypot(dx, dy, dz);
}

// Kolun bağlantı doğruları (omuz-dirsek, dirsek-bilek, bilek-tcp) ve parmak ucu
export function armSegments(spec, angles) {
  const p = fk(spec, angles);
  const tip = { ...p.tcp };
  return [[p.shoulder, p.elbow], [p.elbow, p.wrist], [p.wrist, tip]];
}

// Kolun herhangi bir noktasının kutulara en yakın mesafesi (bağlantı yarıçapı düşülmeden)
export function minClearance(spec, angles, boxes, samplesPerSeg = 24) {
  let best = Infinity, who = null;
  for (const [a, b] of armSegments(spec, angles)) {
    for (let i = 0; i <= samplesPerSeg; i++) {
      const u = i / samplesPerSeg;
      const pt = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
      for (const box of boxes) {
        const d = pointBoxDist(pt, box);
        if (d < best) { best = d; who = box.name ?? null; }
      }
    }
  }
  return { distance: best, box: who };
}
