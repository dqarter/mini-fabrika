// Multimetre yokken regülatör çıkışını ölçmek için: ESP32 voltmetre.
// Ölçülen gerilim gerilim bölücüyle 4'te 1'e indirilip GPIO 33'e verilir (12 V -> 3 V).
//
// Bağlantı (22K dirençlerle, 4 adet):
//   ölçülecek + ---[22K]---[22K]---[22K]---+--- GPIO 33
//                                          |
//                                        [22K]
//                                          |
//   ölçülecek - (GND) ------------------- ESP32 GND
//
// Doğruluk yaklaşık ±%3 (5,0 V'ta ±0,15 V). Servo için 4,8-5,2 V yeterli.
// 12 V'u aşan bir gerilim ölçme: pin 3,3 V'u geçer, ESP32 zarar görebilir.
//
// Bağlantı denetimi: son 2 saniyenin okumaları birbirinden 0,2 V'tan fazla farklıysa ölçüm
// "KARARSIZ" sayılır (pin boşta ya da GND bağlı değil) ve "uygun" yazılmaz.

const int PIN = 33;
const float RATIO = 4.0;          // (22K * 3 + 22K) / 22K
const int HISTORY = 4;            // 4 okuma x 0,5 sn = 2 sn
const float STABLE_SPREAD = 0.2;  // volt

float history[HISTORY];
int count = 0;

float readVolts() {
  long sum = 0;
  for (int i = 0; i < 64; i++) sum += analogReadMilliVolts(PIN);   // 64 okumanın ortalaması
  return sum / 64.0 / 1000.0 * RATIO;
}

void setup() {
  Serial.begin(115200);
  analogSetPinAttenuation(PIN, ADC_11db);   // 0-3,1 V arası okur
  Serial.println("Voltmetre: GPIO 33, bolucu 4:1");
}

void loop() {
  float volts = readVolts();
  history[count % HISTORY] = volts;
  count++;

  float lo = volts, hi = volts;
  int n = min(count, HISTORY);
  for (int i = 0; i < n; i++) {
    lo = min(lo, history[i]);
    hi = max(hi, history[i]);
  }

  Serial.printf("%.2f V", volts);
  if (n < HISTORY) {
    Serial.print("   (olculuyor...)");
  } else if (hi - lo > STABLE_SPREAD) {
    Serial.print("   KARARSIZ: pin bosta. GND ve 33 kablosunu kontrol et");
  } else if (volts < 0.8) {
    Serial.print("   gerilim yok (adaptor takili mi, OUT ucundan mi aliyorsun?)");
  } else if (volts > 4.8 && volts < 5.2) {
    Serial.print("   <- servo icin uygun");
  }
  Serial.println();
  delay(500);
}
