import { SCENE_CONFIG } from '../config.js';

/**
 * Kamera hazır görünüm seçici çubuğu (Perspektif / Üstten / Önden / Yandan).
 */
export function createCameraBar(container, onSelectPreset) {
  const bar = document.createElement('div');
  bar.id = 'camera-bar';

  const buttons = new Map();

  function setActiveButton(activeKey) {
    for (const [key, btn] of buttons.entries()) {
      btn.classList.toggle('active', key === activeKey);
    }
  }

  for (const [key, preset] of Object.entries(SCENE_CONFIG.camera.presets)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.preset = key;
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      onSelectPreset(key);
      setActiveButton(key);
    });
    buttons.set(key, btn);
    bar.appendChild(btn);
  }

  setActiveButton('perspective');
  container.appendChild(bar);

  return {
    element: bar,
    setActiveButton,
  };
}
