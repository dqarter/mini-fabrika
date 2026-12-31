// Kendi SVG grafikleri: canlı ölçüm alanı, saatlik üretim sütunları, yay gösterge.
import { sayi, saat } from './metin.js';
const NS = 'http://www.w3.org/2000/svg';
const s = (ad, oz = {}, ...c) => {
  const e = document.createElementNS(NS, ad);
  for (const k in oz) e.setAttribute(k, oz[k]);
  e.append(...c); return e;
};
let kimlik = 0;

function adim(aralik, n) {
  const ham = aralik / n, us = 10 ** Math.floor(Math.log10(ham)), o = ham / us;
  return (o <= 1 ? 1 : o <= 2 ? 2 : o <= 5 ? 5 : 10) * us;
}

/** Tek yönlü kübik eğri: veri noktalarının dışına taşmaz. */
function egri(p) {
  if (p.length < 3) return p.map((q, i) => (i ? 'L' : 'M') + q[0] + ' ' + q[1]).join('');
  const n = p.length, dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0] || 1e-6; m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 2 * m[i - 1] * m[i] / (m[i - 1] + m[i]);
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${(p[i][0] + h).toFixed(1)} ${(p[i][1] + t[i] * h).toFixed(1)} ${(p[i + 1][0] - h).toFixed(1)} ${(p[i + 1][1] - t[i + 1] * h).toFixed(1)} ${p[i + 1][0].toFixed(1)} ${p[i + 1][1].toFixed(1)}`;
  }
  return d;
}

class Grafik {
  constructor(kap) {
    this.kap = kap; this.veri = null;
    new ResizeObserver(() => this.ciz()).observe(kap);
    this.ipucu = document.createElement('div'); this.ipucu.className = 'ipucu'; this.ipucu.hidden = true;
    kap.addEventListener('pointermove', e => this.uzerinde(e.clientX - kap.getBoundingClientRect().left));
    kap.addEventListener('pointerleave', () => this.ayril());
  }
  goster(veri) { this.veri = veri; this.ciz(); }
  bos(metin) {
    const b = document.createElement('div'); b.className = 'bos'; b.textContent = metin;
    this.kap.replaceChildren(b);
  }
  ayril() { this.ipucu.hidden = true; if (this.imlec) this.imlec.style.display = 'none'; }
  ipucuYaz(x, y, ust, ...satir) {
    const b = document.createElement('b'); b.textContent = ust;
    this.ipucu.replaceChildren(b, ...satir.flatMap((t, i) => i ? [document.createElement('br'), t] : [t]));
    this.ipucu.hidden = false;
    const yari = this.ipucu.offsetWidth / 2;
    this.ipucu.style.left = Math.min(this.G - yari, Math.max(yari, x)) + 'px';
    this.ipucu.style.top = Math.max(this.ipucu.offsetHeight + 4, y) + 'px';
  }
}

export class AlanGrafik extends Grafik {
  // veri: {noktalar:[[iso,deger]], dakika, birim, ad, basamak, enAz, simdi}
  ciz() {
    const v = this.veri, G = this.G = this.kap.clientWidth, Y = this.kap.clientHeight;
    if (!v || !G) return;
    const p = v.noktalar.map(([t, d]) => [Date.parse(t), d]).filter(q => isFinite(q[0]) && typeof q[1] === 'number');
    this.p = [];
    if (!p.length) return this.bos(`Son ${v.dakika} dakikada ${v.ad.toLocaleLowerCase('tr')} ölçümü yok.`);
    const son = Math.max(v.simdi, p.at(-1)[0]), ilk = Math.min(son - v.dakika * 6e4, p[0][0]);
    let alt = Math.min(...p.map(q => q[1])), ust = Math.max(...p.map(q => q[1]));
    if (v.sifirdan) alt = Math.min(0, alt);
    const eksik = v.enAz - (ust - alt);
    if (eksik > 0) { alt -= eksik / 2; ust += eksik / 2; if (alt < 0) { ust -= alt; alt = 0; } }
    const a = adim(ust - alt, 4); alt = Math.floor(alt / a + 1e-9) * a; ust = Math.ceil(ust / a - 1e-9) * a;
    const bas = Math.max(0, -Math.floor(Math.log10(a) + 1e-9));
    const sol = 46, sag = G - 8, tepe = 10, dip = Y - 26;
    const X = t => sol + (t - ilk) / (son - ilk) * (sag - sol), F = d => dip - (d - alt) / (ust - alt) * (dip - tepe);
    const id = 'dolgu' + (this.id ??= ++kimlik);
    const svg = s('svg', { role: 'img', viewBox: `0 0 ${G} ${Y}`,
      'aria-label': `${v.ad}, son ${v.dakika} dakika. Son değer ${sayi(p.at(-1)[1], v.basamak)} ${v.birim}, en düşük ${sayi(Math.min(...p.map(q => q[1])), v.basamak)}, en yüksek ${sayi(Math.max(...p.map(q => q[1])), v.basamak)}.` },
      s('defs', {}, s('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 },
        s('stop', { offset: 0, 'stop-color': '#0a78ff', 'stop-opacity': .95 }), s('stop', { offset: 1, 'stop-color': '#0a4fd0', 'stop-opacity': .08 }))));
    for (let d = alt; d <= ust + a / 2; d += a)
      svg.append(s('line', { class: 'klavuz', x1: sol, x2: sag, y1: F(d), y2: F(d) }), s('text', { x: sol - 9, y: F(d) + 4, 'text-anchor': 'end' }, sayi(d, bas)));
    const n = G < 480 ? 3 : 6;
    for (let i = 0; i <= n; i++) {
      const t = ilk + (son - ilk) * i / n;
      svg.append(s('text', { x: X(t), y: Y - 5, 'text-anchor': i === 0 ? 'start' : i === n ? 'end' : 'middle' }, saat(t, false)));
    }
    // Veri kesintisinde çizgi birleştirilmez.
    const ara = p.slice(1).map((q, i) => q[0] - p[i][0]).sort((x, y) => x - y);
    const kopma = Math.max(3e4, (ara[ara.length >> 1] || 0) * 4);
    const parca = [[]];
    p.forEach((q, i) => { if (i && q[0] - p[i - 1][0] > kopma) parca.push([]); parca.at(-1).push([X(q[0]), F(q[1])]); });
    for (const k of parca) {
      if (k.length === 1) { svg.append(s('circle', { cx: k[0][0], cy: k[0][1], r: 3, fill: '#3f9dff' })); continue; }
      const d = egri(k);
      svg.append(s('path', { d: `${d}L${k.at(-1)[0]} ${dip}L${k[0][0]} ${dip}Z`, fill: `url(#${id})` }), s('path', { d, class: 'cizgi' }));
    }
    this.imlec = s('g', { style: 'display:none' }, s('line', { y1: tepe, y2: dip, stroke: '#fff', 'stroke-opacity': .6 }), s('circle', { r: 5, fill: '#fff', stroke: '#0a78ff', 'stroke-width': 2 }));
    svg.append(this.imlec);
    this.p = p.map(q => [X(q[0]), F(q[1]), q]);
    this.ipucu.hidden = true;
    this.kap.replaceChildren(svg, this.ipucu);
  }
  uzerinde(x) {
    if (!this.p?.length) return;
    const q = this.p.reduce((a, b) => Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a);
    this.imlec.style.display = '';
    this.imlec.firstChild.setAttribute('x1', q[0]); this.imlec.firstChild.setAttribute('x2', q[0]);
    this.imlec.lastChild.setAttribute('cx', q[0]); this.imlec.lastChild.setAttribute('cy', q[1]);
    this.ipucuYaz(q[0], q[1] - 6, `${sayi(q[2][1], this.veri.basamak)} ${this.veri.birim}`, saat(q[2][0]));
  }
}

export class SutunGrafik extends Grafik {
  // veri: [{saat, ok, hatali}]
  ciz() {
    const v = this.veri, G = this.G = this.kap.clientWidth, Y = this.kap.clientHeight;
    this.p = [];
    if (!v || !G) return;
    if (!v.some(d => d.ok + d.hatali)) return this.bos('Son 12 saatte denetlenen ürün yok.');
    const enCok = Math.max(...v.map(d => d.ok + d.hatali)), a = Math.max(1, adim(enCok, 4)), ust = Math.ceil(enCok / a) * a;
    const sol = 34, sag = G - 4, tepe = 10, dip = Y - 24, F = d => dip - d / ust * (dip - tepe), gen = (sag - sol) / v.length, w = 7;
    const svg = s('svg', { role: 'img', viewBox: `0 0 ${G} ${Y}`, 'aria-label': 'Saatlik üretim. ' + v.filter(d => d.ok + d.hatali).map(d => `${d.saat}: ${d.ok} sağlam, ${d.hatali} hatalı`).join('; ') });
    for (let d = 0; d <= ust; d += a) svg.append(s('text', { x: 18, y: F(d) + 4, 'text-anchor': 'end' }, sayi(d)));
    const atla = Math.ceil(46 / gen);
    v.forEach((d, i) => {
      const x = sol + gen * (i + .5);
      if (d.ok) svg.append(s('rect', { x: x - w / 2, y: F(d.ok), width: w, height: dip - F(d.ok), rx: 3, fill: '#fff' }));
      if (d.hatali) svg.append(s('rect', { x: x - w / 2, y: F(d.ok + d.hatali), width: w, height: Math.max(2, F(d.ok) - F(d.ok + d.hatali) - (d.ok ? 2 : 0)), rx: 3, fill: '#ff5d6c' }));
      if ((v.length - 1 - i) % atla === 0) svg.append(s('text', { x, y: Y - 4, 'text-anchor': 'middle' }, d.saat));
      this.p.push([x, F(d.ok + d.hatali), d]);
    });
    this.ipucu.hidden = true;
    this.kap.replaceChildren(svg, this.ipucu);
  }
  uzerinde(x) {
    if (!this.p?.length) return;
    const q = this.p.reduce((a, b) => Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a);
    this.ipucuYaz(q[0], q[1] - 4, q[2].saat, `${q[2].ok} sağlam`, `${q[2].hatali} hatalı`);
  }
}

/** Yay göstergesini 0-1 arası oranla doldurur; null ise boş bırakır. */
export function yay(yol, oran) {
  const o = typeof oran === 'number' ? Math.min(1, Math.max(0, oran)) : 0;
  yol.setAttribute('pathLength', 100);
  yol.style.strokeDasharray = '100 200';
  yol.style.strokeDashoffset = 100 - o * 100;
  yol.style.visibility = o > 0 ? 'visible' : 'hidden';
}
