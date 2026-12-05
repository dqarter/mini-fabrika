import { BELT } from '../config.js';

// Hız sınırlı servo modeli (SG90 vb.). Açılar derece.
export class Servo {
  constructor({ angle = 0, rateDegPerSec, min = -Infinity, max = Infinity }) {
    this.angle = angle;
    this.target = angle;
    this.rate = rateDegPerSec;
    this.min = min;
    this.max = max;
  }

  setTarget(deg) { this.target = Math.min(this.max, Math.max(this.min, deg)); }

  step(dt) {
    const d = this.target - this.angle;
    const m = this.rate * dt;
    this.angle += Math.abs(d) <= m ? d : Math.sign(d) * m;
    return this.angle;
  }

  get settled() { return Math.abs(this.target - this.angle) < 1e-6; }
}

// Bant motoru: PWM hedefine ivmeli yaklaşır. Hız cm/s.
export class BeltMotor {
  constructor({ nominalSpeed = BELT.nominalSpeed, accelTime = BELT.accelTime } = {}) {
    this.nominal = nominalSpeed;
    this.accel = nominalSpeed / accelTime;   // cm/s^2
    this.speed = 0;
    this.target = 0;
  }

  // run: çalışsın mı, factor: nominal hızın oranı (0..1.5)
  command({ run, factor = 1 }) { this.target = run ? this.nominal * factor : 0; }

  step(dt) {
    const d = this.target - this.speed;
    const m = this.accel * dt;
    this.speed += Math.abs(d) <= m ? d : Math.sign(d) * m;
    return this.speed;
  }
}

// Krank-kayar mekanizma: servo açısından kızak pimi konumu (kayma ekseni boyunca, cm). Açı derece.
// a = 0'da krank ucu kayma yönündedir (en ileri konum). cfg: { shaft (mil konumu, kayma ekseninde), radius, rodLength }
export function crankSlider(angleDeg, { shaft, radius, rodLength }) {
  const a = (angleDeg * Math.PI) / 180;
  const s = radius * Math.sin(a);
  return shaft + radius * Math.cos(a) + Math.sqrt(rodLength * rodLength - s * s);
}
