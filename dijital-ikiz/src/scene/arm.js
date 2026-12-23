import * as THREE from 'three';
import { ARM_CONFIG } from '../config.js';
import { solveRealArmPose } from '../core/armRetarget.js';
import { makePivot } from './maketModel.js';

const DEG_TO_RAD = Math.PI / 180;

/**
 * EEZYbotARM MK2 (tasarım: daGHIZmo, CC BY-NC): basılan parçaların gerçek geometrisi.
 *
 * İki paralelkenar tutucuyu hep yere paralel tutar, bu yüzden her çubuğun açısı iki servodan
 * doğrudan bulunur: 135'lik çubuklar ana kola, 147'lik çubuk yatay kola paraleldir; üçgen ve
 * tutucu dönmez, yalnızca taşınır.
 */
export function createArm(model) {
  const { groups: g, joints: j } = model;

  const root = new THREE.Group();
  root.name = 'robotArm';
  root.add(g.arm_base);

  const servoGear = makePivot('armServoGear', [g.arm_servo_gear], j.servo_disli.point);
  root.add(servoGear);

  const yawPoint = j.taban.point;
  const yaw = makePivot('armYaw', [g.arm_yaw], yawPoint);
  root.add(yaw);

  // Mafsalların dışa aktarım anındaki yerleri, taban eksenine göre
  const local = (joint) => joint.point.clone().sub(yawPoint);
  const rest = {
    shoulder: local(j.omuz),
    elbow: local(j.yatay),
    driveTip: local(j.arka_bag),
    rearPost: local(j.acili),
    triangleTip: local(j.on_bag),
    wrist: local(j.bilek),
  };
  const link = (name, group, joint) => {
    const pivot = makePivot(name, [group], joint.point, yawPoint);
    yaw.add(pivot);
    return pivot;
  };
  const main = link('armMain', g.arm_main, j.omuz);
  const drive = link('armDrive', g.arm_drive, j.dirsek);
  const link135 = link('armLink135', g.arm_link135, j.arka_bag);
  const link135Angled = link('armLink135Angled', g.arm_link135_angled, j.acili);
  const forearm = link('armForearm', g.arm_forearm, j.yatay);
  const triangle = link('armTriangle', g.arm_triangle, j.ucgen);
  const link147 = link('armLink147', g.arm_link147, j.on_bag);
  const hand = link('armHand', g.arm_hand, j.bilek);

  const finger = (name, group, joint) => {
    const pivot = makePivot(name, [group], joint.point, j.bilek.point);
    hand.add(pivot);
    return pivot;
  };
  const fingerRight = finger('fingerRight', g.finger_right, j.parmak);
  const fingerLeft = finger('fingerLeft', g.finger_left, j.parmak_2);
  const fingerDrive = finger('fingerDrive', g.finger_drive, j.surucu_disli);

  const turn = (pivot, joint, deltaDeg) =>
    pivot.quaternion.setFromAxisAngle(joint.axis, deltaDeg * DEG_TO_RAD);
  // Kol çubukları, model dışa aktarılırken tabanın durduğu düzlemde döner
  const mainRot = new THREE.Quaternion();
  const foreRot = new THREE.Quaternion();
  const span = (from, to, rot) => to.clone().sub(from).applyQuaternion(rot);
  const driveRatio = j.surucu_disli.value / j.parmak.value;
  const servoRatio = j.servo_disli.value / j.taban.value;

  function setPose(angles) {
    const openRatio =
      (angles.gripperDeg - ARM_CONFIG.gripperClosedDeg) /
      (ARM_CONFIG.gripperOpenDeg - ARM_CONFIG.gripperClosedDeg);
    const p = solveRealArmPose(angles, openRatio);

    const dYaw = p.yawDeg - j.taban.value;
    const dMain = p.mainDeg - j.omuz.value;
    const dFore = p.forearmDeg - j.dirsek.value;
    const dFinger = p.fingerDeg - j.parmak.value;

    turn(yaw, j.taban, dYaw);
    turn(servoGear, j.servo_disli, dYaw * servoRatio);

    mainRot.setFromAxisAngle(j.omuz.axis, dMain * DEG_TO_RAD);
    foreRot.setFromAxisAngle(j.dirsek.axis, dFore * DEG_TO_RAD);

    main.quaternion.copy(mainRot);
    link135.quaternion.copy(mainRot);
    link135Angled.quaternion.copy(mainRot);
    drive.quaternion.copy(foreRot);
    forearm.quaternion.copy(foreRot);
    link147.quaternion.copy(foreRot);

    const elbow = rest.shoulder.clone().add(span(rest.shoulder, rest.elbow, mainRot));
    link135.position.copy(rest.shoulder).add(span(rest.shoulder, rest.driveTip, foreRot));
    forearm.position.copy(elbow);
    triangle.position.copy(elbow);
    link147.position.copy(elbow).add(rest.triangleTip).sub(rest.elbow);
    hand.position.copy(elbow).add(span(rest.elbow, rest.wrist, foreRot));

    turn(fingerRight, j.parmak, dFinger);
    turn(fingerLeft, j.parmak_2, -dFinger);
    turn(fingerDrive, j.surucu_disli, dFinger * driveRatio);
    return p;
  }

  setPose(ARM_CONFIG.homeAnglesDeg);
  return { group: root, hand, yaw, forearm, link135, link147, setPose };
}
