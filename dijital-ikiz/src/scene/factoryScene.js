import * as THREE from 'three';
import { createArmBase } from './armBase.js';
import { createBins } from './bins.js';
import { createBoard } from './board.js';
import { createControlRoom } from './controlRoom.js';
import { createBeltMotor, createConveyor } from './conveyor.js';
import { createMaterials } from './materials.js';
import { createStation } from './station.js';

/**
 * Aşama 1 statik maket sahnesini kurar.
 * WebGL gerektirmediği için birim testlerinde doğrudan Box3 ile doğrulanabilir.
 */
export function buildFactoryScene() {
  const materials = createMaterials();
  const root = new THREE.Group();
  root.name = 'factoryMaketRoot';

  const board = createBoard(materials);
  const conveyor = createConveyor(materials);
  const beltMotor = createBeltMotor(materials);
  const station = createStation(materials);
  const bins = createBins(materials);
  const armBase = createArmBase(materials);
  const controlRoom = createControlRoom(materials);

  root.add(
    board,
    conveyor.group,
    beltMotor,
    station.stationMarker,
    station.stationIr,
    station.pusher,
    station.pickupPocket,
    station.pocketIr,
    station.webcam,
    bins.rejectBox,
    bins.goodBin,
    armBase.group,
    controlRoom.group,
  );

  return {
    root,
    materials,
    parts: {
      board,
      conveyor: conveyor.group,
      conveyorRollers: conveyor.rollers,
      beltMotor,
      stationMarker: station.stationMarker,
      stationIr: station.stationIr,
      pusher: station.pusher,
      setPusherStroke: station.setPusherStroke,
      pickupPocket: station.pickupPocket,
      pocketIr: station.pocketIr,
      webcam: station.webcam,
      rejectBox: bins.rejectBox,
      goodBin: bins.goodBin,
      robotArmBase: armBase.group,
      armTurntable: armBase.turntableGroup,
      armShoulderPivot: armBase.shoulderPivot,
      controlRoom: controlRoom.group,
      roomDoorPivot: controlRoom.doorPivot,
      roomFanRotor: controlRoom.fanRotor,
      roomAlarmLed: controlRoom.alarmLedMesh,
    },
  };
}
