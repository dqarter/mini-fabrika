import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD_CONFIG, LAYOUT_2A4 } from '../src/config.js';
import { buildFactoryScene } from '../src/scene/factoryScene.js';

function getWorldBox(object3d) {
  object3d.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(object3d);
}

describe('Aşama 1: Statik 3D sahne bileşenlerinin 2A.4 koordinat doğrulaması', () => {
  it('tüm zorunlu Aşama 1 bileşenlerini sahne ağacında barındırır', () => {
    const { root, parts } = buildFactoryScene();
    root.updateMatrixWorld(true);

    expect(parts.board).toBeDefined();
    expect(parts.conveyor).toBeDefined();
    expect(parts.beltMotor).toBeDefined();
    expect(parts.stationMarker).toBeDefined();
    expect(parts.stationIr).toBeDefined();
    expect(parts.pusher).toBeDefined();
    expect(parts.pickupPocket).toBeDefined();
    expect(parts.pocketIr).toBeDefined();
    expect(parts.webcam).toBeDefined();
    expect(parts.rejectBox).toBeDefined();
    expect(parts.goodBin).toBeDefined();
    expect(parts.robotArmBase).toBeDefined();
    expect(parts.controlRoom).toBeDefined();
  });

  it('70 x 40 cm taban sınırlarını doğrular', () => {
    const { parts } = buildFactoryScene();
    const box = getWorldBox(parts.board);

    expect(box.min.x).toBeCloseTo(BOARD_CONFIG.x[0], 2);
    expect(box.max.x).toBeCloseTo(BOARD_CONFIG.x[1], 2);
    expect(box.min.z).toBeCloseTo(BOARD_CONFIG.z[0], 2);
    expect(box.max.z).toBeCloseTo(BOARD_CONFIG.z[1], 2);
    expect(box.min.y).toBeCloseTo(BOARD_CONFIG.y[0], 2);
  });

  it('konveyör ve redüktörlü bant motoru zarfını 2A.4 ile doğrular', () => {
    const { parts } = buildFactoryScene();
    const convBox = getWorldBox(parts.conveyor);
    const c = LAYOUT_2A4.conveyor;

    expect(convBox.min.x).toBeCloseTo(c.x[0], 2);
    expect(convBox.max.x).toBeCloseTo(c.x[1], 2);
    expect(convBox.min.z).toBeCloseTo(c.z[0], 2);
    expect(convBox.max.z).toBeCloseTo(c.z[1], 2);
    expect(convBox.min.y).toBeCloseTo(c.y[0], 2);
    expect(convBox.max.y).toBeCloseTo(c.beltTopY, 2);

    const motorBox = getWorldBox(parts.beltMotor);
    const m = LAYOUT_2A4.beltMotor;
    expect(motorBox.min.x).toBeCloseTo(m.x[0], 2);
    expect(motorBox.max.x).toBeCloseTo(m.x[1], 2);
    expect(motorBox.min.z).toBeCloseTo(m.z[0], 2);
    expect(motorBox.max.z).toBeCloseTo(m.z[1], 2);
    expect(motorBox.min.y).toBeCloseTo(m.y[0], 2);
    expect(motorBox.max.y).toBeCloseTo(m.y[1], 2);
  });

  it('istasyon IR20 direği, alma cebi ve itici kursunu (-16.2 -> -10.6) doğrular', () => {
    const { parts } = buildFactoryScene();

    const irBox = getWorldBox(parts.stationIr);
    expect(irBox.min.y).toBeCloseTo(LAYOUT_2A4.stationIr.post.y[0], 2);
    expect(irBox.max.y).toBeCloseTo(LAYOUT_2A4.stationIr.post.y[1], 2);

    const pocketBox = getWorldBox(parts.pickupPocket);
    const p = LAYOUT_2A4.pickupPocket;
    expect(pocketBox.min.x).toBeCloseTo(p.x[0], 2);
    expect(pocketBox.max.x).toBeCloseTo(p.x[1], 2);
    expect(pocketBox.min.z).toBeCloseTo(p.z[0], 2);
    expect(pocketBox.max.z).toBeCloseTo(p.z[1], 2);
    expect(pocketBox.min.y).toBeCloseTo(p.y[0], 2);
    expect(pocketBox.max.y).toBeCloseTo(p.y[1], 2);

    // İtici dinlenme konumunda kürek ön yüzü z = -16.2, tam itmede z = -10.6
    const pusherRestBox = getWorldBox(parts.pusher);
    expect(pusherRestBox.max.z).toBeCloseTo(LAYOUT_2A4.pusher.frontFaceZ[0], 2);

    parts.setPusherStroke(1);
    const pusherExtendedBox = getWorldBox(parts.pusher);
    expect(pusherExtendedBox.max.z).toBeCloseTo(LAYOUT_2A4.pusher.frontFaceZ[1], 2);
  });

  it('bozuk kutusu ve sağlam haznesi sınırlarını doğrular', () => {
    const { parts } = buildFactoryScene();

    const rejectBox = getWorldBox(parts.rejectBox);
    const r = LAYOUT_2A4.rejectBox;
    expect(rejectBox.min.x).toBeCloseTo(r.x[0], 2);
    expect(rejectBox.max.x).toBeCloseTo(r.x[1], 2);
    expect(rejectBox.min.z).toBeCloseTo(r.z[0], 2);
    expect(rejectBox.max.z).toBeCloseTo(r.z[1], 2);
    expect(rejectBox.max.y).toBeCloseTo(r.y[1], 2);

    const goodBox = getWorldBox(parts.goodBin);
    const g = LAYOUT_2A4.goodBin;
    expect(goodBox.min.x).toBeCloseTo(g.x[0], 2);
    expect(goodBox.max.x).toBeCloseTo(g.x[1], 2);
    expect(goodBox.min.z).toBeCloseTo(g.z[0], 2);
    expect(goodBox.max.z).toBeCloseTo(g.z[1], 2);
    expect(goodBox.max.y).toBeCloseTo(g.y[1], 2);
  });

  it('EEZYbotARM MK2 taban merkezini (-5, 0, 15) ve omuz mafsalını (y = 10) doğrular', () => {
    const { root, parts } = buildFactoryScene();
    root.updateMatrixWorld(true);

    const armBox = getWorldBox(parts.robotArmBase);
    const b = LAYOUT_2A4.robotArmBase;
    expect(armBox.min.x).toBeCloseTo(b.x - b.baseRadius, 1);
    expect(armBox.max.x).toBeCloseTo(b.x + b.baseRadius, 1);
    expect(armBox.min.z).toBeCloseTo(b.z - b.baseRadius, 1);
    expect(armBox.max.z).toBeCloseTo(b.z + b.baseRadius, 1);

    const shoulderPos = new THREE.Vector3();
    parts.armShoulderPivot.getWorldPosition(shoulderPos);
    expect(shoulderPos.x).toBeCloseTo(b.x, 3);
    expect(shoulderPos.y).toBeCloseTo(b.shoulderY, 3);
    expect(shoulderPos.z).toBeCloseTo(b.z, 3);
  });

  it('kontrol odası duvarlarını ve batı kapısı menteşe konumunu (z = 8) doğrular', () => {
    const { root, parts } = buildFactoryScene();
    root.updateMatrixWorld(true);

    const roomBox = getWorldBox(parts.controlRoom);
    const cr = LAYOUT_2A4.controlRoom;
    expect(roomBox.min.x).toBeCloseTo(cr.x[0], 2);
    expect(roomBox.max.x).toBeCloseTo(cr.x[1], 2);
    expect(roomBox.min.z).toBeCloseTo(cr.z[0], 2);
    expect(roomBox.max.z).toBeCloseTo(cr.z[1], 2);
    expect(roomBox.min.y).toBeCloseTo(cr.y[0], 2);

    const doorPos = new THREE.Vector3();
    parts.roomDoorPivot.getWorldPosition(doorPos);
    expect(doorPos.z).toBeCloseTo(cr.westDoorZ[0], 3);
  });
});
