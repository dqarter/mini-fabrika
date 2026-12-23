import * as THREE from 'three';
import { createArm } from './arm.js';
import { createControlRoom } from './controlRoom.js';
import { createLine } from './line.js';
import { createMaterials } from './materials.js';
import { createProductsLayer } from './products.js';

/**
 * Yüklenmiş gerçek maket modelinden hareketli sahneyi kurar.
 * WebGL gerektirmez; testler aynı GLB dosyasını okuyup konumları doğrular.
 */
export function buildFactoryScene(model) {
  const materials = createMaterials();
  const root = new THREE.Group();
  root.name = 'factoryMaketRoot';

  const { groups } = model;
  const line = createLine(model, materials);
  const arm = createArm(model);
  const room = createControlRoom(model, materials);
  const products = createProductsLayer();

  root.add(
    groups.board,
    line.conveyor,
    groups.belt_motor,
    line.pusher,
    line.stationIr,
    line.pocketIr,
    groups.pickup_pocket,
    groups.webcam,
    groups.reject_box,
    groups.good_bin,
    arm.group,
    room.group,
    room.powerSupply,
    products.group,
  );

  return {
    root,
    materials,
    parts: {
      board: groups.board,
      conveyor: line.conveyor,
      conveyorRollers: line.rollers,
      setBeltDistance: line.setBeltDistance,
      beltMotor: groups.belt_motor,
      pusher: line.pusher,
      pusherLever: line.pusherLever,
      setPusherStroke: line.setPusherStroke,
      stationIr: line.stationIr,
      setStationIrActive: line.setStationIrActive,
      pocketIr: line.pocketIr,
      setPocketIrActive: line.setPocketIrActive,
      pickupPocket: groups.pickup_pocket,
      webcam: groups.webcam,
      rejectBox: groups.reject_box,
      goodBin: groups.good_bin,
      robotArm: arm.group,
      arm,
      setArmPose: arm.setPose,
      controlRoom: room.group,
      powerSupply: room.powerSupply,
      roomDoorPivot: room.doorPivot,
      roomLid: room.lid,
      roomFanRotor: room.fanRotor,
      roomAlarmLed: room.alarmLed,
      setRoomLidOpen: room.setLidOpen,
      updateRoomVisuals: room.updateRoomVisuals,
      productsGroup: products.group,
      syncProducts: products.syncProducts,
    },
  };
}
