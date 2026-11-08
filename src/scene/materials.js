import * as THREE from 'three';
import { CONVEYOR, MATERIALS, WORLD } from '../config.js';

// ---- Kanvas yardımcıları ------------------------------------------------
function canvasTexture(w, h, draw, { repeat = null, anisotropy = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

// Tekrarlanabilir sahte rastgele (doku her açılışta aynı olsun)
function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export function woodTexture() {
  return canvasTexture(1024, 512, (g, w, h) => {
    const r = rng(7);
    g.fillStyle = '#c9a979'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = r() * h, a = 0.03 + r() * 0.09;
      g.strokeStyle = r() > 0.5 ? `rgba(110,72,35,${a})` : `rgba(235,205,160,${a})`;
      g.lineWidth = 0.6 + r() * 2.2;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x * 0.012 + i) * (2 + r() * 3));
      g.stroke();
    }
  });
}

export function rackWoodTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    const r = rng(11);
    g.fillStyle = '#b08050'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const y = r() * h;
      g.strokeStyle = `rgba(80,48,20,${0.05 + r() * 0.12})`;
      g.lineWidth = 0.5 + r() * 1.5;
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y); g.stroke();
    }
  });
}

// Bant yüzeyi: lastik doku + enine çıtalar. U yönü bant boyunca (cm başına bir tekrar aralığı)
export function beltTexture(lengthCm, widthCm) {
  const ppc = CONVEYOR.texturePxPerCm;
  const t = canvasTexture(Math.round(lengthCm * ppc), Math.round(widthCm * ppc), (g, w, h) => {
    const r = rng(3);
    g.fillStyle = '#2a2a2c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {            // lastik gren
      g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.07})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1);
    }
    const step = CONVEYOR.cleatSpacing * ppc;
    for (let x = 0; x < w; x += step) {         // çıta çizgileri
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x, 0, 3, h);
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 3, 0, 2, h);
    }
    g.strokeStyle = 'rgba(210,210,210,0.35)'; g.lineWidth = 3;   // kenar dikişi
    g.strokeRect(0, 4, w, h - 8);
  }, { repeat: [1, 1] });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// Bölge zemini: renk, çerçeve, köşe işaretleri ve etiket
export function zoneTexture(zone) {
  const w = Math.round((zone.x[1] - zone.x[0]) * WORLD.pxPerCm);
  const h = Math.round((zone.z[1] - zone.z[0]) * WORLD.pxPerCm);
  return canvasTexture(w, h, (g) => {
    const r = rng(zone.id.length * 13 + w);
    g.fillStyle = zone.color; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) {            // boya dokusu
      g.fillStyle = `rgba(255,255,255,${r() * 0.035})`;
      g.fillRect(r() * w, r() * h, 2 + r() * 6, 1);
    }
    const b = WORLD.zoneBorder * WORLD.pxPerCm;
    g.strokeStyle = zone.ink; g.globalAlpha = 0.85; g.lineWidth = b * 0.4;
    g.strokeRect(b, b, w - 2 * b, h - 2 * b);
    g.globalAlpha = 1;
    g.fillStyle = zone.ink;
    g.font = `bold ${Math.min(h * 0.16, 22)}px Arial`;
    g.textBaseline = 'top';
    g.fillText(zone.label, b * 2.2, b * 2.2);
  });
}

// Küçük etiket (raf numarası, kutu adı vb.)
export function labelTexture(text, { bg = '#f2f2f2', fg = '#111', w = 128, h = 48, font = 'bold 30px Arial' } = {}) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 1);
  });
}

// Ürün yan etiketi: barkod
export function barcodeTexture() {
  return canvasTexture(180, 100, (g, w, h) => {
    const r = rng(5);
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#111';
    let x = 12;
    while (x < w - 12) { const bw = 1 + Math.floor(r() * 4); g.fillRect(x, 12, bw, h - 38); x += bw + 1 + Math.floor(r() * 3); }
    g.font = '14px monospace'; g.textAlign = 'center'; g.fillText('FB-0001', w / 2, h - 8);
  });
}

// OLED ekranı: güncellenebilir kanvas
export function createScreen(w = 256, h = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (lines) => {
    const g = canvas.getContext('2d');
    g.fillStyle = '#02070a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7fe3ff'; g.font = 'bold 16px monospace'; g.textBaseline = 'top';
    lines.forEach((ln, i) => g.fillText(ln, 8, 6 + i * 19));
    tex.needsUpdate = true;
  };
  draw(['FABRIKA MAKETI', 'Guc 0.0 W  27.5 C']);
  return { texture: tex, draw };
}

// ---- Malzeme kütüphanesi ------------------------------------------------
export function createMaterials() {
  const M = {};
  Object.entries(MATERIALS).forEach(([name, p]) => {
    const transparent = p.opacity !== undefined;
    M[name] = new THREE.MeshStandardMaterial({
      color: p.color, roughness: p.roughness, metalness: p.metalness,
      transparent, opacity: transparent ? p.opacity : 1,
      depthWrite: !transparent,
    });
  });
  M.wood.map = woodTexture();
  M.rackWood.map = rackWoodTexture();
  return M;
}

// Yanabilen LED malzemesi (kapalı/açık)
export function createLedMaterial(onColor, offColor) {
  const m = new THREE.MeshStandardMaterial({ color: offColor, roughness: 0.25, emissive: onColor, emissiveIntensity: 0 });
  m.userData.set = (on) => { m.emissiveIntensity = on ? 2.2 : 0; m.color.set(on ? onColor : offColor); };
  return m;
}
