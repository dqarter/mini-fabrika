import { INSPECTION, TIMING, WEBCAM } from '../config.js';

// Geçici durum göstergesi (web paneli gelene kadar): hat durumu, sayaçlar, kutular, cep ve kol, son mesajlar,
// hız, hatalı oranı, operatör ve webcam penceresi üstündeki YOLO kutusu.
// getBox(): ürünün webcam görüntüsündeki kutusu, normalize {x0,y0,x1,y1} (0..1) ya da null
export function createDashboard({ bus, line, sim, armCtrl, fwArm, products, getBox, onStartStop, onSpeed }) {
  let boxVisible = false;
  const el = document.createElement('div');
  el.id = 'dash';
  el.innerHTML = `
    <div class="row"><b>Hat:</b> <span id="d-state"></span> <button id="d-toggle">Başlat</button></div>
    <div class="row">Süre <span id="d-time"></span> · Denetlenen <span id="d-insp">0</span> · OK <span id="d-ok">0</span> · HATALI <span id="d-bad">0</span> · Yanılan <span id="d-wrong">0</span></div>
    <div class="row">Cebe itilen <span id="d-cep">0</span> · Bozuk kutusuna <span id="d-bozuk">0</span> (zaman aşımı <span id="d-timeout">0</span>)</div>
    <div class="row">Cep <span id="d-pocket">boş</span> · Kol <span id="d-arm">boşta</span> · Taşınan <span id="d-carried">0</span></div>
    <div class="row">Kutuya giren: sağlam <span id="d-binok">0</span> · bozuk <span id="d-binbad">0</span> · yanlış kutu <span id="d-binwrong">0</span></div>
    <div class="row">Operatör: <label><input id="d-auto" type="checkbox" checked> otomatik ürün koy</label> <button id="d-put">Ürün koy</button></div>
    <div class="row">Hatalı oranı <input id="d-rate" type="range" min="0" max="100" step="5" value="${Math.round(products.defectRate * 100)}"> <span id="d-rate-v"></span></div>
    <div class="row" id="d-speeds"></div>
    <div id="d-log"></div>`;
  document.body.appendChild(el);
  const $ = (id) => el.querySelector(`#${id}`);

  // Webcam penceresi çerçevesi ve YOLO kutusu (render sağ alt köşede yapılır)
  const v = WEBCAM.view;
  const cam = document.createElement('div');
  cam.id = 'cam';
  cam.style.cssText = `width:${v.size[0]}px;height:${v.size[1]}px;right:${v.margin}px;bottom:${v.margin}px`;
  cam.innerHTML = '<div id="cam-title">WEBCAM · YOLOv8 (sahte)</div><div id="cam-box"><span id="cam-label"></span></div>';
  document.body.appendChild(cam);
  const box = cam.querySelector('#cam-box'), label = cam.querySelector('#cam-label');

  const rate = $('d-rate'), rateV = $('d-rate-v');
  const showRate = () => { rateV.textContent = `%${rate.value}`; };
  showRate();
  rate.oninput = () => { showRate(); products.setDefectRate(Number(rate.value) / 100); };
  $('d-auto').onchange = (e) => { products.operator.auto = e.target.checked; };
  $('d-put').onclick = () => products.place();
  $('d-toggle').onclick = () => onStartStop();

  const speeds = $('d-speeds');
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

  // Karar gelince kutu çizilir, ürün istasyondan ayrılınca kaldırılır
  bus.subscribe('fabrika/konveyor/karar', ({ sonuc, guven }) => {
    const ok = sonuc === INSPECTION.labels.ok;
    boxVisible = true;
    box.style.borderColor = ok ? '#39d353' : '#ff4d4d';
    label.style.background = ok ? '#39d353' : '#ff4d4d';
    label.textContent = `${sonuc} ${guven.toFixed(2)}`;
  });
  bus.subscribe('fabrika/konveyor/durum', ({ olay }) => { if (olay === 'ir_serbest') boxVisible = false; });

  const log = $('d-log'), lines = [];
  bus.subscribe('fabrika/#', (p, topic) => {
    const { zaman, ...rest } = p;
    lines.unshift(`${zaman.slice(11, 23)}  ${topic.replace('fabrika/', '')}  ${JSON.stringify(rest)}`);
    if (lines.length > 9) lines.pop();
    log.textContent = lines.join('\n');
  });

  return {
    update() {
      const c = line.counters;
      $('d-state').textContent = line.state;
      $('d-toggle').textContent = line.running ? 'Durdur' : 'Başlat';
      $('d-time').textContent = `${sim.time.toFixed(1)} s`;
      $('d-insp').textContent = c.denetlenen;
      $('d-ok').textContent = c.ok;
      $('d-bad').textContent = c.hatali;
      $('d-wrong').textContent = c.yanlis;
      $('d-cep').textContent = c.cep;
      $('d-bozuk').textContent = c.bozuk;
      $('d-timeout').textContent = c.zaman_asimi;
      $('d-pocket').textContent = armCtrl.pocketFull ? 'dolu' : 'boş';
      $('d-arm').textContent = armCtrl.fault ? `ARIZA (${armCtrl.fault.neden})` : fwArm.busy ? 'meşgul' : 'boşta';
      $('d-carried').textContent = armCtrl.carried;
      $('d-binok').textContent = products.stats.ok;
      $('d-binbad').textContent = products.stats.hatali;
      $('d-binwrong').textContent = products.wrongBin.count;
      const r = boxVisible ? getBox() : null;
      if (r) {
        box.style.display = 'block';
        Object.assign(box.style, { left: `${r.x0 * 100}%`, top: `${r.y0 * 100}%`, width: `${(r.x1 - r.x0) * 100}%`, height: `${(r.y1 - r.y0) * 100}%` });
      } else box.style.display = 'none';
    },
  };
}
