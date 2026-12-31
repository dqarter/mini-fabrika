import { YOK, sayi, yuzde, saat, cevir, BANT, KOL, CEP, ALARM, KAYNAK, SEVIYE, HATA, hatCumlesi } from './metin.js';
import { AlanGrafik, SutunGrafik, yay } from './grafik.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const VERI_ESKI_MS = 10_000;     // sözleşme: 10 sn'den eski veri canlı sayılmaz
const YOKLAMA_MS = 5_000, GRAFIK_MS = 10_000, HAZNE_PARLA_MS = 6_000;

const TIPLER = {
  sicaklik: { ad: 'Sıcaklık', birim: '°C', basamak: 1, enAz: 4 },
  nem: { ad: 'Nem', birim: '%', basamak: 1, enAz: 10 },
  titresim: { ad: 'Titreşim', birim: 'g', basamak: 3, enAz: .1, sifirdan: true },
  gerilim: { ad: 'Gerilim', birim: 'V', basamak: 2, enAz: 2 },
  akim: { ad: 'Akım', birim: 'A', basamak: 2, enAz: .2, sifirdan: true },
  guc: { ad: 'Güç', birim: 'W', basamak: 1, enAz: 2, sifirdan: true },
};

let ben = null, d = null, kopuk = false, saatFarki = 0, sayfa = '', oncekiKol, hazneBitis = 0, uretimIzi = '';
let olaylar = [], seviye = '', dakika = 30, genelTip = 'sicaklik', enerjiTip = 'guc';

// --- yardımcılar ---
function el(ad, oz = {}, ...c) {
  const e = document.createElement(ad);
  for (const k in oz) k === 'class' ? e.className = oz[k] : e.setAttribute(k, oz[k]);
  e.append(...c); return e;
}
function ikon(ad) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
  s.setAttribute('class', 'ikon'); s.setAttribute('aria-hidden', 'true');
  u.setAttribute('href', document.body.dataset.ikonlar + '#' + ad); s.append(u); return s;
}
const metin = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const yaz = (ad, t) => $$(`[data-d="${ad}"]`).forEach(e => metin(e, t));

async function api(yol, govde) {
  const kes = new AbortController(), z = setTimeout(() => kes.abort(), 8000);
  try {
    const y = await fetch(yol, govde === undefined ? { signal: kes.signal, cache: 'no-store' } : {
      method: 'POST', signal: kes.signal, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': ben?.csrf ?? '' }, body: JSON.stringify(govde),
    });
    if (y.status === 401 || (y.redirected && new URL(y.url).pathname === '/giris')) { location.href = '/giris'; throw Object.assign(new Error('Oturum kapandı.'), { kod: 401 }); }
    const j = await y.json().catch(() => null);
    if (!y.ok) throw Object.assign(new Error(j?.hata || HATA[y.status] || `Sunucu hatası (${y.status}).`), { kod: y.status });
    return j;
  } catch (e) {
    if (e.kod) throw e;
    throw new Error('Sunucuya ulaşılamadı. Bağlantıyı kontrol edin.');
  } finally { clearTimeout(z); }
}

function bildir(t, hatali = false) {
  const b = el('div', { class: 'bildirim' + (hatali ? ' hatali' : '') }, ikon(hatali ? 'alarm' : 'tamam'), el('span', {}, t));
  $('#bildirimler').append(b);
  while ($('#bildirimler').children.length > 3) $('#bildirimler').firstChild.remove();
  setTimeout(() => b.remove(), hatali ? 8000 : 3500);
}

function onayla(baslik, aciklama, dugme) {
  const o = $('#onay');
  metin($('#onay-b'), baslik); metin($('#onay-m'), aciklama); metin($('#onay-evet'), dugme);
  o.returnValue = ''; o.showModal();
  return new Promise(r => o.addEventListener('close', () => r(o.returnValue === 'evet'), { once: true }));
}

// --- veri tazeliği ---
function tazelik(kart) {
  if (kopuk || !d) return 'kopuk';
  const b = d.baglanti?.[kart];
  if (!b?.bagli) return 'yok';
  if (!b.son_veri) return 'bekliyor';
  return Date.now() + saatFarki - Date.parse(b.son_veri) > VERI_ESKI_MS ? 'eski' : 'canli';
}
const NOT = { kopuk: 'bağlantı koptu', yok: 'bağlı değil', eski: 'veri eski', bekliyor: 'veri bekleniyor' };

function tazelikCiz() {
  if (!d) return;
  for (const k of $$('[data-kart]')) {
    const t = tazelik(k.dataset.kart), n = k.querySelector('.kart-not');
    k.classList.toggle('soluk', t !== 'canli');
    n.hidden = t === 'canli'; metin(n, NOT[t] ?? '');
  }
  for (const r of $$('[data-rozet]')) {
    const ad = r.dataset.rozet, t = ad === 'mqtt' ? (kopuk ? 'kopuk' : d.baglanti?.mqtt ? 'canli' : 'yok') : tazelik(ad);
    r.className = 'rozet ' + (t === 'canli' ? 'var' : t === 'yok' ? 'kapali' : 'eski');
    metin(r.querySelector('span'), t === 'canli' ? 'bağlı' : t === 'kopuk' ? 'bilinmiyor' : NOT[t]);
  }
  const t = tazelik('hat'), [b, a] = hatCumlesi(d, t);
  metin($('#hat-baslik'), b); metin($('#hat-alt'), a);
  const canli = t === 'canli', alarm = d.alarm?.aktif, aktif = new Set();
  if (canli && !alarm) {
    const s = d.bant?.durum;
    if (s === 'calisiyor') aktif.add('bant');
    if (s === 'ir_algiladi' || s === 'istasyonda_durdu') aktif.add('kamera');
    if (s === 'itici_ileri') aktif.add('itici');
    if (d.tampon?.durum === 'dolu') aktif.add('cep');
    if (['mesgul', 'urun_tutuldu', 'tekrar_deniyor'].includes(d.kol?.durum)) aktif.add('kol');
    if (Date.now() < hazneBitis) aktif.add('hazne');
  }
  for (const li of $$('#akis li')) {
    const a = aktif.has(li.dataset.adim);
    li.classList.toggle('aktif', a); a ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current');
  }
}

// --- durum çizimi ---
function durumAl(yeni) {
  if (!yeni) return;
  const z = Date.parse(yeni.zaman); if (isFinite(z)) saatFarki = z - Date.now();
  d = yeni;
  if (oncekiKol !== undefined && oncekiKol !== 'tamam' && d.kol?.durum === 'tamam') hazneBitis = Date.now() + HAZNE_PARLA_MS;
  oncekiKol = d.kol?.durum ?? null;
  ciz();
  const iz = JSON.stringify([d.uretim, d.hazne, d.bant?.durum === 'istasyonda_durdu']);
  if (iz !== uretimIzi) { uretimIzi = iz; urunGetir(); }
}

function ciz() {
  const u = d.uretim ?? {}, o = d.oda ?? {}, e = d.enerji ?? {}, a = d.alarm ?? {}, b = d.bant ?? {};
  const denetlenen = (u.ok ?? 0) + (u.hatali ?? 0), basari = denetlenen ? u.ok / denetlenen : null;
  yaz('toplam', sayi(u.toplam)); yaz('ok', sayi(u.ok)); yaz('depoda', sayi(u.depoda));
  yaz('hatali_oran', denetlenen ? yuzde(u.hatali_oran, 0) : YOK);
  yaz('basari', yuzde(basari)); yaz('denetlenen', denetlenen ? `${sayi(denetlenen)} üründe` : 'henüz ürün yok');
  yay($('#yay-basari'), basari);
  yaz('sicaklik', sayi(o.sicaklik, 1)); yaz('nem', typeof o.nem === 'number' ? '%' + sayi(o.nem, 1) : YOK); yaz('titresim', sayi(o.titresimG, 3));
  yay($('#yay-sicaklik'), typeof o.sicaklik === 'number' ? o.sicaklik / 50 : null);
  yaz('guc', sayi(e.guc, 1)); yaz('akim', sayi(e.akim, 2)); yaz('gerilim', sayi(e.gerilim, 1));
  yaz('bant_durum', cevir(BANT, b.durum) + (typeof b.hiz === 'number' ? `, güç %${sayi(b.hiz)}` : ''));
  yaz('kol_durum', cevir(KOL, d.kol?.durum) + (d.kol?.neden ? ` (${d.kol.neden})` : ''));
  yaz('cep', cevir(CEP, d.tampon?.durum));
  yaz('istasyon', b.durum == null ? YOK : b.durum === 'istasyonda_durdu' ? 'Ürün karar bekliyor' : 'Ürün bekleniyor: karara önceden basabilirsin');
  yaz('alarm', a.aktif ? cevir(ALARM, a.tip) + ' aktif' : 'Normal');
  yaz('deprem', a.aktif && a.tip === 'deprem' ? 'Aktif' : 'Yok');

  $('#s-sim').hidden = !(d.sim || ben?.sim);
  $('#s-alarm').hidden = !a.aktif;
  if (a.aktif) {
    metin($('#alarm-ad'), cevir(ALARM, a.tip) + ' aktif');
    metin($('#alarm-ayrinti'), [a.zaman && saat(a.zaman), a.kaynak && 'kaynak: ' + a.kaynak, ben?.rol !== 'yonetici' && 'yalnızca yönetici kaldırabilir'].filter(Boolean).join(', '));
  }
  if (!hizDegisti && typeof b.hiz === 'number') { $('#hiz').value = b.hiz; metin($('#hiz-yaz'), '%' + sayi(b.hiz)); }
  hazneCiz(d.hazne ?? []); kameraCiz(); yetkiCiz(); tazelikCiz();
}

function hazneCiz(gozler) {
  const m = new Map(gozler.map(g => [g.raf_no, g.adet]));
  const enCok = Math.max(1, ...m.values());
  $('#hazne').replaceChildren(...['H1', 'H2', 'H3', 'H4'].map(r => {
    const n = m.get(r) ?? 0, i = el('i'); i.style.width = n / enCok * 100 + '%';
    return el('div', {}, el('span', { class: 'et' }, 'Göz ' + r), el('b', {}, sayi(n)), el('div', { class: 'cubuk' }, i));
  }));
}

function yetkiCiz() {
  const yetki = ben?.rol === 'yonetici', alarm = !!d?.alarm?.aktif;
  $$('[data-izleyici]').forEach(e => e.hidden = !ben || yetki);
  $$('[data-alarm-not]').forEach(e => e.hidden = !(alarm && yetki));
  for (const x of $$('[data-komut],[data-yetki],[data-alarm]')) {
    const kapali = !yetki || x.dataset.mesgul === '1' || (alarm && 'alarmdaKapali' in x.dataset)
      || (x.dataset.alarm === 'aktif' && alarm) || (x.dataset.alarm === 'normal' && !alarm);
    if (x.disabled !== kapali) x.disabled = kapali;
    if (!yetki) x.title = 'Yönetici hesabı gerekir'; else x.removeAttribute('title');
  }
}

// --- kamera ---
let kameraBekle = 0;
function kameraCiz() {
  const k = d?.kamera ?? {}, img = $('#kamera'), sk = k.son_karar;
  const ac = sayfa === 'kamera' && k.acik && !kopuk && Date.now() > kameraBekle;
  if (ac && !img.getAttribute('src')) img.src = '/api/kamera/akis?t=' + Date.now();
  if (!ac && img.getAttribute('src')) { img.removeAttribute('src'); img.hidden = true; }
  $('#kamera-bos').hidden = !img.hidden;
  metin($('#kamera-metin'), kopuk ? 'Bağlantı koptu' : !k.acik ? 'Kamera bağlı değil' : 'Görüntü bekleniyor');
  metin($('#model'), k.model ? 'Model yüklü. Karar kameradan otomatik verilir.' : 'YOLO modeli eğitilmedi. Karar renk ve işaret kuralıyla veriliyor.');
  const s = $('#son-karar');
  metin(s, !sk?.sonuc ? YOK : sk.sonuc === 'OK' ? 'Sağlam' : 'Hatalı');
  s.className = 'karar-buyuk ' + (!sk?.sonuc ? '' : sk.sonuc === 'OK' ? 'iyi' : 'kotu');
  metin($('#son-karar-alt'), !sk?.sonuc ? 'Henüz karar verilmedi.'
    : `${typeof sk.guven === 'number' ? `Güven ${yuzde(sk.guven)}, k` : 'K'}aynak: ${cevir(KAYNAK, sk.kaynak)}, ${saat(sk.zaman)}`);
}
$('#kamera').addEventListener('load', e => { e.target.hidden = false; $('#kamera-bos').hidden = true; });
$('#kamera').addEventListener('error', e => {
  if (!e.target.getAttribute('src')) return;
  e.target.removeAttribute('src'); e.target.hidden = true; kameraBekle = Date.now() + 3000; kameraCiz();
});

// --- ürünler, olaylar ---
async function urunGetir() {
  try {
    const [u, s] = await Promise.all([api('/api/urunler?limit=8'), api('/api/uretim?saat=12')]);
    $('#urun-yok').hidden = u.urunler.length > 0;
    $('#urunler').replaceChildren(...u.urunler.map(x => {
      const son = x.sonuc === 'OK' ? el('span', { class: 'etiket iyi' }, ikon('tamam'), 'Sağlam')
        : x.sonuc === 'HATALI' ? el('span', { class: 'etiket kotu' }, ikon('hata'), 'Hatalı') : 'Bekliyor';
      return el('tr', {}, el('td', {}, String(x.id)), el('td', {}, saat(x.giris_zamani)), el('td', {}, son), el('td', {}, yuzde(x.guven)),
        el('td', {}, x.raf_no ?? YOK), el('td', {}, saat(x.depolama_zamani)));
    }));
    gUretim.goster(s.dilimler);
  } catch { uretimIzi = ''; }
}
function olaySatiri(o) {
  const sv = ['bilgi', 'uyari', 'alarm'].includes(o.seviye) ? o.seviye : 'bilgi';
  const im = el('span', { class: { bilgi: 'bilgi', uyari: 'uyari', alarm: 'kotu' }[sv] }, ikon(sv === 'bilgi' ? 'bilgi' : 'alarm'));
  return el('li', {}, im, el('div', {}, el('p', {}, String(o.mesaj ?? '')), el('small', {}, [saat(o.zaman), cevir(SEVIYE, o.seviye), o.kaynak].filter(Boolean).join(', '))));
}
function olayCiz() {
  const bos = t => [el('li', { class: 'yok', style: 'display:block' }, t)];
  $('#olay-kisa').replaceChildren(...(olaylar.length ? olaylar.slice(0, 7).map(olaySatiri) : bos('Henüz olay kaydı yok.')));
}
async function olayGetir() {
  try { olaylar = (await api('/api/olaylar?limit=20')).olaylar; olayCiz(); } catch { /* yeniden bağlanınca denenir */ }
}
let uzun = [];
function uzunCiz() {
  $('#olay-uzun').replaceChildren(...(uzun.length ? uzun.map(olaySatiri) : [el('li', { class: 'yok', style: 'display:block' }, 'Bu seviyede kayıt yok.')]));
}
async function uzunGetir() {
  const istenen = seviye;
  try {
    const y = (await api('/api/olaylar?limit=100' + (istenen ? '&seviye=' + istenen : ''))).olaylar;
    if (istenen === seviye) { uzun = y; uzunCiz(); }
  } catch (e) { bildir(e.message, true); }
}
function olayGeldi(o) {
  if (olaylar.some(x => x.id === o.id)) return;
  olaylar = [o, ...olaylar].slice(0, 20); olayCiz();
  if (sayfa === 'olaylar' && (!seviye || seviye === o.seviye) && !uzun.some(x => x.id === o.id)) { uzun = [o, ...uzun].slice(0, 100); uzunCiz(); }
}

// --- grafikler ---
const gGenel = new AlanGrafik($('#g-genel')), gEnerji = new AlanGrafik($('#g-enerji')), gUretim = new SutunGrafik($('#g-uretim'));
const gOrtam = { titresim: new AlanGrafik($('#g-titresim')), sicaklik: new AlanGrafik($('#g-sicaklik')), nem: new AlanGrafik($('#g-nem')) };
let grafikSira = 0;
async function gecmis(g, tip, dk, sira) {
  try {
    const v = await api(`/api/gecmis?tip=${tip}&dakika=${dk}`);
    if (sira !== grafikSira) return null;
    g.goster({ ...TIPLER[tip], noktalar: v.noktalar, dakika: dk, simdi: Date.now() + saatFarki });
    return v.noktalar.map(n => n[1]).filter(n => typeof n === 'number');
  } catch { return null; }
}
async function grafikGetir() {
  const s = ++grafikSira;
  if (sayfa === 'genel') await gecmis(gGenel, genelTip, 30, s);
  if (sayfa === 'ortam') await Promise.all(Object.entries(gOrtam).map(([t, g]) => gecmis(g, t, dakika, s)));
  if (sayfa === 'enerji') {
    const t = TIPLER[enerjiTip], n = await gecmis(gEnerji, enerjiTip, dakika, s);
    if (!n) return;
    metin($('#enerji-ad'), t.ad);
    metin($('#enerji-ozet'), n.length ? `Son ${dakika} dakika: ortalama ${sayi(n.reduce((a, b) => a + b, 0) / n.length, t.basamak)} ${t.birim}, en yüksek ${sayi(Math.max(...n), t.basamak)} ${t.birim}` : `Son ${dakika} dakika`);
  }
}
function secim(kaplar, deger, degisti) {
  const isaretle = v => kaplar.forEach(k => k.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v))));
  isaretle(deger);
  kaplar.forEach(k => k.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    isaretle(b.dataset.v); degisti(b.dataset.v);
  }));
}
secim([$('#genel-tip')], genelTip, v => { genelTip = v; grafikGetir(); });
secim([$('#enerji-tip')], enerjiTip, v => { enerjiTip = v; grafikGetir(); });
secim($$('[data-sure]'), dakika, v => { dakika = +v; grafikGetir(); });
secim([$('#seviye')], '', v => { seviye = v; uzunGetir(); });

// --- komutlar ---
async function komut(dugme, yol, govde, ad) {
  dugme.dataset.mesgul = '1'; yetkiCiz();
  try { await api('/api/komut/' + yol, govde); bildir(ad + ': komut gönderildi'); return true; }
  catch (e) { bildir(`${ad}: ${e.message}`, true); return false; }
  finally { delete dugme.dataset.mesgul; yetkiCiz(); }
}
let hizDegisti = false;
$('#hiz').addEventListener('input', e => { hizDegisti = true; metin($('#hiz-yaz'), '%' + e.target.value); });
$('#hiz-uygula').addEventListener('click', async e => {
  await komut(e.currentTarget, 'bant', { hiz: +$('#hiz').value }, 'Motor gücü');
  setTimeout(() => { hizDegisti = false; if (d) ciz(); }, 1500);
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.komut) komut(b, b.dataset.komut, JSON.parse(b.dataset.govde), b.textContent.trim());
  if (b.dataset.alarm) {
    const ver = b.dataset.alarm === 'aktif';
    const evet = ver ? await onayla('Yangın alarmı verilsin mi?', 'Bant ve kol hemen durur, sesli uyarı çalar.', 'Alarm ver')
      : await onayla('Alarm kaldırılsın mı?', 'Kaldırmadan önce maketin çevresinin güvenli olduğunu kontrol edin.', 'Alarmı kaldır');
    if (evet) komut(b, 'alarm', { durum: b.dataset.alarm }, ver ? 'Alarm ver' : 'Alarmı kaldır');
  }
  if ('cikis' in b.dataset) { try { await api('/cikis', {}); location.href = '/giris'; } catch (h) { bildir(h.message, true); } }
});

// --- sayfa geçişi ---
function gec() {
  const ad = location.hash.slice(1), hedef = $(`[data-sayfa="${CSS.escape(ad)}"]`) ?? $('[data-sayfa=genel]');
  const ilk = !sayfa; if (hedef.dataset.sayfa === sayfa) return;
  sayfa = hedef.dataset.sayfa;
  $$('[data-sayfa]').forEach(s => s.hidden = s !== hedef);
  $$('.menu a').forEach(a => a.hash === '#' + sayfa ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  metin($('#yol'), hedef.dataset.ad); metin($('#baslik'), hedef.dataset.ad); document.title = hedef.dataset.ad + ' | Akıllı Fabrika';
  if (!ilk) { scrollTo(0, 0); $('#baslik').focus({ preventScroll: true }); }
  kameraCiz(); grafikGetir();
  if (sayfa === 'olaylar') uzunGetir();
}
addEventListener('hashchange', gec);
$('#atla').addEventListener('click', e => { e.preventDefault(); $('#baslik').focus(); });

// --- canlı bağlantı ---
let akis = null, yeniden = 0;
function kopukYap(v) {
  if (kopuk === v) return;
  kopuk = v; $('#s-kopuk').hidden = !v;
  if (d) { tazelikCiz(); kameraCiz(); }
}
function baglan() {
  clearTimeout(yeniden); akis?.close();
  akis = new EventSource('/api/akis');
  akis.addEventListener('open', async () => {
    kopukYap(false);
    try { ben = await api('/api/ben'); benCiz(); durumAl(await api('/api/durum')); } catch { /* yoklama yakalar */ }
    olayGetir(); grafikGetir(); if (sayfa === 'olaylar') uzunGetir();
  });
  akis.addEventListener('durum', e => { kopukYap(false); durumAl(JSON.parse(e.data)); });
  akis.addEventListener('olay', e => olayGeldi(JSON.parse(e.data)));
  akis.addEventListener('error', () => {
    kopukYap(true);
    if (akis.readyState === EventSource.CLOSED) yeniden = setTimeout(baglan, 3000);
  });
}
function benCiz() {
  metin($('[data-ben=ad]'), ben.ad); metin($('[data-ben=rol]'), ben.rol === 'yonetici' ? 'Yönetici' : 'İzleyici');
  $('#s-sim').hidden = !(ben.sim || d?.sim); yetkiCiz();
}
gec(); yetkiCiz(); hazneCiz([]); baglan();
setInterval(tazelikCiz, 1000);
setInterval(async () => {
  try { const y = await api('/api/durum'); if (akis.readyState === EventSource.OPEN) kopukYap(false); durumAl(y); }
  catch (e) { if (!e.kod || e.kod >= 500) kopukYap(true); }
}, YOKLAMA_MS);
setInterval(() => { if (!document.hidden && !kopuk) grafikGetir(); }, GRAFIK_MS);
