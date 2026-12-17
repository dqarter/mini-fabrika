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

const int PIN = 33;
const float RATIO = 4.0;   // (22K * 3 + 22K) / 22K

void setup() {
  Serial.begin(115200);
  analogSetPinAttenuation(PIN, ADC_11db);   // 0-3,1 V arası okur
  Serial.println("Voltmetre: GPIO 33, bolucu 4:1");
}

void loop() {
  long sum = 0;
  for (int i = 0; i < 64; i++) sum += analogReadMilliVolts(PIN);   // 64 okumanın ortalaması: gürültü azalır
  float volts = sum / 64.0 / 1000.0 * RATIO;
  Serial.printf("%.2f V", volts);
  if (volts > 4.8 && volts < 5.2) Serial.print("   <- servo icin uygun");
  Serial.println();
  delay(500);
}
