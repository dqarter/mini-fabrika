import { TIMING_CONFIG } from './config.js';
import { createEventBus } from './core/eventBus.js';
import { createLineLogic } from './core/lineLogic.js';
import { createMockYolo } from './mock/yolo.js';
import { createWorld } from './scene/world.js';
import { createCameraBar } from './ui/cameraBar.js';
import { createPanel } from './ui/panel.js';

const appContainer = document.getElementById('app');
const eventBus = createEventBus();
const lineLogic = createLineLogic({ eventBus });
const mockYolo = createMockYolo({ eventBus });
const world = createWorld(appContainer);

let simSpeedMultiplier = TIMING_CONFIG.defaultSimSpeed;

createCameraBar(appContainer, (presetKey) => {
  world.setCameraPreset(presetKey);
});

const panel = createPanel(appContainer, {
  eventBus,
  mockYolo,
  onTakePocketProduct: () => {
    lineLogic.takePocketProduct();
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

  const state = lineLogic.getState();
  parts.setBeltDistance(state.beltDistanceCm);
  parts.setStationIrActive(state.stationIrActive);
  parts.setPocketIrActive(state.pocketIrActive);
  parts.setPusherStroke(state.pusherProgress);
  parts.syncProducts(state.products);
  panel.updateIndicators(state);

  world.render();
}

requestAnimationFrame((t) => {
  lastTimeMs = t;
  animate(t);
});

window.__DIJITAL_IKIZ__ = {
  eventBus,
  lineLogic,
  mockYolo,
  world,
};
