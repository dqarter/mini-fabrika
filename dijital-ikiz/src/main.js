import { TIMING_CONFIG } from './config.js';
import { createArmLogic } from './core/armLogic.js';
import { createEventBus } from './core/eventBus.js';
import { createLineLogic } from './core/lineLogic.js';
import { createPcCoordinator } from './mock/index.js';
import { createMockYolo } from './mock/yolo.js';
import { createWorld } from './scene/world.js';
import { createCameraBar } from './ui/cameraBar.js';
import { createPanel } from './ui/panel.js';

const appContainer = document.getElementById('app');
const eventBus = createEventBus();
const lineLogic = createLineLogic({ eventBus });
const armLogic = createArmLogic({
  eventBus,
  takePocketProduct: () => lineLogic.takePocketProduct(),
});
const pcCoordinator = createPcCoordinator({ eventBus });
const mockYolo = createMockYolo({ eventBus });
const world = createWorld(appContainer);

let simSpeedMultiplier = TIMING_CONFIG.defaultSimSpeed;

createCameraBar(appContainer, (presetKey) => {
  world.setCameraPreset(presetKey);
});

const panel = createPanel(appContainer, {
  eventBus,
  mockYolo,
  onInjectArmSlip: (count) => {
    armLogic.injectGripFailures(count);
  },
  onSimSpeedChange: (mult) => {
    simSpeedMultiplier = mult;
  },
});

const { parts } = world.factory;
let lastTimeMs = performance.now();

function animate(nowMs) {
  requestAnimationFrame(animate);

  const rawDtSec = Math.min(
    (nowMs - lastTimeMs) * 0.001,
    TIMING_CONFIG.maxFrameDeltaSec,
  );
  lastTimeMs = nowMs;

  const scaledDt = rawDtSec * simSpeedMultiplier;
  mockYolo.update(scaledDt);
  lineLogic.update(scaledDt);
  armLogic.update(scaledDt);

  const lineState = lineLogic.getState();
  const armState = armLogic.getState();

  parts.setBeltDistance(lineState.beltDistanceCm);
  parts.setStationIrActive(lineState.stationIrActive);
  parts.setPocketIrActive(lineState.pocketIrActive);
  parts.setPusherStroke(lineState.pusherProgress);
  parts.setArmPose(armState.angles);
  parts.syncProducts([...lineState.products, ...armState.products]);
  panel.updateIndicators(lineState, armState);

  world.render();
}

requestAnimationFrame((t) => {
  lastTimeMs = t;
  animate(t);
});

window.__DIJITAL_IKIZ__ = {
  eventBus,
  lineLogic,
  armLogic,
  pcCoordinator,
  mockYolo,
  world,
};
