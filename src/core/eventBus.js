// MQTT benzeri konu tabanlı olay veriyolu. Konu adları gerçek MQTT konularıyla birebir aynıdır
// (ör. fabrika/konveyor/durum). Aynı arayüz gerçek donanımla çalışabilsin diye "+" ve "#" desteklenir.

function matches(pattern, topic) {
  if (pattern === topic) return true;
  const p = pattern.split('/'), t = topic.split('/');
  for (let i = 0; i < p.length; i++) {
    if (p[i] === '#') return true;
    if (i >= t.length) return false;
    if (p[i] !== '+' && p[i] !== t[i]) return false;
  }
  return p.length === t.length;
}

export class EventBus {
  constructor(sim, { historyLimit = 500 } = {}) {
    this.sim = sim;
    this._subs = [];
    this.history = [];
    this.historyLimit = historyLimit;
  }

  subscribe(pattern, fn) {
    const sub = { pattern, fn };
    this._subs.push(sub);
    return () => { this._subs = this._subs.filter((s) => s !== sub); };
  }

  // payload: JSON nesnesi. delay > 0 ise mesaj ağ gecikmesiyle (sim saniyesi) teslim edilir.
  publish(topic, payload = {}, { delay = 0 } = {}) {
    const msg = { topic, payload: { zaman: this.sim.iso(), ...payload }, t: this.sim.time };
    const deliver = () => {
      msg.deliveredAt = this.sim.time;
      this.history.push(msg);
      if (this.history.length > this.historyLimit) this.history.shift();
      for (const s of [...this._subs]) if (matches(s.pattern, topic)) s.fn(msg.payload, topic, msg);
    };
    if (delay > 0) this.sim.schedule(delay, deliver); else deliver();
    return msg;
  }
}
