import { describe, expect, it } from 'vitest';
import { ARM_CONFIG, LAYOUT_2A4, MQTT_TOPICS } from '../src/config.js';
import { forwardArmKinematics, solveArmIK } from '../src/core/armIK.js';
import { createArmLogic } from '../src/core/armLogic.js';
import { createEventBus } from '../src/core/eventBus.js';
import { createLineLogic } from '../src/core/lineLogic.js';
import { createPcCoordinator } from '../src/mock/index.js';
import { createMockYolo } from '../src/mock/yolo.js';

function stepSimulation(systems, totalSec, stepSec = 0.05) {
  let elapsed = 0;
  while (elapsed < totalSec - 1e-9) {
    const dt = Math.min(stepSec, totalSec - elapsed);
    for (const sys of systems) sys.update(dt);
    elapsed += dt;
  }
}

describe('Aşama 4: EEZYbotARM MK2 ters kinematik, servo limitleri ve depolama akışı', () => {
  it('alma cebi (-5, 4.6, -8.8) için spesifikasyon 2A.4 açısını (ön kol ~ -67.7°) ve FK=IK tutarlılığını doğrular', () => {
    const pocket = LAYOUT_2A4.pickupPocket.productCenter;
    const target = { x: pocket.x, y: ARM_CONFIG.pocketTcpY, z: pocket.z };
    const ik = solveArmIK(target);

    expect(ik.ok).toBe(true);
    expect(ik.angles.baseDeg).toBeCloseTo(90, 2);
    expect(ik.angles.forearmAbsDeg).toBeCloseTo(-67.7, 1);

    const fk = forwardArmKinematics(ik.angles);
    expect(fk.tcp.x).toBeCloseTo(target.x, 3);
    expect(fk.tcp.y).toBeCloseTo(target.y, 3);
    expect(fk.tcp.z).toBeCloseTo(target.z, 3);
  });

  it('sağlam haznesindeki 4 bırakma noktasının tamamının servo sınırları içinde olduğunu doğrular', () => {
    for (const pt of LAYOUT_2A4.goodBin.dropPoints) {
      const ik = solveArmIK({ x: pt.x, y: ARM_CONFIG.binReleaseTcpY, z: pt.z });
      expect(ik.ok).toBe(true);
    }
  });

  it('ulaşılamayan veya açı limiti dışındaki hedefte kol arıza bildirir', () => {
    const eventBus = createEventBus();
    const armEvents = [];
    eventBus.subscribe(MQTT_TOPICS.STORAGE_STATUS, (m) => armEvents.push(m));

    const arm = createArmLogic({ eventBus, takePocketProduct: () => null });

    // Çok uzak bir nokta: (35, 5, -20)
    eventBus.publish(MQTT_TOPICS.STORAGE_CMD, {
      kol: 'A',
      hedefKoordinat: { x: 35, y: 5, z: -20 },
    });

    expect(arm.getState().state).toBe('FAULT');
    expect(armEvents.at(-1)).toMatchObject({
      kol: 'A',
      durum: 'ariza',
    });
  });

  it('cep IR dolu -> fabrika/depo/komut -> 4 noktaya sırayla bırakma -> fabrika/depo/durum tamam akışını doğrular', () => {
    const eventBus = createEventBus();
    const storageCmds = [];
    const storageStatuses = [];
    eventBus.subscribe(MQTT_TOPICS.STORAGE_CMD, (m) => storageCmds.push(m));
    eventBus.subscribe(MQTT_TOPICS.STORAGE_STATUS, (m) => storageStatuses.push(m));

    const line = createLineLogic({ eventBus });
    const arm = createArmLogic({
      eventBus,
      takePocketProduct: () => line.takePocketProduct(),
    });
    createPcCoordinator({ eventBus });
    const yolo = createMockYolo({ eventBus });
    yolo.setMode('ok');

    // Arka arkaya 4 sağlam ürünü işle ve haznedeki 4 ayrı noktaya dizildiğini doğrula
    for (let i = 0; i < 4; i += 1) {
      line.spawnProduct();
      stepSimulation([yolo, line, arm], 12.0);
    }

    const armState = arm.getState();
    expect(storageCmds).toHaveLength(4);
    expect(armState.storedCount).toBe(4);
    expect(armState.state).toBe('IDLE');

    const dropPoints = LAYOUT_2A4.goodBin.dropPoints;
    armState.products.forEach((placed, idx) => {
      expect(placed.x).toBeCloseTo(dropPoints[idx].x, 3);
      expect(placed.z).toBeCloseTo(dropPoints[idx].z, 3);
      expect(placed.slot).toBe(idx + 1);
    });

    expect(storageStatuses.filter((s) => s.durum === 'tamam')).toHaveLength(4);
  });

  it('ürün tutulamazsa 2 kez yeniden dener; 3. başarısızlıkta arıza bildirir', () => {
    const eventBus = createEventBus();
    const storageStatuses = [];
    eventBus.subscribe(MQTT_TOPICS.STORAGE_STATUS, (m) => storageStatuses.push(m));

    const line = createLineLogic({ eventBus });
    const arm = createArmLogic({
      eventBus,
      takePocketProduct: () => line.takePocketProduct(),
    });
    createPcCoordinator({ eventBus });
    const yolo = createMockYolo({ eventBus });
    yolo.setMode('ok');

    // 3 ardışık kaçırma enjekte et (ilk deneme + 2 yeniden deneme başarısız -> arıza)
    arm.injectGripFailures(3);
    line.spawnProduct();
    stepSimulation([yolo, line, arm], 14.0);

    const retries = storageStatuses.filter((s) => s.durum === 'tekrar_deniyor');
    expect(retries).toHaveLength(2);
    expect(arm.getState().state).toBe('FAULT');
    expect(storageStatuses.at(-1)).toMatchObject({
      kol: 'A',
      durum: 'ariza',
      neden: 'tutma_basarisiz',
    });
  });
});
