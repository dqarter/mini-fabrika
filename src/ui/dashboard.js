import { TIMING } from '../config.js';

// Geçici durum göstergesi (Aşama 9'da tam panele dönüşecek): hat durumu, sayaçlar, son mesajlar, hız
export function createDashboard({ bus, line, sim, onStartStop, onSpeed }) {
  const el = document.createElement('div');
  el.id = 'dash';
  el.innerHTML = `
    <div class="row"><b>Hat:</b> <span id="d-state"></span> <button id="d-toggle">Başlat</button></div>
    <div class="row">Süre <span id="d-time"></span> · Bırakılan <span id="d-feed">0</span> · Denetlenen <span id="d-insp">0</span></div>
    <div class="row" id="d-speeds"></div>
    <div id="d-log"></div>`;
  document.body.appendChild(el);

  const log = el.querySelector('#d-log');
  const speeds = el.querySelector('#d-speeds');
  speeds.append('Hız: ');
  TIMING.simSpeeds.forEach((s) => {
    const b = document.createElement('button');
    b.textContent = `${s}x`;
    b.dataset.speed = s;
    b.onclick = () => { onSpeed(s); mark(s); };
    speeds.appendChild(b);
  });
  const mark = (s) => speeds.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.speed) === s));
  mark(TIMING.simSpeed);
  el.querySelector('#d-toggle').onclick = () => onStartStop();

  const lines = [];
  bus.subscribe('fabrika/#', (p, topic) => {
    const { zaman, ...rest } = p;
    lines.unshift(`${zaman.slice(11, 23)}  ${topic.replace('fabrika/', '')}  ${JSON.stringify(rest)}`);
    if (lines.length > 9) lines.pop();
    log.textContent = lines.join('\n');
  });

  return {
    update() {
      el.querySelector('#d-state').textContent = line.state;
      el.querySelector('#d-time').textContent = `${sim.time.toFixed(1)} s`;
      el.querySelector('#d-feed').textContent = line.counters.birakilan;
      el.querySelector('#d-insp').textContent = line.counters.denetlenen;
      el.querySelector('#d-toggle').textContent = line.state === 'DURDU' ? 'Başlat' : 'Durdur';
    },
  };
}
