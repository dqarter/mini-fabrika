import * as THREE from 'three';
import { createArmLinks } from './arm.js';
import { createArmBase } from './armBase.js';
import { createBins } from './bins.js';
import { createBoard } from './board.js';
import { createControlRoom } from './controlRoom.js';
import { createBeltMotor, createConveyor } from './conveyor.js';
import { createMaterials } from './materials.js';
import { createProductsLayer } from './products.js';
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
  const armLinks = createArmLinks(materials, armBase.turntableGroup);
  const controlRoom = createControlRoom(materials);
  const productsLayer = createProductsLayer();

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
    armLinks.group,
    controlRoom.group,
    productsLayer.group,
  );

  return {
    root,
    materials,
    parts: {
      board,
      conveyor: conveyor.group,
      conveyorRollers: conveyor.rollers,
      setBeltDistance: conveyor.setBeltDistance,
      beltMotor,
      stationMarker: station.stationMarker,
      stationIr: station.stationIr,
      setStationIrActive: station.setStationIrActive,
      pusher: station.pusher,
      setPusherStroke: station.setPusherStroke,
      pickupPocket: station.pickupPocket,
      pocketIr: station.pocketIr,
      setPocketIrActive: station.setPocketIrActive,
      webcam: station.webcam,
      rejectBox: bins.rejectBox,
      goodBin: bins.goodBin,
      robotArmBase: armBase.group,
      robotArmLinks: armLinks.group,
      setArmPose: armLinks.setPose,
      armTurntable: armBase.turntableGroup,
      armShoulderPivot: armBase.shoulderPivot,
      controlRoom: controlRoom.group,
      roomDoorPivot: controlRoom.doorPivot,
      roomFanRotor: controlRoom.fanRotor,
      roomAlarmLed: controlRoom.alarmLedMesh,
      updateRoomVisuals: controlRoom.updateRoomVisuals,
      productsGroup: productsLayer.group,
      syncProducts: productsLayer.syncProducts,
    },
  };
}
