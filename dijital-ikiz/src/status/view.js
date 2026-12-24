// Durum sayfası görünümü. Yalnızca DOM metni ve sınıfları güncellenir.
// Mesaj verisi her zaman textContent ile yazılır.

const NO_VALUE = '—';

const BELT_EVENT_LABELS = {
  calisiyor: 'Bant çalıştı',
  durdu: 'Bant durduruldu',
  sifirlandi: 'Sıfırlandı',
  hiz_degisti: 'Hız değişti',
  urun_kondu: 'Ürün kondu',
  giris_dolu: 'Giriş dolu',
  ir_algiladi: 'Sensör ürünü gördü',
  istasyonda_durdu: 'Ürün istasyonda',
  itici_ileri: 'İtici ileri',
  itici_hazir: 'İtici hazır',
  cep_dolu_bekliyor: 'Cep dolu, bekliyor',
  hatali_devam: 'Hatalı ürün geçti',
  karar_zaman_asimi: 'Karar gelmedi',
  kutuya_dustu: 'Bozuk kutusuna düştü',
  alarm_durdu: 'Alarmla durdu',
};

const ARM_LABELS = {
  hazir: 'Hazır',
  mesgul: 'Meşgul',
  urun_tutuldu: 'Ürün tutuluyor',
  tekrar_deniyor: 'Tekrar deniyor',
  tamam: 'Tamam',
  ariza: 'Arıza',
  alarm_durdu: 'Alarm nedeniyle durdu',
};
const ARM_BAD = new Set(['ariza', 'alarm_durdu']);
const ARM_WARN = new Set(['tekrar_deniyor']);

const ALARM_LABELS = { yangin: 'Yangın alarmı', deprem: 'Deprem alarmı' };

// Sayı biçimi: Türkçe ondalık virgülü, değer yoksa "—"
function num(value, digits, unit = '') {
  if (!Number.isFinite(value)) return NO_VALUE;
  const text = value.toLocaleString('tr-TR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${text}${unit}`;
}

function onOff(value, onText, offText) {
  if (typeof value !== 'boolean') return NO_VALUE;
  return value ? onText : offText;
}

function timeOfDay(ms) {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return NO_VALUE;
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

function payloadText(payload) {
  try {
    return JSON.stringify(payload) ?? '';
  } catch {
    return '[okunamadı]';
  }
}

export function createStatusView(root) {
  const doc = root.ownerDocument;
  const fieldCache = new Map();
  let shownCount = null;

  function field(name) {
    if (!fieldCache.has(name)) {
      fieldCache.set(name, root.querySelector(`[data-field="${name}"]`));
    }
    return fieldCache.get(name);
  }

  function setText(name, text) {
    const node = field(name);
    if (node) node.textContent = text;
  }

  // Ton sınıfı: ok (yeşil), warn (sarı), bad (kırmızı). Her zaman metinle birlikte.
  function setTone(name, tone) {
    const node = field(name);
    if (!node) return;
    node.classList.remove('ok', 'warn', 'bad');
    if (tone) node.classList.add(tone);
  }

  function renderConnection(s, now) {
    const node = field('conn-text');
    if (node) {
      node.classList.remove('ok', 'warn', 'bad');
      if (s.broker === 'kopuk') {
        node.textContent = 'Sunucuya bağlanılamıyor';
        node.classList.add('bad');
      } else if (s.broker === 'baglaniyor') {
        node.textContent = 'Sunucuya bağlanılıyor…';
        node.classList.add('warn');
      } else if (s.broker === 'bagli' && s.twinOnline) {
        node.textContent = 'İkizle haberleşiyor';
        node.classList.add('ok');
      } else if (s.broker === 'bagli') {
        node.textContent = 'Sunucuya bağlı, ikizden mesaj yok';
        node.classList.add('warn');
      } else {
        node.textContent = NO_VALUE;
      }
    }

    if (Number.isFinite(s.lastMessageAt)) {
      const sec = Math.max(0, Math.floor((now - s.lastMessageAt) / 1000));
      setText('last-seen', `Son mesaj: ${sec} sn önce`);
    } else {
      setText('last-seen', `Son mesaj: ${NO_VALUE}`);
    }

    setText(
      'count',
      `Toplam mesaj: ${Number.isFinite(s.messageCount) ? s.messageCount.toLocaleString('tr-TR') : NO_VALUE}`,
    );
  }

  function renderAlarm(alarm) {
    const strip = field('alarm');
    if (!strip) return;
    const active = Boolean(alarm && alarm.active);
    strip.hidden = !active;
    if (active) {
      setText('alarm-text', ALARM_LABELS[alarm.type] ?? 'Alarm');
    }
  }

  function renderBelt(belt) {
    const b = belt ?? {};
    setText('belt-state', onOff(b.running, 'Çalışıyor', 'Durdu'));
    setText('belt-speed', num(b.speed, 1, ' cm/s'));
    setText('belt-event', b.event ? (BELT_EVENT_LABELS[b.event] ?? b.event) : NO_VALUE);
  }

  function renderPocket(pocket) {
    const label = pocket === 'dolu' ? 'Dolu' : pocket === 'bos' ? 'Boş' : NO_VALUE;
    setText('pocket-state', label);
  }

  function renderArm(arm) {
    const a = arm ?? {};
    const state = a.state ?? null;
    setText('arm-state', state ? (ARM_LABELS[state] ?? state) : NO_VALUE);
    setText('arm-detail', a.detail ?? NO_VALUE);
    setTone('arm-state', ARM_BAD.has(state) ? 'bad' : ARM_WARN.has(state) ? 'warn' : '');
  }

  function renderDecision(decision) {
    const d = decision ?? {};
    setText('decision-result', d.result ?? NO_VALUE);
    setTone('decision-result', d.result === 'OK' ? 'ok' : d.result === 'HATALI' ? 'bad' : '');
    setText(
      'decision-confidence',
      Number.isFinite(d.confidence) ? `%${Math.round(d.confidence * 100)}` : NO_VALUE,
    );
    setText('decision-product', Number.isFinite(d.productId) ? String(d.productId) : NO_VALUE);
  }

  function renderRoom(room) {
    const r = room ?? {};
    setText('room-temp', num(r.temperature, 1, ' °C'));
    setText('room-humidity', Number.isFinite(r.humidity) ? `%${num(r.humidity, 0)}` : NO_VALUE);
    setText('room-fan', onOff(r.fan, 'Açık', 'Kapalı'));
    const door = r.door === 'acik' ? 'Açık' : r.door === 'kapali' ? 'Kapalı' : NO_VALUE;
    setText('room-door', door);
    setText('room-vibration', num(r.vibration, 2, ' g'));
  }

  function renderEnergy(energy) {
    const e = energy ?? {};
    setText('energy-voltage', num(e.voltage, 2, ' V'));
    setText('energy-current', num(e.current, 2, ' A'));
    setText('energy-power', num(e.power, 1, ' W'));
  }

  function renderMessages(list) {
    const listEl = field('messages');
    const emptyEl = field('messages-empty');
    if (!listEl) return;

    const items = Array.isArray(list) ? list : [];
    listEl.textContent = '';
    if (emptyEl) emptyEl.hidden = items.length > 0;

    for (const msg of items) {
      const li = doc.createElement('li');

      const head = doc.createElement('div');
      head.className = 'msg-head';

      const time = doc.createElement('span');
      time.className = 'msg-time';
      time.textContent = timeOfDay(msg.at);

      const topic = doc.createElement('span');
      topic.className = 'msg-topic';
      topic.textContent = msg.topic ?? NO_VALUE;

      head.append(time, topic);

      const payload = doc.createElement('code');
      payload.className = 'msg-payload';
      const text = payloadText(msg.payload);
      payload.textContent = text;
      payload.title = text;

      li.append(head, payload);
      listEl.append(li);
    }
  }

  return {
    render(status, nowMs) {
      const s = status ?? {};
      const now = Number.isFinite(nowMs) ? nowMs : Date.now();

      renderConnection(s, now);
      renderAlarm(s.alarm);
      renderBelt(s.belt);
      renderPocket(s.pocket);
      renderArm(s.arm);
      renderDecision(s.decision);
      renderRoom(s.room);
      renderEnergy(s.energy);
      // Liste yalnızca yeni mesaj gelince kurulur (metin seçimi bozulmasın)
      if (s.messageCount !== shownCount) {
        shownCount = s.messageCount;
        renderMessages(s.messages);
      }

      // Haberleşme yoksa değer grupları eski veri olarak gösterilir
      const stale = !s.twinOnline;
      root.querySelectorAll('[data-group]').forEach((group) => {
        group.classList.toggle('stale', stale);
      });
    },
  };
}
