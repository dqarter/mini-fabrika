// Kol kalibrasyon ve güvenli hareket kodu: 4 servoyu Seri Port Ekranından yavaş ve güvenli sürer.
// Amaç: mekanik sınırlara çarpmadan güvenli çalışma zarfını korumak ve konumları kaydetmek.
//
// Bağlantı (spesifikasyon 2A.3, ESP32 #1):
//   taban  -> GPIO 17     omuz -> GPIO 18     dirsek -> GPIO 19     tutucu -> GPIO 23 (SG92R)
//   Servoların 5 V'u ATX PSU +5 V (kırmızı) hattından gelir, ESP32'den DEĞİL.
//   PSU GND'si (siyah) ile ESP32 GND'si birbirine bağlı olmalı; USB takılıyken VIN boş kalır.
//
// Kalibre edilmiş mekanik sınırlar (2026-12-19):
//   - dirsek: 55-105° (108°'de gövdeye çarpıp zorlanıyor)
//   - tutucu: 10-90°  (SG92R üst sınır 90°)
//   - Bağlı paralel-bağ kısıtı: dirsek = 105° iken omuz min 71°  =>  dirsek - omuz <= 34°
//     Algoritma hem hedef seçiminde hem de her 20 ms ara adımda bu kısıtı zorunlu tutar.
//
// Komutlar (Seri Port Ekranı 115200 baud, satır sonu: "Newline"):
//   t 100              taban 100 dereceye      o 80    omuz 80 dereceye
//   d 95               dirsek 95 dereceye      k 60    tutucu 60 dereceye
//   git 90 90 90 90    dört eklemi birden güvenli sırayla hedefe götür (t o d k)
//   orta               hepsi 90 dereceye       durum   şu anki açılar
//   hiz 30             hız (derece/saniye, 5-120)
#include <ESP32Servo.h>

enum JointIdx { J_TABAN = 0, J_OMUZ = 1, J_DIRSEK = 2, J_TUTUCU = 3 };

struct Joint {
  const char* name;
  char key;
  int pin;
  int minUs, maxUs;     // servonun 0 ve 180 derece darbe genişliği
  int lowDeg, highDeg;  // sert yazılım sınırları
  float current;        // şu anki açı
  int target;           // gidilecek açı
  Servo servo;
};

Joint joints[] = {
  {"taban",  't', 17, 500, 2500,  0, 180, 90, 90},
  {"omuz",   'o', 18, 500, 2500,  0, 180, 90, 90}, // bağlı kısıt: omuz >= dirsek - 34
  {"dirsek", 'd', 19, 500, 2500, 55, 105, 90, 90}, // 55-105: 108'de gövdeye çarpıp zorlanıyor
  {"tutucu", 'k', 23, 500, 2400, 10,  90, 90, 90}, // SG92R max 90
};
const int JOINT_COUNT = sizeof(joints) / sizeof(joints[0]);

// Paralel bağ güvenlik zarfı: dirsek=105 iken omuz min 71 => (dirsek - omuz) <= 34°
const int MAX_ELBOW_MINUS_SHOULDER = 34;

float speedDegPerSec = 30;          // yavaş başla; MG996R yüksüz ~300 derece/sn yapabilir
const unsigned long STEP_MS = 20;   // 50 Hz: servonun kendi yenileme hızı
unsigned long lastStep = 0;

int minSafeShoulderFor(int elbowDeg) {
  return max(joints[J_OMUZ].lowDeg, elbowDeg - MAX_ELBOW_MINUS_SHOULDER);
}

int maxSafeElbowFor(int shoulderDeg) {
  return min(joints[J_DIRSEK].highDeg, shoulderDeg + MAX_ELBOW_MINUS_SHOULDER);
}

void printState() {
  for (int i = 0; i < JOINT_COUNT; i++) {
    Serial.printf("%s=%d (%d-%d)  ", joints[i].name, (int)round(joints[i].current), joints[i].lowDeg, joints[i].highDeg);
  }
  Serial.printf(" omuzMin=%d  hiz=%d\n", minSafeShoulderFor((int)round(joints[J_DIRSEK].current)), (int)speedDegPerSec);
}

void setTarget(char key, int angle) {
  for (int i = 0; i < JOINT_COUNT; i++) {
    if (joints[i].key != key) continue;
    int limited = constrain(angle, joints[i].lowDeg, joints[i].highDeg);
    if (limited != angle) {
      Serial.printf("%s sinirda: %d yerine %d\n", joints[i].name, angle, limited);
    }

    // Bağlı omuz-dirsek güvenlik zarfı kontrolü
    if (i == J_OMUZ) {
      int minOmuz = minSafeShoulderFor(joints[J_DIRSEK].target);
      if (limited < minOmuz) {
        Serial.printf("GUVENLIK: dirsek=%d iken omuz min %d (%d reddedildi)\n",
                      joints[J_DIRSEK].target, minOmuz, limited);
        limited = minOmuz;
      }
    } else if (i == J_DIRSEK) {
      int maxDirsek = maxSafeElbowFor(joints[J_OMUZ].target);
      if (limited > maxDirsek) {
        Serial.printf("GUVENLIK: omuz=%d iken dirsek max %d (%d reddedildi)\n",
                      joints[J_OMUZ].target, maxDirsek, limited);
        limited = maxDirsek;
      }
    }

    joints[i].target = limited;
    return;
  }
  Serial.println("Bilinmeyen eklem (t, o, d, k)");
}

// Dört eklemi tek komutta güvenli hedefe ayarlar: git <t> <o> <d> <k>
void setPose(int tDeg, int oDeg, int dDeg, int kDeg) {
  tDeg = constrain(tDeg, joints[J_TABAN].lowDeg,  joints[J_TABAN].highDeg);
  oDeg = constrain(oDeg, joints[J_OMUZ].lowDeg,   joints[J_OMUZ].highDeg);
  dDeg = constrain(dDeg, joints[J_DIRSEK].lowDeg, joints[J_DIRSEK].highDeg);
  kDeg = constrain(kDeg, joints[J_TUTUCU].lowDeg, joints[J_TUTUCU].highDeg);

  if (dDeg - oDeg > MAX_ELBOW_MINUS_SHOULDER) {
    int safeOmuz = minSafeShoulderFor(dDeg);
    Serial.printf("GUVENLIK (git): dirsek=%d icin omuz %d -> %d yukseltildi\n", dDeg, oDeg, safeOmuz);
    oDeg = safeOmuz;
  }

  joints[J_TABAN].target  = tDeg;
  joints[J_OMUZ].target   = oDeg;
  joints[J_DIRSEK].target = dDeg;
  joints[J_TUTUCU].target = kDeg;
  Serial.printf("Hedef: t=%d o=%d d=%d k=%d\n", tDeg, oDeg, dDeg, kDeg);
}

void handleCommand(String text) {
  text.trim();
  if (text.length() == 0) return;
  if (text == "orta") {
    setPose(90, 90, 90, 90);
  } else if (text == "durum") {
    printState();
  } else if (text.startsWith("hiz ")) {
    speedDegPerSec = constrain(text.substring(4).toInt(), 5, 120);
    printState();
  } else if (text.startsWith("git ")) {
    int tDeg, oDeg, dDeg, kDeg;
    if (sscanf(text.c_str() + 4, "%d %d %d %d", &tDeg, &oDeg, &dDeg, &kDeg) == 4) {
      setPose(tDeg, oDeg, dDeg, kDeg);
    } else {
      Serial.println("Kullanim: git <taban> <omuz> <dirsek> <tutucu>");
    }
  } else if (text.length() >= 3 && text.charAt(1) == ' ') {
    setTarget(text.charAt(0), text.substring(2).toInt());
  } else {
    Serial.println("Komutlar: t/o/d/k <aci>, git <t> <o> <d> <k>, orta, durum, hiz <derece/sn>");
  }
}

// Her 20 ms'de her eklemi hedefe doğru bir adım yaklaştırır.
// Ara adımda (dirsek - omuz > 34) oluşacaksa çarpışmaya giden eklemi bekletir, diğerinin yolu açmasını sağlar.
void stepJoints() {
  float maxStep = speedDegPerSec * STEP_MS / 1000.0;

  float nextPos[JOINT_COUNT];
  bool moving[JOINT_COUNT];
  for (int i = 0; i < JOINT_COUNT; i++) {
    float diff = joints[i].target - joints[i].current;
    moving[i] = fabs(diff) >= 0.01;
    nextPos[i] = moving[i] ? joints[i].current + constrain(diff, -maxStep, maxStep) : joints[i].current;
  }

  // Ara adım çarpışma koruması (omuz & dirsek)
  if (nextPos[J_DIRSEK] - nextPos[J_OMUZ] > MAX_ELBOW_MINUS_SHOULDER) {
    // Önce omuz yükseliyorsa dirseği beklet; dirsek düşüyorsa omzu beklet
    if (nextPos[J_DIRSEK] > joints[J_DIRSEK].current) {
      nextPos[J_DIRSEK] = min(nextPos[J_DIRSEK], nextPos[J_OMUZ] + (float)MAX_ELBOW_MINUS_SHOULDER);
    }
    if (nextPos[J_DIRSEK] - nextPos[J_OMUZ] > MAX_ELBOW_MINUS_SHOULDER &&
        nextPos[J_OMUZ] < joints[J_OMUZ].current) {
      nextPos[J_OMUZ] = max(nextPos[J_OMUZ], nextPos[J_DIRSEK] - (float)MAX_ELBOW_MINUS_SHOULDER);
    }
  }

  for (int i = 0; i < JOINT_COUNT; i++) {
    if (!moving[i]) continue;
    joints[i].current = nextPos[i];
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
  Serial.println("Kol hazir, hepsi 90 derecede. (Guvenlik zarfi aktif: dirsek-omuz <= 34)");
  Serial.println("Komutlar: t/o/d/k <aci>, git <t> <o> <d> <k>, orta, durum, hiz <derece/sn>");
  printState();
}

void loop() {
  if (Serial.available()) handleCommand(Serial.readStringUntil('\n'));
  if (millis() - lastStep >= STEP_MS) {
    lastStep = millis();
    stepJoints();
  }
}
