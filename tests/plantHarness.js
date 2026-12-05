import { PUSHER, TIMING } from '../src/config.js';
import { crankSlider } from '../src/core/actuators.js';
import { ArmController } from '../src/core/armController.js';
import { EventBus } from '../src/core/eventBus.js';
import { Sim } from '../src/core/sim.js';
import { LineController } from '../src/core/stateMachine.js';
import { Esp32Arm } from '../src/mock/esp32Arm.js';
import { Esp32Line } from '../src/mock/esp32Line.js';
import { YoloMock } from '../src/mock/yolo.js';
import { createArmPlant } from '../src/scene/armPlant.js';
import { createPhysics } from '../src/scene/physics.js';
import { createProductFlow } from '../src/scene/productFlow.js';

// Kompakt tesis (görsel yok): operatör -> bant -> IR -> YOLO -> itici -> cep -> kol -> sağlam haznesi; hatalı -> bozuk kutusu.
// main.js ile aynı bağlantı ve adım sırası. vision: YOLO yerine konacak nesne (ör. hiç yanıt vermeyen model).
export async function buildPlant({ seed = 9, defectRate = 0.3, accuracy = 1, vision = null, autoFeed = true } = {}) {
  const sim = new Sim({ seed });
  const bus = new EventBus(sim);
  const physics = await createPhysics();
  let line = null;
  const flow = createProductFlow({ physics, sim, isRunning: () => line.running });
  flow.setDefectRate(defectRate);
  flow.operator.auto = autoFeed;
  const crank = { shaft: PUSHER.shaft.z, ...PUSHER.crank };
  const pinZ = (deg) => crankSlider(deg, crank);
  physics.setPaddleZ(pinZ(PUSHER.restAngleDeg), true);
  const fw = new Esp32Line({
    sim, bus,
    hw: {
      irBlocked: () => physics.irBlocked(),
      pocketOccupied: () => physics.pocketOccupied(),
      setBelt: (v) => physics.setBeltSpeed(v),
      setPusherAngle: (deg) => physics.setPaddleZ(pinZ(deg)),
    },
  });
  const plant = createArmPlant({ physics });
  const arm = new Esp32Arm({
    sim, bus,
    hw: { setArm: (q) => { plant.setAngles(q); plant.setGrip(q.grip); }, gripHalf: () => plant.gripHalf() },
  });
  const yolo = vision ?? Object.assign(new YoloMock({ sim, camera: { snapshot: () => flow.snapshot() } }), { accuracy });
  line = new LineController({ sim, bus, vision: yolo });
  const armCtrl = new ArmController({ sim, bus });
  sim.addSystem((dt) => fw.step(dt));
  sim.addSystem((dt) => arm.step(dt));

  const events = [];
  bus.subscribe('fabrika/#', (p, topic) => events.push({ t: sim.time, topic, ...p }));

  function run(seconds, each = null) {
    const n = Math.round(seconds / TIMING.fixedStep);
    for (let k = 0; k < n; k++) {
      sim.step(TIMING.fixedStep);
      plant.step();
      physics.step(TIMING.fixedStep);
      flow.update();
      each?.();
    }
  }
  return { sim, bus, physics, flow, fw, arm, plant, line, armCtrl, events, run };
}
