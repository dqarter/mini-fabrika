// Simülasyon zamanı ve zamanlayıcı. Sahne, three ve fizik motorundan bağımsızdır.

// Tekrarlanabilir sahte rastgele sayı üreteci (mulberry32)
export function createRng(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  return next;
}

export class Sim {
  constructor({ startIso = '2026-11-09T08:00:00', seed = 1 } = {}) {
    this.time = 0;                       // simülasyon saniyesi
    this.startMs = Date.parse(`${startIso}Z`);   // UTC: saat dilimine bağlı olmasın
    this.rng = createRng(seed);
    this._tasks = [];
    this._systems = [];
    this._seq = 0;
  }

  // Simülasyon saatinden ISO zaman damgası (örn. "2026-11-09T08:00:03.250")
  iso(t = this.time) {
    return new Date(this.startMs + t * 1000).toISOString().replace('Z', '');
  }

  // delay saniye sonra fn çalıştır. İptal için dönen fonksiyon.
  schedule(delay, fn) {
    const task = { t: this.time + Math.max(0, delay), seq: this._seq++, fn, dead: false };
    this._tasks.push(task);
    return () => { task.dead = true; };
  }

  // Her adımda dt ile çağrılacak sistem
  addSystem(fn) { this._systems.push(fn); }

  step(dt) {
    this.time += dt;
    // Vadesi gelen görevler (zaman, sonra sıra numarası)
    for (;;) {
      let idx = -1;
      for (let i = 0; i < this._tasks.length; i++) {
        const t = this._tasks[i];
        if (t.dead || t.t > this.time) continue;
        if (idx < 0 || t.t < this._tasks[idx].t || (t.t === this._tasks[idx].t && t.seq < this._tasks[idx].seq)) idx = i;
      }
      if (idx < 0) break;
      const [task] = this._tasks.splice(idx, 1);
      task.fn();
    }
    this._tasks = this._tasks.filter((t) => !t.dead);
    for (const s of this._systems) s(dt);
  }
}
