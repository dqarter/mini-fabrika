// Oda kartı (ESP32 #2): deprem, enerji, sıcaklık/nem, OLED ve alarm.
// Mesajlar Wi-Fi üzerinden MQTT ile gider gelir (server/SOZLESME.md); denemede USB'den de yazılabilir.
//
// Bağlantı: SDA 21, SCL 22 (ADXL345 0x53, INA219 0x40, OLED 0x3C), DHT22 4, buzzer 19, LED 18

#include <Wire.h>
#include <FabrikaAg.h>

const int SDA_PIN = 21;
const int SCL_PIN = 22;
const int BUZZER_PIN = 19;   // aktif buzzer: HIGH = öter
const int LED_PIN = 18;
const int DHT_PIN = 4;
const uint8_t ADXL_ADDR = 0x53;
const uint8_t INA_ADDR = 0x40;
const uint8_t OLED_ADDR = 0x3C;
const uint8_t ADXL_DEVID = 0xE5;

const unsigned long QUAKE_READ_MS = 20;
const unsigned long REPORT_MS = 1000;
const unsigned long CLIMATE_MS = 2500;      // DHT22 en sık 2 saniyede bir okunur
const int CLIMATE_MISS_MAX = 4;             // tek tük okuma hatası (Wi-Fi kesmesi) değeri silmesin
const unsigned long BLINK_MS = 400;
const unsigned long SETTLE_MS = 4000;       // açılışta ve sensör dönünce ölçüm oturana kadar alarm yok
const float QUAKE_G = 0.35f;                // yer çekiminden sapma eşiği (makette denenip ayarlanacak)
const int QUAKE_HITS = 3;                   // QUAKE_WINDOW_MS içinde bu kadar aşım: tek darbe alarm vermez
const unsigned long QUAKE_WINDOW_MS = 600;
const float GRAVITY_FILTER = 0.02f;         // yavaş ortalama: sensörün duruş açısı kendiliğinden öğrenilir

bool alarmActive = false;
char alarmType[12] = "";
bool alarmFromPanel = false;
float gravity[3] = {0, 0, 0};
bool adxlReady = false;
unsigned long adxlSince = 0;
float peakG = 0;                            // son rapordan beri en büyük sapma
int quakeHits = 0;
unsigned long firstHit = 0;
bool climateOk = false;
int climateMisses = 0;
float tempC = 0, humidity = 0;
bool energyOk = false;
float volts = 0, amps = 0;
unsigned long lastQuake = 0, lastReport = 0, lastClimate = 0;
String rx;

bool present(uint8_t addr) {
  Wire.beginTransmission(addr);
  return Wire.endTransmission() == 0;
}

void writeReg(uint8_t addr, uint8_t reg, uint8_t value) {
  Wire.beginTransmission(addr);
  Wire.write(reg);
  Wire.write(value);
  Wire.endTransmission();
}

bool readRegs(uint8_t addr, uint8_t reg, uint8_t* out, int count) {
  Wire.beginTransmission(addr);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom((int)addr, count) != count) return false;
  for (int i = 0; i < count; i++) out[i] = Wire.read();
  return true;
}

// OLED (SSD1306, 128x64): 5x7 yazı iki kat büyütülür, satıra 10 harf sığar.
struct Glyph { char c; uint8_t col[5]; };
const Glyph FONT[] = {
  {'0', {0x3E, 0x51, 0x49, 0x45, 0x3E}}, {'1', {0x00, 0x42, 0x7F, 0x40, 0x00}}, {'2', {0x42, 0x61, 0x51, 0x49, 0x46}},
  {'3', {0x21, 0x41, 0x45, 0x4B, 0x31}}, {'4', {0x18, 0x14, 0x12, 0x7F, 0x10}}, {'5', {0x27, 0x45, 0x45, 0x45, 0x39}},
  {'6', {0x3C, 0x4A, 0x49, 0x49, 0x30}}, {'7', {0x01, 0x71, 0x09, 0x05, 0x03}}, {'8', {0x36, 0x49, 0x49, 0x49, 0x36}},
  {'9', {0x06, 0x49, 0x49, 0x29, 0x1E}}, {'A', {0x7E, 0x11, 0x11, 0x11, 0x7E}}, {'C', {0x3E, 0x41, 0x41, 0x41, 0x22}},
  {'E', {0x7F, 0x49, 0x49, 0x49, 0x41}}, {'I', {0x00, 0x41, 0x7F, 0x41, 0x00}}, {'K', {0x7F, 0x08, 0x14, 0x22, 0x41}},
  {'M', {0x7F, 0x02, 0x0C, 0x02, 0x7F}}, {'N', {0x7F, 0x04, 0x08, 0x10, 0x7F}}, {'O', {0x3E, 0x41, 0x41, 0x41, 0x3E}},
  {'S', {0x46, 0x49, 0x49, 0x49, 0x31}}, {'Y', {0x07, 0x08, 0x70, 0x08, 0x07}}, {'%', {0x23, 0x13, 0x08, 0x64, 0x62}},
  {'.', {0x00, 0x60, 0x60, 0x00, 0x00}}, {'-', {0x08, 0x08, 0x08, 0x08, 0x08}},
};
const int OLED_CHARS = 10;
bool oledReady = false;

void oledCommands(const uint8_t* cmds, int count) {
  Wire.beginTransmission(OLED_ADDR);
  Wire.write(0x00);
  Wire.write(cmds, count);
  Wire.endTransmission();
}

void oledCursor(int page) {
  uint8_t cmds[] = {(uint8_t)(0xB0 | page), 0x00, 0x10};
  oledCommands(cmds, sizeof(cmds));
}

void oledBegin() {
  const uint8_t init[] = {0xAE, 0xD5, 0x80, 0xA8, 0x3F, 0xD3, 0x00, 0x40, 0x8D, 0x14, 0x20, 0x02, 0xA1,
                          0xC8, 0xDA, 0x12, 0x81, 0x7F, 0xD9, 0xF1, 0xDB, 0x40, 0xA4, 0xA6};
  oledCommands(init, sizeof(init));
  for (int page = 0; page < 8; page++) {
    oledCursor(page);
    for (int block = 0; block < 8; block++) {
      Wire.beginTransmission(OLED_ADDR);
      Wire.write(0x40);
      for (int i = 0; i < 16; i++) Wire.write(0x00);
      Wire.endTransmission();
    }
  }
  const uint8_t on = 0xAF;
  oledCommands(&on, 1);
}

// 5x7 sütunun üst ya da alt yarısını dikeyde iki katına çıkarır
uint8_t stretchHalf(uint8_t column, int half) {
  uint8_t out = 0;
  for (int bit = 0; bit < 4; bit++) {
    if (column >> (bit + 4 * half) & 1) out |= 3 << (2 * bit);
  }
  return out;
}

void oledLine(int page, const char* text) {
  int length = strlen(text);
  for (int half = 0; half < 2; half++) {
    oledCursor(page + half);
    for (int i = 0; i < OLED_CHARS; i++) {
      const uint8_t* col = nullptr;
      for (const Glyph& g : FONT) if (i < length && g.c == text[i]) col = g.col;
      Wire.beginTransmission(OLED_ADDR);
      Wire.write(0x40);
      for (int c = 0; c < 6; c++) {
        uint8_t b = col && c < 5 ? stretchHalf(col[c], half) : 0;
        Wire.write(b);
        Wire.write(b);
      }
      Wire.endTransmission();
    }
  }
}

// DHT22: her bit bir yüksek darbe; ~26 us = 0, ~70 us = 1. Son bayt sağlama toplamı.
bool readDht(float& temp, float& hum) {
  uint8_t data[5] = {0};
  pinMode(DHT_PIN, OUTPUT);
  digitalWrite(DHT_PIN, LOW);
  delay(2);
  pinMode(DHT_PIN, INPUT_PULLUP);
  if (pulseIn(DHT_PIN, HIGH, 1000) == 0) { return false; }
  if (digitalRead(DHT_PIN) == HIGH) { return false; }
  for (int i = 0; i < 40; i++) {
    unsigned long us = pulseIn(DHT_PIN, HIGH, 1000);
    if (us == 0) { return false; }
    data[i / 8] = data[i / 8] << 1 | (us > 48);
  }
  if ((uint8_t)(data[0] + data[1] + data[2] + data[3]) != data[4]) { return false; }
  temp = ((data[2] & 0x7F) << 8 | data[3]) * 0.1f;
  if (data[2] & 0x80) temp = -temp;
  hum = (data[0] << 8 | data[1]) * 0.1f;
  return true;
}


void publishAlarm(float g) {
  if (alarmActive) ag::publish("fabrika/yangin/alarm", "{\"durum\":\"aktif\",\"tip\":\"%s\",\"kaynak\":\"%s\",\"ivmeG\":%.2f}", alarmType, alarmFromPanel ? "panel" : "ADXL345", g);
}

void setAlarm(bool active, const char* type) {
  alarmActive = active;
  strlcpy(alarmType, type, sizeof(alarmType));
  if (!active) {
    digitalWrite(BUZZER_PIN, LOW);
    digitalWrite(LED_PIN, LOW);
    quakeHits = 0;
    adxlSince = millis();   // alarm kalkınca hemen yeniden tetiklenmesin
  }
}

void readQuake(unsigned long now) {
  if (!adxlReady) {
    uint8_t id = 0;
    if (!readRegs(ADXL_ADDR, 0x00, &id, 1) || id != ADXL_DEVID) return;
    writeReg(ADXL_ADDR, 0x31, 0x08);   // tam çözünürlük, +-2 g
    writeReg(ADXL_ADDR, 0x2D, 0x08);   // ölçüm açık
    gravity[0] = gravity[1] = gravity[2] = 0;
    adxlReady = true;
    adxlSince = now;
    return;
  }
  uint8_t raw[6];
  if (!readRegs(ADXL_ADDR, 0x32, raw, 6)) { adxlReady = false; return; }
  float g[3], sum = 0;
  bool first = gravity[0] == 0 && gravity[1] == 0 && gravity[2] == 0;
  for (int i = 0; i < 3; i++) {
    g[i] = (int16_t)(raw[2 * i] | raw[2 * i + 1] << 8) * 0.0039f;
    if (first) gravity[i] = g[i];
    float d = g[i] - gravity[i];
    sum += d * d;
    gravity[i] += GRAVITY_FILTER * d;
  }
  float shake = sqrtf(sum);
  if (now - adxlSince < SETTLE_MS) return;
  peakG = max(peakG, shake);
  if (alarmActive || shake < QUAKE_G) return;
  if (quakeHits == 0 || now - firstHit > QUAKE_WINDOW_MS) { quakeHits = 0; firstHit = now; }
  if (++quakeHits >= QUAKE_HITS) {
    setAlarm(true, "deprem");
    alarmFromPanel = false;
    publishAlarm(shake);
  }
}

void readEnergy() {
  uint8_t bus[2], shunt[2];
  energyOk = readRegs(INA_ADDR, 0x02, bus, 2) && readRegs(INA_ADDR, 0x01, shunt, 2);
  if (!energyOk) return;
  volts = ((bus[0] << 8 | bus[1]) >> 3) * 0.004f;
  amps = (int16_t)(shunt[0] << 8 | shunt[1]) * 0.0001f;   // 10 uV / 0,1 ohm
}

void updateOled() {
  bool found = present(OLED_ADDR);
  if (found && !oledReady) oledBegin();   // ilk kez ya da kopup geri gelince
  oledReady = found;
  if (!found) return;
  char line[24];
  if (alarmActive) {
    oledLine(0, "  ALARM");
    oledLine(3, strcmp(alarmType, "deprem") == 0 ? "  DEPREM" : "  YANGIN");
    oledLine(6, "");
    return;
  }
  snprintf(line, sizeof(line), "SICAK %4.1f", tempC);
  oledLine(0, climateOk ? line : "SICAK  -");
  snprintf(line, sizeof(line), "NEM  %%%4.1f", humidity);
  oledLine(3, climateOk ? line : "NEM    -");
  snprintf(line, sizeof(line), "%4.1fV %3.1fW", volts, fabsf(volts * amps));
  oledLine(6, energyOk ? line : "GUC    -");
}

void report() {
  readEnergy();
  char climate[48] = "", shake[32] = "";
  if (climateOk) snprintf(climate, sizeof(climate), "\"sicaklik\":%.1f,\"nem\":%.1f", tempC, humidity);
  if (adxlReady) snprintf(shake, sizeof(shake), "%s\"titresimG\":%.3f", climateOk ? "," : "", peakG);
  ag::publish("fabrika/server/sensor", "{%s%s}", climate, shake);
  peakG = 0;
  if (energyOk) ag::publish("fabrika/enerji/olcum", "{\"gerilim\":%.2f,\"akim\":%.3f,\"guc\":%.2f}", volts, amps, volts * amps);
  updateOled();
}

void handleLine(const String& line) {
  if (line == "kimlik") { Serial.println("# kart=oda"); return; }
  if (!line.startsWith("fabrika/yangin/alarm ")) return;
  if (line.indexOf("\"normal\"") >= 0) setAlarm(false, "");
  else if (line.indexOf("\"aktif\"") >= 0 && !alarmActive) {   // kendi alarmı MQTT'den geri gelir: yok say
    setAlarm(true, line.indexOf("\"deprem\"") >= 0 ? "deprem" : "yangin");
    alarmFromPanel = true;
  }
}

void readSerial() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') { rx.trim(); handleLine(rx); rx = ""; }
    else if (rx.length() < 256) rx += c;
  }
}

const char* const SUBSCRIBE_TO[] = {"fabrika/yangin/alarm"};

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, LOW);
  digitalWrite(LED_PIN, LOW);
  Wire.begin(SDA_PIN, SCL_PIN, 400000);
  Wire.setTimeOut(20);
  Serial.println("# kart=oda");
  ag::begin(SUBSCRIBE_TO, 1);
}

void loop() {
  readSerial();
  ag::Message m;
  while (ag::receive(m)) handleLine(String(m.topic) + " " + m.json);
  if (ag::connectedNow()) publishAlarm(0);   // alarm sürerken ağ geri geldiyse yeniden bildir
  unsigned long now = millis();
  if (now - lastQuake >= QUAKE_READ_MS) { lastQuake = now; readQuake(now); }
  if (now - lastClimate >= CLIMATE_MS) {
    lastClimate = now;
    float t, h;
    if (readDht(t, h)) { tempC = t; humidity = h; climateOk = true; climateMisses = 0; }
    else if (++climateMisses >= CLIMATE_MISS_MAX) climateOk = false;
  }
  if (now - lastReport >= REPORT_MS) { lastReport = now; report(); }
  if (alarmActive) {
    bool on = now / BLINK_MS % 2 == 0;
    digitalWrite(LED_PIN, on);
    digitalWrite(BUZZER_PIN, on);
  }
}
