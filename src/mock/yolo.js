import { INSPECTION as I } from '../config.js';

// Sahte YOLOv8: kamera karesini yakalar, çıkarım süresi bekler, sonucu üretir.
// camera.snapshot() -> { id, defective } | null   (kamera noktasındaki ürün)
// Model, gerçek durumu `accuracy` olasılığıyla doğru görür; yanılırsa güven skoru düşüktür.
export class YoloMock {
  constructor({ sim, camera }) {
    this.sim = sim; this.camera = camera;
    this.accuracy = I.accuracy;
  }

  // cb({ sonuc, guven, urun_id, gercek }) çağrılır
  inspect(cb, attempt = 0) {
    this.sim.schedule(I.captureTime, () => {
      const snap = this.camera.snapshot();
      if (!snap) {
        if (attempt < I.retries) { this.sim.schedule(I.retryDelay, () => this.inspect(cb, attempt + 1)); return; }
        cb({ sonuc: I.labels.bad, guven: 0, urun_id: null, gercek: null });   // görüntü yok: güvenli taraf
        return;
      }
      this.sim.schedule(this.sim.rng.range(...I.inferenceTime), () => {
        const truth = snap.defective ? I.labels.bad : I.labels.ok;
        const correct = this.sim.rng() < this.accuracy;
        const sonuc = correct ? truth : (truth === I.labels.ok ? I.labels.bad : I.labels.ok);
        const guven = +this.sim.rng.range(...(correct ? I.confidence.correct : I.confidence.wrong)).toFixed(3);
        cb({ sonuc, guven, urun_id: snap.id, gercek: truth });
      });
    });
  }
}
