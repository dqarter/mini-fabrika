import { SCENE_CONFIG } from '../config.js';

/**
 * Kamera hazır görünüm seçici çubuğu ve kontrol odası kapağı düğmesi.
 */
export function createCameraBar(container, onSelectPreset, onToggleLid) {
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

  const lidButton = document.createElement('button');
  lidButton.type = 'button';
  lidButton.id = 'btn-room-lid';
  let lidOpen = false;
  const showLid = () => {
    lidButton.textContent = lidOpen ? 'Oda kapağını kapat' : 'Oda kapağını aç';
    lidButton.setAttribute('aria-pressed', String(lidOpen));
  };
  lidButton.addEventListener('click', () => {
    lidOpen = !lidOpen;
    showLid();
    onToggleLid(lidOpen);
  });
  showLid();
  bar.appendChild(lidButton);

  setActiveButton('perspective');
  container.appendChild(bar);

  return {
    element: bar,
    setActiveButton,
  };
}
