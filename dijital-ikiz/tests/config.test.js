import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ARM_CONFIG,
  BOARD_CONFIG,
  LAYOUT_2A4,
  MQTT_TOPICS,
  ZONES_CONFIG,
} from '../src/config.js';
import { createEventBus } from '../src/core/eventBus.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('Aşama 0: Maket tabanı ve bölge zeminleri (2A.4)', () => {
  it('70 x 40 cm ana taban koordinatlarını doğrular', () => {
    expect(BOARD_CONFIG.width).toBe(70);
    expect(BOARD_CONFIG.depth).toBe(40);
    expect(BOARD_CONFIG.x).toEqual([-35, 35]);
    expect(BOARD_CONFIG.z).toEqual([-20, 20]);
    expect(BOARD_CONFIG.y).toEqual([-1.2, 0]);
  });

  it('üç bölge zeminini spesifikasyon 2A.4 ile eşleştirir', () => {
    expect(ZONES_CONFIG.productionLine.x).toEqual([-30, 22]);
    expect(ZONES_CONFIG.productionLine.z).toEqual([-20, -6.5]);
    expect(ZONES_CONFIG.productionLine.visionX).toEqual([-9, 1]);
    expect(ZONES_CONFIG.robotArm.x).toEqual([-30, 8]);
    expect(ZONES_CONFIG.robotArm.z).toEqual([-6.5, 19]);
    expect(ZONES_CONFIG.controlRoom.x).toEqual([22.5, 35]);
  });
});

describe('Aşama 0: Spesifikasyon 2A.4 yerleşim tablosu (12 satır birebir)', () => {
  it('1. Konveyör (raylar dahil) ölçülerini doğrular', () => {
    const c = LAYOUT_2A4.conveyor;
    expect(c.x).toEqual([-25, 15]);
    expect(c.z).toEqual([-17, -11]);
    expect(c.y).toEqual([0, 3]);
    expect(c.beltZ).toEqual([-16, -12]);
    expect(c.productLineZ).toBe(-14);
    expect(c.beltTopY).toBe(3);
    expect(c.speedCmPerSec).toBe(6);
    expect(c.rollerX).toEqual([-23.8, 13.8]);
  });

  it('2. Bant motoru (redüktörlü) ölçülerini doğrular', () => {
    const m = LAYOUT_2A4.beltMotor;
    expect(m.x).toEqual([12.6, 15]);
    expect(m.z).toEqual([-11, -4.6]);
    expect(m.y).toEqual([0.5, 3]);
    expect(m.rollerAxisX).toBe(13.8);
  });

  it('3. İstasyon noktasını doğrular', () => {
    expect(LAYOUT_2A4.station).toEqual({ x: -5, z: -14 });
  });

  it('4. İstasyon IR20 konumunu doğrular', () => {
    expect(LAYOUT_2A4.stationIr).toEqual({ x: -7.5, z: [-20, -17], y: 4.5 });
  });

  it('5. Sarkaç itici ölçülerini doğrular', () => {
    const p = LAYOUT_2A4.pusher;
    expect(p.x).toEqual([-6.3, 0.2]);
    expect(p.z).toEqual([-19.9, -10.6]);
    expect(p.y).toEqual([0, 19.2]);
    expect(p.pivot).toEqual({ y: 18.2, z: -13.85 });
    expect(p.swingDeg).toBe(11.3);
    expect(p.frontFaceZ).toEqual([-16.5, -10.6]);
  });

  it('6. Alma cebi ölçülerini doğrular', () => {
    const pocket = LAYOUT_2A4.pickupPocket;
    expect(pocket.x).toEqual([-8, -2]);
    expect(pocket.z).toEqual([-11.25, -6.4]);
    expect(pocket.y).toEqual([0, 3.6]);
    expect(pocket.platformTopY).toBe(2.88);
    expect(pocket.backstopZ).toBe(-7.3);
    expect(pocket.productCenter).toEqual({ x: -5, z: -8.8 });
  });

  it('7. Cep IR20 konumunu doğrular', () => {
    expect(LAYOUT_2A4.pocketIr).toMatchObject({ x: -2.5, z: -8.8, y: 3.3 });
  });

  it('8. Webcam direk ve kafa koordinatlarını doğrular', () => {
    const cam = LAYOUT_2A4.webcam;
    expect(cam.x).toEqual([-12.5, -9.5]);
    expect(cam.z).toEqual([-20, -17.3]);
    expect(cam.y).toEqual([0, 17.5]);
    expect(cam.headCenter).toEqual({ x: -10, y: 16.5, z: -18.8 });
  });

  it('9. Bozuk kutusu ölçülerini doğrular', () => {
    const box = LAYOUT_2A4.rejectBox;
    expect(box.x).toEqual([15.5, 21.3]);
    expect(box.z).toEqual([-17.5, -10.5]);
    expect(box.y).toEqual([0, 3.5]);
    expect(box.rampTopY).toBe(2.7);
  });

  it('10. Robot kol tabanı (EEZYbotARM MK2) ve erişim mesafelerini doğrular', () => {
    const arm = LAYOUT_2A4.robotArmBase;
    expect(arm.x).toBe(-5);
    expect(arm.z).toBe(15);
    expect(arm.y).toBe(0);
    expect(arm.baseRadius).toBe(4.5);
    expect(arm.shoulderY).toBe(10);

    const pocketCenter = LAYOUT_2A4.pickupPocket.productCenter;
    const distToPocket = Math.hypot(pocketCenter.x - arm.x, pocketCenter.z - arm.z);
    expect(distToPocket).toBeCloseTo(23.8, 3);

    const binCenter = LAYOUT_2A4.goodBin.center;
    const distToBin = Math.hypot(binCenter.x - arm.x, binCenter.z - arm.z);
    expect(Math.round(distToBin)).toBe(arm.approxDistanceToBinCm);
  });

  it('11. Sağlam haznesi ve 4 bırakma noktasını doğrular', () => {
    const bin = LAYOUT_2A4.goodBin;
    expect(bin.x).toEqual([-26.5, -15.5]);
    expect(bin.z).toEqual([-6.5, 3]);
    expect(bin.y).toEqual([0, 5]);
    expect(bin.center).toEqual({ x: -21, z: -1.75 });
    expect(bin.dropPoints).toHaveLength(4);
    expect(bin.dropPoints).toEqual([
      { x: -23.2, z: -3.75 },
      { x: -18.8, z: -3.75 },
      { x: -23.2, z: 0.25 },
      { x: -18.8, z: 0.25 },
    ]);
  });

  it('12. Kontrol odası ve kapı aralığını doğrular', () => {
    const room = LAYOUT_2A4.controlRoom;
    expect(room.x).toEqual([23, 34.5]);
    expect(room.z).toEqual([-4.6, 17]);
    expect(room.y).toEqual([0, 6.5]);
    expect(room.westDoorZ).toEqual([8, 12]);
  });
});

describe('Aşama 0: Kol kinematik sabitleri, MQTT konuları ve mimari sınırlar', () => {
  it('EEZYbotARM MK2 bağ boylarını ve açı sınırlarını doğrular', () => {
    expect(ARM_CONFIG.mainArmCm).toBe(13.5);
    expect(ARM_CONFIG.forearmCm).toBe(14.71);
    expect(ARM_CONFIG.pocketTcpY).toBe(4.6);
    expect(ARM_CONFIG.limitsDeg.base).toEqual([67.5, 157.5]);
    expect(ARM_CONFIG.limitsDeg.mainArm).toEqual([30, 150]);
    expect(ARM_CONFIG.limitsDeg.forearmAbs).toEqual([-75, 30]);
  });

  it('MQTT konularının Bölüm 10 ile birebir aynı olduğunu doğrular', () => {
    const topics = Object.values(MQTT_TOPICS).sort();
    expect(topics).toEqual([
      'fabrika/besleme/komut',
      'fabrika/depo/durum',
      'fabrika/depo/komut',
      'fabrika/enerji/komut',
      'fabrika/enerji/olcum',
      'fabrika/konveyor/durum',
      'fabrika/konveyor/karar',
      'fabrika/konveyor/komut',
      'fabrika/pres/komut',
      'fabrika/server/sensor',
      'fabrika/tampon/durum',
      'fabrika/yangin/alarm',
    ]);
  });

  it('src/core altında hiçbir dosyada three veya fizik motoru import edilmediğini doğrular', () => {
    const coreDir = path.resolve(__dirname, '../src/core');
    const files = fs.readdirSync(coreDir).filter((f) => f.endsWith('.js'));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const content = fs.readFileSync(path.join(coreDir, file), 'utf8');
      expect(content).not.toMatch(/from\s+['"]three/);
      expect(content).not.toMatch(/import\s*\(\s*['"]three/);
      expect(content).not.toMatch(/rapier/i);
    }
  });

  it('eventBus yayın/abonelik ve geçersiz konu korumasını doğrular', () => {
    const bus = createEventBus();
    const received = [];
    const unsub = bus.subscribe(MQTT_TOPICS.CONVEYOR_STATUS, (msg) => received.push(msg));

    bus.publish(MQTT_TOPICS.CONVEYOR_STATUS, { durum: 'hazir' });
    expect(received).toEqual([{ durum: 'hazir' }]);

    unsub();
    bus.publish(MQTT_TOPICS.CONVEYOR_STATUS, { durum: 'durdu' });
    expect(received).toHaveLength(1);

    expect(() => bus.publish('fabrika/olmayan/konu', {})).toThrow();
  });
});
