// Tek servo deneme kodu: Seri Port Ekranından açı yazılır (0-180), servo o açıya gider.
// Bağlantı: sinyal GPIO 23, servo GND ile ESP32 GND ortak.
#include <ESP32Servo.h>

const int SERVO_PIN = 23;
const int PULSE_MIN_US = 500;    // SG90: 0 derece
const int PULSE_MAX_US = 2400;   // SG90: 180 derece
const int CENTER_US = 1500;      // MG996R ve SG90 orta nokta (90 derece): montajda kol bu konumda hizalanır

Servo servo;

void setup() {
  Serial.begin(115200);
  servo.attach(SERVO_PIN, PULSE_MIN_US, PULSE_MAX_US);
  servo.writeMicroseconds(CENTER_US);
  Serial.println("Orta konum (1500 us). Aci yaz (0-180):");
}

void loop() {
  if (!Serial.available()) return;
  String text = Serial.readStringUntil('\n');
  text.trim();
  if (text.length() == 0) return;
  int angle = text.toInt();
  if (angle < 0 || angle > 180) {
    Serial.println("Gecersiz aci");
    return;
  }
  servo.write(angle);
  Serial.print("Aci: ");
  Serial.println(angle);
}
