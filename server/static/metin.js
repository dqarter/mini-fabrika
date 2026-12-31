// Biçimleme ve durum metinleri. Sunucudan gelen kodlar burada düz Türkçeye çevrilir.
export const YOK = '—';
export const sayi = (v, k = 0) => typeof v === 'number' && isFinite(v)
  ? v.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k }) : YOK;
export const yuzde = (v, k = 0) => typeof v === 'number' && isFinite(v) ? '%' + sayi(v * 100, k) : YOK;

const iki = n => String(n).padStart(2, '0');
export function saat(iso, saniye = true) {
  const t = new Date(iso);
  if (!iso || isNaN(t)) return YOK;
  const s = `${iki(t.getHours())}:${iki(t.getMinutes())}` + (saniye ? ':' + iki(t.getSeconds()) : '');
  return t.toDateString() === new Date().toDateString() ? s
    : t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' ' + s;
}

export const BANT = {
  calisiyor: 'Çalışıyor', durdu: 'Durdu', ir_algiladi: 'Ürün algılandı', istasyonda_durdu: 'Ürün istasyonda',
  cep_dolu_bekliyor: 'Cep dolu, bekliyor', itici_ileri: 'İtici ileri', itici_hazir: 'İtici hazır',
  karar_zaman_asimi: 'Karar süresi doldu', alarm_durdu: 'Alarm nedeniyle durdu',
};
export const KOL = {
  kapali: 'Kapalı', hazir: 'Hazır', mesgul: 'Çalışıyor', urun_tutuldu: 'Ürün tutuldu', tamam: 'Taşıma tamam',
  tekrar_deniyor: 'Tekrar deniyor', ariza: 'Arıza', alarm_durdu: 'Alarm nedeniyle durdu',
};
export const CEP = { bos: 'Boş', dolu: 'Ürün var' };
export const ALARM = { yangin: 'Yangın alarmı', deprem: 'Deprem alarmı' };
export const KAYNAK = { panel: 'panel', yolo: 'yapay zekâ', renk: 'renk kuralı' };
export const SEVIYE = { bilgi: 'Bilgi', uyari: 'Uyarı', alarm: 'Alarm' };
export const cevir = (tablo, kod) => kod == null ? YOK : (tablo[kod] ?? String(kod));

const CUMLE = {
  calisiyor: ['Bant çalışıyor', 'Kameranın önüne yeni ürün bekleniyor.'],
  durdu: ['Hat duruyor', 'Bant başlatılınca üretim devam eder.'],
  ir_algiladi: ['Ürün algılandı', 'Ürün kameranın altına yaklaşıyor.'],
  istasyonda_durdu: ['Ürün denetimde', 'Bant durdu, sağlam ya da hatalı kararı bekleniyor.'],
  cep_dolu_bekliyor: ['Alma cebi dolu', 'Bant, kolun cebi boşaltmasını bekliyor.'],
  itici_ileri: ['Sağlam ürün ayrılıyor', 'İtici, ürünü alma cebine itiyor.'],
  itici_hazir: ['İtici yerine döndü', 'Hat sıradaki ürüne hazır.'],
  karar_zaman_asimi: ['Karar süresi doldu', 'Ürün hatalı sayıldı ve bozuk kutusuna gidiyor.'],
  alarm_durdu: ['Hat alarm nedeniyle durdu', 'Bant, alarm kaldırılmadan başlatılamaz.'],
};
const KOL_CUMLE = {
  mesgul: 'Kol çalışıyor.', urun_tutuldu: 'Kol ürünü hazneye taşıyor.',
  tekrar_deniyor: 'Kol ürünü tutamadı, yeniden deniyor.', ariza: 'Kol arıza bildirdi.',
};

/** Hattın şu anki durumu: [başlık, açıklama] */
export function hatCumlesi(d, tazelik) {
  if (tazelik === 'kopuk') return ['Sunucuya ulaşılamıyor', 'Bağlantı kurulunca hattın durumu yeniden görünecek.'];
  if (d.alarm?.aktif) return [cevir(ALARM, d.alarm.tip) + ' aktif', 'Alarm kaldırılmadan bant ve kol çalıştırılamaz.'];
  if (tazelik === 'yok') return ['Hat kartı bağlı değil', 'ESP32 #1 açılıp ağa bağlanınca hattın durumu burada görünür.'];
  if (tazelik === 'eski') return ['Hattan veri gelmiyor', 'ESP32 #1 bağlı ama son 10 saniyede veri göndermedi.'];
  const c = CUMLE[d.bant?.durum];
  if (!c) return d.bant?.durum ? [d.bant.durum, ''] : ['Hat bilgisi bekleniyor', 'Kart bağlı, ilk durum mesajı henüz gelmedi.'];
  const k = KOL_CUMLE[d.kol?.durum];
  return [c[0], k ? `${c[1]} ${k}` : c[1]];
}

export const HATA = {
  400: 'Komut geçersiz bulundu.', 403: 'Bu işlem için yetkiniz yok.',
  409: 'Komut şu an uygulanamaz.', 503: 'Kart ya da servis bağlı değil, komut gönderilemedi.',
};
