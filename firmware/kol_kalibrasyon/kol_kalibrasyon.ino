// Kol kalibrasyon kodu: 4 servoyu Seri Port Ekranından tek tek, yavaşça sürer.
// Amaç: her eklemin güvenli sınırlarını ve kayıtlı konumları (bekleme, cep, hazne) bulmak.
//
// Bağlantı (spesifikasyon 2A.3, ESP32 #1):
//   taban  -> GPIO 17     omuz -> GPIO 18     dirsek -> GPIO 19     tutucu -> GPIO 23
//   Servoların 5 V'u XL4016'dan gelir (önce multimetreyle 5,0 V'a ayarla), ESP32'den DEĞİL.
//   XL4016 GND'si ile ESP32 GND'si birbirine bağlı olmalı.
//
// Komutlar (Seri Port Ekranı 115200 baud, satır sonu: "Newline"):
//   t 100    taban 100 dereceye       o 80    omuz 80 dereceye
//   d 95     dirsek 95 dereceye       k 30    tutucu (kıskaç) 30 dereceye
//   orta     hepsi 90 dereceye        durum   şu anki açılar
//   hiz 30   hız (derece/saniye, 5-120)
#include <ESP32Servo.h>

struct Joint {
  const char* name;
  char key;
  int pin;
  int minUs, maxUs;     // servonun 0 ve 180 derece darbe genişliği
  int lowDeg, highDeg;  // yazılım sınırı: ilk denemede dar, kol gözlendikçe genişletilir
  float current;        // şu anki açı
  int target;           // gidilecek açı
  Servo servo;
};

// İlk sınırlar bilerek dar (90 ± 40). Kol bir yere çarpmadan gidebiliyorsa sınırı burada genişlet.
Joint joints[] = {
  {"taban",  't', 17, 500, 2500, 50, 130, 90, 90},
  {"omuz",   'o', 18, 500, 2500, 50, 130, 90, 90},
  {"dirsek", 'd', 19, 500, 2500, 50, 130, 90, 90},
  {"tutucu", 'k', 23, 500, 2400, 50, 130, 90, 90},
};
const int JOINT_COUNT = sizeof(joints) / sizeof(joints[0]);

float speedDegPerSec = 30;          // yavaş başla; MG996R yüksüz ~300 derece/sn yapabilir
const unsigned long STEP_MS = 20;   // 50 Hz: servonun kendi yenileme hızı
unsigned long lastStep = 0;

void printState() {
  for (int i = 0; i < JOINT_COUNT; i++) {
    Serial.printf("%s=%d (%d-%d)  ", joints[i].name, (int)round(joints[i].current), joints[i].lowDeg, joints[i].highDeg);
  }
  Serial.printf(" hiz=%d\n", (int)speedDegPerSec);
}

void setTarget(char key, int angle) {
  for (int i = 0; i < JOINT_COUNT; i++) {
    if (joints[i].key != key) continue;
    int limited = constrain(angle, joints[i].lowDeg, joints[i].highDeg);
    if (limited != angle) Serial.printf("%s sinirda: %d yerine %d\n", joints[i].name, angle, limited);
    joints[i].target = limited;
    return;
  }
  Serial.println("Bilinmeyen eklem (t, o, d, k)");
}

void handleCommand(String text) {
  text.trim();
  if (text.length() == 0) return;
  if (text == "orta") {
    for (int i = 0; i < JOINT_COUNT; i++) joints[i].target = 90;
  } else if (text == "durum") {
    printState();
  } else if (text.startsWith("hiz ")) {
    speedDegPerSec = constrain(text.substring(4).toInt(), 5, 120);
    printState();
  } else if (text.length() >= 3 && text.charAt(1) == ' ') {
    setTarget(text.charAt(0), text.substring(2).toInt());
  } else {
    Serial.println("Komutlar: t/o/d/k <aci>, orta, durum, hiz <derece/sn>");
  }
}

// Her 20 ms'de her eklemi hedefe doğru bir adım yaklaştırır: kol sıçramaz, yavaş gider.
void stepJoints() {
  float maxStep = speedDegPerSec * STEP_MS / 1000.0;
  for (int i = 0; i < JOINT_COUNT; i++) {
    float diff = joints[i].target - joints[i].current;
    if (fabs(diff) < 0.01) continue;
    joints[i].current += constrain(diff, -maxStep, maxStep);
    joints[i].servo.write((int)round(joints[i].current));
    if (fabs(joints[i].target - joints[i].current) < 0.01) {
      Serial.printf("%s %d dereceye geldi\n", joints[i].name, joints[i].target);
    }
  }
}

void setup() {
  Serial.begin(115200);
  // Açılışta her servoya önce orta konum yazılır (montajda kol 90 derecede hizalandı).
  for (int i = 0; i < JOINT_COUNT; i++) {
    joints[i].servo.setPeriodHertz(50);
    joints[i].servo.attach(joints[i].pin, joints[i].minUs, joints[i].maxUs);
    joints[i].servo.write(90);
    delay(300);   // servolar sırayla kalkar: güç kaynağı aynı anda 4 kalkış akımı görmez
  }
  Serial.println("Kol hazir, hepsi 90 derecede.");
  Serial.println("Komutlar: t/o/d/k <aci>, orta, durum, hiz <derece/sn>");
  printState();
}

void loop() {
  if (Serial.available()) handleCommand(Serial.readStringUntil('\n'));
  if (millis() - lastStep >= STEP_MS) {
    lastStep = millis();
    stepJoints();
  }
}
