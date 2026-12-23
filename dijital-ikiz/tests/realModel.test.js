import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { ARM_CONFIG, BOARD_CONFIG, LAYOUT_2A4, REAL_ARM_CONFIG, toSceneZ } from '../src/config.js';
import { solveArmIK } from '../src/core/armIK.js';
import { realArmTip, solveRealArmPose } from '../src/core/armRetarget.js';
import { buildFactoryScene } from '../src/scene/factoryScene.js';
import { parseMaketModel } from '../src/scene/maketModel.js';

const GLB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/models/maket.glb');
let parts;
let root;

function boxOf(object) {
  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(object, true);
}

function worldPos(object) {
  root.updateMatrixWorld(true);
  return object.getWorldPosition(new THREE.Vector3());
}

/** Spesifikasyon z aralığı sahnede ters çevrilir. Parçaların vida kulakları zarftan taşabilir (`slack`). */
function expectInside(box, spec, slack) {
  const z = spec.z.map(toSceneZ).sort((a, b) => a - b);
  for (const [lo, hi, range] of [
    [box.min.x, box.max.x, spec.x],
    [box.min.z, box.max.z, z],
  ]) {
    expect(lo).toBeGreaterThan(range[0] - slack);
    expect(lo).toBeLessThan(range[0] + 0.3);
    expect(hi).toBeLessThan(range[1] + slack);
    expect(hi).toBeGreaterThan(range[1] - 0.3);
  }
}

beforeAll(async () => {
  const file = fs.readFileSync(GLB);
  const model = await parseMaketModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
  ({ root, parts } = buildFactoryScene(model));
});

describe('Gerçek maket modeli: yerleşim', () => {
  it('levha 70 x 40 cm ve merkezde', () => {
    const box = boxOf(parts.board);
    expect(box.min.x).toBeCloseTo(BOARD_CONFIG.x[0], 1);
    expect(box.max.x).toBeCloseTo(BOARD_CONFIG.x[1], 1);
    expect(box.min.z).toBeCloseTo(BOARD_CONFIG.z[0], 1);
    expect(box.max.z).toBeCloseTo(BOARD_CONFIG.z[1], 1);
  });

  it('cep, hazne, bozuk kutusu, oda ve kaynak 2A.4 konumlarında', () => {
    expectInside(boxOf(parts.goodBin), LAYOUT_2A4.goodBin, 1.3);
    expectInside(boxOf(parts.rejectBox), LAYOUT_2A4.rejectBox, 1.3);
    expectInside(boxOf(parts.powerSupply), LAYOUT_2A4.powerSupply, 1.9);
    const room = boxOf(parts.controlRoom);
    expect(room.min.z).toBeCloseTo(-17, 1);
    expect(room.max.z).toBeCloseTo(4.6, 1);
    const pocket = boxOf(parts.pickupPocket);
    expect(pocket.max.y).toBeCloseTo(LAYOUT_2A4.pickupPocket.y[1], 1);
  });

  it('bant izleyiciye yakın, kol arkada (basılan parçaların yönü)', () => {
    expect(boxOf(parts.conveyor).getCenter(new THREE.Vector3()).z).toBeGreaterThan(10);
    expect(worldPos(parts.arm.yaw).z).toBeCloseTo(toSceneZ(LAYOUT_2A4.robotArmBase.z), 1);
    expect(worldPos(parts.arm.yaw).x).toBeCloseTo(LAYOUT_2A4.robotArmBase.x, 1);
  });
});

describe('Gerçek maket modeli: hareket', () => {
  it('itici küreğinin ön yüzü çekirdekteki kursla aynı yerde (±2 mm)', () => {
    for (const [progress, specZ] of [
      [0, LAYOUT_2A4.pusher.frontFaceZ[0]],
      [1, LAYOUT_2A4.pusher.frontFaceZ[1]],
    ]) {
      parts.setPusherStroke(progress);
      // Kürek kolun alt ucundadır; ön yüzü sahnede en küçük z
      const box = new THREE.Box3();
      const v = new THREE.Vector3();
      root.updateMatrixWorld(true);
      parts.pusherLever.traverse((o) => {
        if (!o.isMesh) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 1) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (v.y < 5) box.expandByPoint(v);
        }
      });
      expect(Math.abs(box.min.z - toSceneZ(specZ))).toBeLessThan(0.2);
    }
    parts.setPusherStroke(0);
  });

  it('kolun bütün görev noktaları gerçek kolun sınırları içinde ve uç nokta tutuyor', () => {
    const pocket = LAYOUT_2A4.pickupPocket.productCenter;
    const base = LAYOUT_2A4.robotArmBase;
    const targets = [
      ...[ARM_CONFIG.pocketTcpY, ARM_CONFIG.gripRetryLiftTcpY, ARM_CONFIG.carryHoverTcpY].map((y) => ({ ...pocket, y })),
      ...LAYOUT_2A4.goodBin.dropPoints.flatMap((p) =>
        [ARM_CONFIG.binReleaseTcpY, ARM_CONFIG.carryHoverTcpY].map((y) => ({ ...p, y })),
      ),
    ];
    for (const target of targets) {
      const ik = solveArmIK(target);
      expect(ik.ok).toBe(true);
      const pose = solveRealArmPose(ik.angles, 0);
      expect(pose.reachable, JSON.stringify({ target, pose })).toBe(true);
      const tip = realArmTip(pose);
      expect(tip.r).toBeCloseTo(Math.hypot(target.x - base.x, target.z - base.z), 3);
      expect(tip.y).toBeCloseTo(target.y, 3);

      // Sahnedeki bilek de aynı yerde
      parts.setArmPose({ ...ik.angles, gripperDeg: ARM_CONFIG.gripperClosedDeg });
      const wrist = worldPos(parts.arm.hand);
      const toward = new THREE.Vector2(target.x - base.x, toSceneZ(target.z) - toSceneZ(base.z)).normalize();
      expect(wrist.x + toward.x * REAL_ARM_CONFIG.tipForwardCm).toBeCloseTo(target.x, 0);
      expect(wrist.z + toward.y * REAL_ARM_CONFIG.tipForwardCm).toBeCloseTo(toSceneZ(target.z), 0);
      expect(wrist.y - REAL_ARM_CONFIG.tipDropCm).toBeCloseTo(target.y, 1);
    }
  });

  it('paralelkenarlar kapanıyor: tutucu her duruşta yere paralel', () => {
    for (const [mainArmDeg, forearmAbsDeg] of [[60, -60], [80, -30], [95, -10]]) {
      parts.setArmPose({ baseDeg: 110, mainArmDeg, forearmAbsDeg, gripperDeg: 20 });
      root.updateMatrixWorld(true);
      const up = new THREE.Vector3(0, 1, 0).transformDirection(parts.arm.hand.matrixWorld);
      expect(up.y).toBeCloseTo(1, 6);
    }
  });

  it('kapı menteşeden, oda kapağı yukarı açılır; fan yalnızca çalışırken döner', () => {
    const state = { fanActive: false, doorOpen: false, alarmActive: false, alarmBlinkOn: false };
    parts.updateRoomVisuals(state, 0.1);
    const closed = boxOf(parts.roomDoorPivot);
    expect(parts.roomFanRotor.rotation.y).toBe(0);

    parts.setRoomLidOpen(true);
    for (let i = 0; i < 40; i += 1) parts.updateRoomVisuals({ ...state, fanActive: true, doorOpen: true }, 0.05);
    expect(parts.roomFanRotor.rotation.y).toBeGreaterThan(0);
    expect(parts.roomLid.position.y).toBeCloseTo(12, 3);
    // Kapı odanın dışına (-x) açılır
    expect(boxOf(parts.roomDoorPivot).min.x).toBeLessThan(closed.min.x - 2);
  });
});
