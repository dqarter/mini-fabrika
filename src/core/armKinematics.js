import { ARM } from '../config.js';

// Robot kol kinematiği (three/Rapier'dan bağımsız). Açılar radyan.
// Kol: yaw (taban dönüşü, Y ekseni), omuz ve dirsek (dönme düzlemi içinde). Tutucu paralel bağla yatay kalır.
// Yerel kurala göre: ileri yön = (cos yaw, 0, -sin yaw) (rig'deki Y dönüşüyle aynı).
// elbow ön kolun ana kola göre açısıdır; ön kolun mutlak açısı shoulder + elbow (MK2'de dirsek servosu bunu sürer).
const DEG = Math.PI / 180;
export const SHOULDER_H = ARM.baseBody.height + ARM.turntable.height + ARM.shoulderY;   // omuz ekseni yüksekliği
const L1 = ARM.upperLength, L2 = ARM.foreLength, LT = ARM.tcpOffset;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const [BX, BZ] = ARM.base;

// (radyal, yükseklik) düzleminden dünya noktasına
function toWorld(yaw, r, h) {
  return { x: BX + r * Math.cos(yaw), y: h, z: BZ - r * Math.sin(yaw) };
}

// İleri kinematik: omuz, dirsek, bilek ve tcp (ped merkezi) dünya konumları
export function fk({ yaw, shoulder, elbow }) {
  const a1 = shoulder, a2 = shoulder + elbow;
  const rE = L1 * Math.cos(a1), hE = SHOULDER_H + L1 * Math.sin(a1);
  const rW = rE + L2 * Math.cos(a2), hW = hE + L2 * Math.sin(a2);
  return {
    shoulder: toWorld(yaw, 0, SHOULDER_H),
    elbow: toWorld(yaw, rE, hE),
    wrist: toWorld(yaw, rW, hW),
    tcp: toWorld(yaw, rW + LT, hW),                  // tutucu yatay: bilekten radyal LT ileride
  };
}

// Eklem sınırları içinde mi; değilse hata kodu
export function limitError({ yaw, shoulder, elbow }) {
  const lim = ARM.limits;
  if (yaw < lim.yaw[0] * DEG || yaw > lim.yaw[1] * DEG) return 'taban_siniri';
  if (shoulder < lim.shoulder[0] * DEG || shoulder > lim.shoulder[1] * DEG) return 'omuz_siniri';
  const fore = shoulder + elbow;
  if (fore < lim.forearm[0] * DEG || fore > lim.forearm[1] * DEG) return 'dirsek_siniri';
  return null;
}

// Ters kinematik. target: {x,y,z} tcp. Dönüş: {yaw,shoulder,elbow} ya da {error}
export function ik(target) {
  const ux = target.x - BX, uz = target.z - BZ;
  const r = Math.hypot(ux, uz);
  const yaw = Math.atan2(-uz, ux);
  const rw = r - LT, hw = target.y - SHOULDER_H;
  const d = Math.hypot(rw, hw);
  if (rw < 1) return { error: 'cok_yakin' };
  if (d > L1 + L2 - 0.05) return { error: 'erisilemez' };
  if (d < Math.abs(L1 - L2) + 0.05) return { error: 'cok_yakin' };
  const elbow = -Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));        // dirsek yukarıda
  const shoulder = Math.atan2(hw, rw) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const q = { yaw, shoulder, elbow };
  const err = limitError(q);
  return err ? { error: err } : q;
}

// Eklem uzayında koordineli hareket: tüm eklemler aynı anda biter. Quintic profil (başta/sonda ivme 0).
// Zirve hız = 1.875 d/T, zirve ivme = 5.77 d/T^2. Taban 90 derece döndüğü için yaw sarılmaz.
const KEYS = ['yaw', 'shoulder', 'elbow'];
const s5 = (u) => { const c = clamp(u, 0, 1); return c * c * c * (10 - 15 * c + 6 * c * c); };
function durationFor(dist, motion) {
  const vmax = motion.vmaxDeg * DEG, amax = motion.amaxDeg * DEG;
  return Math.max((1.875 * dist) / vmax, Math.sqrt((5.77 * dist) / amax));
}

export function planJoint(from, to, motion = ARM.motion) {
  let T = 0.05;
  for (const k of KEYS) T = Math.max(T, durationFor(Math.abs(to[k] - from[k]), motion));
  return {
    duration: T,
    at(t) { const k = s5(t / T); return { yaw: from.yaw + (to.yaw - from.yaw) * k, shoulder: from.shoulder + (to.shoulder - from.shoulder) * k, elbow: from.elbow + (to.elbow - from.elbow) * k }; },
  };
}

// Kartezyen doğrusal hareket: p0 -> p1 arasında IK örnekleri; süre eklem hız sınırından hesaplanır.
// Dönüş: {duration, at(t)} ya da {error}
export function planLinear(p0, p1, motion = ARM.motion, step = 0.4) {
  const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
  const n = Math.max(2, Math.ceil(dist / step));
  const samples = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const q = ik({ x: p0.x + (p1.x - p0.x) * u, y: p0.y + (p1.y - p0.y) * u, z: p0.z + (p1.z - p0.z) * u });
    if (q.error) return { error: q.error, at: u };
    samples.push(q);
  }
  let T = 0.05;
  for (const k of KEYS) {
    let total = 0;
    for (let i = 1; i < samples.length; i++) total += Math.abs(samples[i][k] - samples[i - 1][k]);
    T = Math.max(T, durationFor(total, motion));
  }
  return {
    duration: T,
    at(t) {
      const f = s5(t / T) * n, i = Math.min(n - 1, Math.floor(f)), w = f - i;
      const a = samples[i], b = samples[i + 1];
      return { yaw: a.yaw + (b.yaw - a.yaw) * w, shoulder: a.shoulder + (b.shoulder - a.shoulder) * w, elbow: a.elbow + (b.elbow - a.elbow) * w };
    },
  };
}

// Kolun bağlantı doğruları (omuz-dirsek, dirsek-bilek, bilek-tcp): çarpışma testleri için
export function armSegments(angles) {
  const p = fk(angles);
  return [[p.shoulder, p.elbow], [p.elbow, p.wrist], [p.wrist, p.tcp]];
}

