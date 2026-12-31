// Oda kartı (ESP32 #2) deneme kodu: takılan parçaları tek tek denetler. Kütüphane gerekmez.
//
// Bağlantı (spesifikasyon 2A.3): SDA -> GPIO 21, SCL -> GPIO 22, buzzer -> GPIO 19, LED -> GPIO 18
//   DHT22 veri -> GPIO 4 (veri ile 3V3 arası 10K; modülde hazır)
//   ADXL345 0x53 (CS -> 3V3, SDO -> GND), INA219 0x40, OLED 0x3C
// Her 2 saniyede I2C hattını tarar, bulunan sensörlerin değerlerini yazar.
// Komutlar (115200 baud, satır sonu Newline): buzzer (aktif buzzer)   bip (pasif buzzer)   led

#include <Wire.h>

const int SDA_PIN = 21;
const int SCL_PIN = 22;
const int BUZZER_PIN = 19;
const int LED_PIN = 18;
const int DHT_PIN = 4;
const uint8_t ADXL_ADDR = 0x53;
const uint8_t INA_ADDR = 0x40;
const uint8_t OLED_ADDR = 0x3C;
const uint8_t ADXL_DEVID = 0xE5;
const unsigned long REPORT_MS = 2000;
const int PULSE_MS = 300;
unsigned long lastReport = 0;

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

void reportAdxl() {
  uint8_t id = 0, raw[6];
  if (!readRegs(ADXL_ADDR, 0x00, &id, 1) || id != ADXL_DEVID) {
    Serial.printf("  ADXL345: kimlik yanlis (0x%02X)\n", id);
    return;
  }
  writeReg(ADXL_ADDR, 0x31, 0x08);   // tam çözünürlük, +-2 g
  writeReg(ADXL_ADDR, 0x2D, 0x08);   // ölçüm açık
  delay(20);
  if (!readRegs(ADXL_ADDR, 0x32, raw, 6)) return;
  float g[3];
  for (int i = 0; i < 3; i++) g[i] = (int16_t)(raw[2 * i] | raw[2 * i + 1] << 8) * 0.0039f;
  Serial.printf("  ADXL345 TAMAM  x=%.2f y=%.2f z=%.2f g\n", g[0], g[1], g[2]);
}

void reportIna() {
  uint8_t bus[2], shunt[2];
  if (!readRegs(INA_ADDR, 0x02, bus, 2) || !readRegs(INA_ADDR, 0x01, shunt, 2)) return;
  float volts = ((bus[0] << 8 | bus[1]) >> 3) * 0.004f;
  float milliAmps = (int16_t)(shunt[0] << 8 | shunt[1]) * 0.1f;   // 10 uV / 0,1 ohm
  Serial.printf("  INA219 TAMAM  %.2f V  %.1f mA\n", volts, milliAmps);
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
const int OLED_TEMP_PAGE = 1;
const int OLED_HUM_PAGE = 5;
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

void showDht(bool ok, float temp, float hum) {
  if (!oledReady) return;
  char line[24];
  snprintf(line, sizeof(line), "SICAK %4.1f", temp);
  oledLine(OLED_TEMP_PAGE, ok ? line : "SICAK  -");
  snprintf(line, sizeof(line), "NEM  %%%4.1f", hum);
  oledLine(OLED_HUM_PAGE, ok ? line : "NEM    -");
}

// DHT22: her bit bir yüksek darbe; ~26 us = 0, ~70 us = 1. Son bayt sağlama toplamı.
bool readDht(float& temp, float& hum) {
  uint8_t data[5] = {0};
  pinMode(DHT_PIN, OUTPUT);
  digitalWrite(DHT_PIN, LOW);
  delay(2);
  pinMode(DHT_PIN, INPUT_PULLUP);
  if (pulseIn(DHT_PIN, HIGH, 1000) == 0) { Serial.println("  DHT22: cevap yok"); return false; }
  if (digitalRead(DHT_PIN) == HIGH) { Serial.println("  DHT22: cevap yok"); return false; }
  for (int i = 0; i < 40; i++) {
    unsigned long us = pulseIn(DHT_PIN, HIGH, 1000);
    if (us == 0) { Serial.printf("  DHT22: %d bitte kesildi\n", i); return false; }
    data[i / 8] = data[i / 8] << 1 | (us > 48);
  }
  if ((uint8_t)(data[0] + data[1] + data[2] + data[3]) != data[4]) { Serial.println("  DHT22: saglama hatasi"); return false; }
  temp = ((data[2] & 0x7F) << 8 | data[3]) * 0.1f;
  if (data[2] & 0x80) temp = -temp;
  hum = (data[0] << 8 | data[1]) * 0.1f;
  Serial.printf("  DHT22 TAMAM  %.1f C  nem %%%.1f\n", temp, hum);
  return true;
}

void report() {
  Serial.println("--- I2C taramasi");
  int found = 0;
  for (uint8_t addr = 0x08; addr < 0x78; addr++) {
    if (!present(addr)) continue;
    found++;
    Serial.printf("  bulundu: 0x%02X\n", addr);
    if (addr == ADXL_ADDR) reportAdxl();
    if (addr == INA_ADDR) reportIna();
    if (addr == OLED_ADDR) Serial.println("  OLED TAMAM");
  }
  if (!found) Serial.println("  hicbir sey yok");
  bool oledFound = present(OLED_ADDR);
  if (oledFound && !oledReady) oledBegin();   // ilk kez ya da kopup geri gelince yeniden kur
  oledReady = oledFound;
  float temp = 0, hum = 0;
  bool ok = readDht(temp, hum);
  showDht(ok, temp, hum);
}

void pulse(int pin) {
  digitalWrite(pin, HIGH);
  delay(PULSE_MS);
  digitalWrite(pin, LOW);
}

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.setTimeOut(50);
  Serial.println("Oda karti deneme kodu hazir");
}

void loop() {
  if (Serial.available()) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    if (cmd == "buzzer") pulse(BUZZER_PIN);
    if (cmd == "bip") {
      tone(BUZZER_PIN, 2000, PULSE_MS);
      delay(PULSE_MS);
      noTone(BUZZER_PIN);
      pinMode(BUZZER_PIN, OUTPUT);
    }
    if (cmd == "led") pulse(LED_PIN);
  }
  if (millis() - lastReport >= REPORT_MS) {
    lastReport = millis();
    report();
  }
}
