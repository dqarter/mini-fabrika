import { ARM, ARM_CTRL, FIRMWARE } from '../config.js';

// PC tarafı kol denetimi: cep IR'ı "dolu" bildirince kola görev verir (fabrika/depo/komut {kol, hedef: 'hazne'}).
// Tutulamadı hatasında birkaç kez yeniden dener; sonra arıza bildirir ve görev vermez.
export class ArmController {
  constructor({ sim, bus }) {
    this.sim = sim; this.bus = bus;
    this.pocketFull = false;
    this.busy = false;
    this.fault = null;
    this.carried = 0;
    this._retries = 0;
    bus.subscribe('fabrika/tampon/durum', ({ durum }) => { this.pocketFull = durum === 'dolu'; this._next(); });
    bus.subscribe('fabrika/depo/durum', (p) => this._onArm(p));
  }

  _next() {
    if (this.busy || this.fault || !this.pocketFull) return;
    this.busy = true;
    this.bus.publish('fabrika/depo/komut', { kaynak: 'pc', kol: ARM.id, hedef: 'hazne' },
      { delay: this.sim.rng.range(...FIRMWARE.mqttLatencyPc) });
  }

  _onArm({ kol, durum, neden }) {
    if (kol !== ARM.id) return;
    if (durum === 'tamam') {
      this.busy = false; this.carried++; this._retries = 0;
      this._next();
    } else if (durum === 'hata') {
      this.busy = false;
      if (neden === 'tutulamadi' && this._retries < ARM_CTRL.retries) {
        this._retries++;
        this.sim.schedule(ARM_CTRL.retryDelay, () => this._next());
      } else {
        this.fault = { kol, neden };
        this.bus.publish('fabrika/depo/durum', { kaynak: 'pc', kol, durum: 'ariza', neden });
      }
    }
  }

  // Panelden arıza sıfırlama
  reset() { this.fault = null; this._retries = 0; this._next(); }
}
