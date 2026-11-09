import { INSPECTION, TIMING, WEBCAM } from '../config.js';

// Geçici durum göstergesi (Aşama 9'da tam panele dönüşecek): hat durumu, sayaçlar, son mesajlar,
// hız, hatalı oranı kaydırıcısı ve webcam penceresi üstündeki YOLO kutusu
// getBox(): ürünün webcam görüntüsündeki kutusu, normalize {x0,y0,x1,y1} (0..1) ya da null
export function createDashboard({ bus, line, sim, defectRate, binStats, wrongBin, getStorage, getBox, onStartStop, onSpeed, onDefectRate }) {
  let boxVisible = false;
  const el = document.createElement('div');
  el.id = 'dash';
  el.innerHTML = `
    <div class="row"><b>Hat:</b> <span id="d-state"></span> <button id="d-toggle">Başlat</button></div>
    <div class="row">Süre <span id="d-time"></span> · Bırakılan <span id="d-feed">0</span> · Denetlenen <span id="d-insp">0</span></div>
    <div class="row">OK <span id="d-ok">0</span> · HATALI <span id="d-bad">0</span> · Yanılan <span id="d-wrong">0</span></div>
    <div class="row">Kutuya giren: OK <span id="d-binok">0</span> · HATALI <span id="d-binbad">0</span> · Yanlış kutu <span id="d-binwrong">0</span></div>
    <div class="row">Depo <span id="d-stored">0</span>/9 · Tepsi <span id="d-tray">0</span> · Tampon <span id="d-buf">boş</span> · Kol A <span id="d-armA">boşta</span> · Kol B <span id="d-armB">boşta</span></div>
    <div class="row" id="d-racks"></div>
    <div class="row">Hatalı oranı <input id="d-rate" type="range" min="0" max="100" step="5" value="${Math.round(defectRate * 100)}"> <span id="d-rate-v"></span></div>
    <div class="row" id="d-speeds"></div>
    <div id="d-log"></div>`;
  document.body.appendChild(el);

  // Webcam penceresi çerçevesi ve YOLO kutusu (render sağ alt köşede yapılır)
  const v = WEBCAM.view;
  const cam = document.createElement('div');
  cam.id = 'cam';
  cam.style.cssText = `width:${v.size[0]}px;height:${v.size[1]}px;right:${v.margin}px;bottom:${v.margin}px`;
  cam.innerHTML = '<div id="cam-title">WEBCAM · YOLOv8 (sahte)</div><div id="cam-box"><span id="cam-label"></span></div>';
  document.body.appendChild(cam);
  const box = cam.querySelector('#cam-box'), label = cam.querySelector('#cam-label');
  const rate = el.querySelector('#d-rate'), rateV = el.querySelector('#d-rate-v');
  const showRate = () => { rateV.textContent = `%${rate.value}`; };
  showRate();
  rate.oninput = () => { showRate(); onDefectRate(Number(rate.value) / 100); };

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

  // Karar gelince kutu çizilir, ürün kamera noktasından ayrılınca kaldırılır
  bus.subscribe('fabrika/konveyor/karar', ({ sonuc, guven }) => {
    const ok = sonuc === INSPECTION.labels.ok;
    boxVisible = true;
    box.style.borderColor = ok ? '#39d353' : '#ff4d4d';
    label.style.background = ok ? '#39d353' : '#ff4d4d';
    label.textContent = `${sonuc} ${guven.toFixed(2)}`;
  });
  bus.subscribe('fabrika/konveyor/durum', ({ olay }) => { if (olay === 'ir_serbest') boxVisible = false; });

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
      const r = boxVisible ? getBox() : null;
      if (r) {
        box.style.display = 'block';
        Object.assign(box.style, { left: `${r.x0 * 100}%`, top: `${r.y0 * 100}%`, width: `${(r.x1 - r.x0) * 100}%`, height: `${(r.y1 - r.y0) * 100}%` });
      } else box.style.display = 'none';
      const st = getStorage();
      const armText = (k) => (st.waiting[k] ? 'bekliyor (kilit)' : st.arms[k] ? 'meşgul' : 'boşta');
      el.querySelector('#d-stored').textContent = st.stored;
      el.querySelector('#d-tray').textContent = st.tray.length;
      el.querySelector('#d-buf').textContent = st.bufferFull ? 'dolu' : 'boş';
      el.querySelector('#d-armA').textContent = armText('A');
      el.querySelector('#d-armB').textContent = armText('B');
      el.querySelector('#d-racks').textContent = Object.entries(st.racks).map(([c, v]) => `${c}${v === null ? '□' : '■'}`).join(' ')
        + (st.fault ? `  ARIZA: kol ${st.fault.kol} ${st.fault.neden}` : st.full ? '  DEPO DOLU' : '');
      el.querySelector('#d-binok').textContent = binStats.ok;
      el.querySelector('#d-binbad').textContent = binStats.hatali;
      el.querySelector('#d-binwrong').textContent = wrongBin.count;
      el.querySelector('#d-ok').textContent = line.counters.ok;
      el.querySelector('#d-bad').textContent = line.counters.hatali;
      el.querySelector('#d-wrong').textContent = line.counters.yanlis;
      el.querySelector('#d-toggle').textContent = line.state === 'DURDU' ? 'Başlat' : 'Durdur';
    },
  };
}
