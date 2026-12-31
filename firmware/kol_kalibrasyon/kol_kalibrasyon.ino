// Kol kalibrasyon ve güvenli hareket kodu: 4 servoyu Seri Port Ekranından yavaş ve güvenli sürer.
// Amaç: mekanik sınırlara çarpmadan güvenli çalışma zarfını korumak ve konumları kaydetmek.
//
// Bağlantı (spesifikasyon 2A.3, ESP32 #1):
//   taban  -> GPIO 17     omuz -> GPIO 18     dirsek -> GPIO 19     tutucu -> GPIO 23 (SG92R)
//   itici -> GPIO 16 (SG92R)
//   bant motoru: L298N ENA -> GPIO 25, IN1 -> GPIO 26, IN2 -> GPIO 27 (motor OUT1/OUT2)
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
//   i 100              itici 100 dereceye
//   bant 50            bant motoru %50 güçle ileri (-50 geri, 0 durur)
//   ir                 iki IR sensörünün çıkışı (istasyon GPIO 34, cep GPIO 35)
//   git 90 90 90 90    dört eklemi birden güvenli sırayla hedefe götür (t o d k)
//   basla              kola sinyal ver, 90'larda başlat (açılışta kol KAPALI, hareket etmez)
//   basla 90 100 80 90 kola sinyal ver, bu duruşta başlat (t o d k)
//   kapat              kol servolarının sinyalini kes (kol gevşer, elle tut)
//   orta               hepsi 90 dereceye       durum   şu anki açılar
//   hiz 30             hız (derece/saniye, 5-120)
// Yumuşak hareket: ESP32Servo 10 bit PWM üretiyordu (en küçük adım ~1,8 derece). Burada LEDC 16 bit
// doğrudan kullanılır (~0,03 derece) ve eklemler ivmeyle kalkıp yavaşlayarak durur.

enum JointIdx { J_TABAN = 0, J_OMUZ = 1, J_DIRSEK = 2, J_TUTUCU = 3, J_ITICI = 4 };

struct Joint {
  const char* name;
  char key;
  int pin;
  int minUs, maxUs;     // servonun 0 ve 180 derece darbe genişliği
  int lowDeg, highDeg;  // sert yazılım sınırları
  float current;        // şu anki açı
  int target;           // gidilecek açı
  float velocity;       // şu anki hız (derece/sn, işaretli)
};

Joint joints[] = {
  {"taban",  't', 17, 500, 2500,  0, 180, 90, 90, 0},
  {"omuz",   'o', 18, 500, 2500,  0, 180, 90, 90, 0}, // bağlı kısıt: omuz >= dirsek - 34
  {"dirsek", 'd', 19, 500, 2500, 55, 105, 90, 90, 0}, // 55-105: 108'de gövdeye çarpıp zorlanıyor
  {"tutucu", 'k', 23, 500, 2400, 10,  90, 90, 90, 0}, // SG92R max 90
  {"itici",  'i', 16, 500, 2400, 60, 120, 90, 90, 0}, // SG92R sarkaç; ölçüldü (31 Aralık): geri = 90, ileri (küp cepte) = 67
};
const int JOINT_COUNT = sizeof(joints) / sizeof(joints[0]);

// Paralel bağ güvenlik zarfı: dirsek=105 iken omuz min 71 => (dirsek - omuz) <= 34°
const int MAX_ELBOW_MINUS_SHOULDER = 34;

float speedDegPerSec = 30;          // yavaş başla; MG996R yüksüz ~300 derece/sn yapabilir
const float ACCEL_DEG_PER_S2 = 90;  // kalkış ve duruş ivmesi: küçüldükçe hareket yumuşar
const float ARRIVE_DEG = 0.02;      // hedefe bu kadar yaklaşınca varılmış sayılır
const unsigned long STEP_MS = 20;   // 50 Hz: servonun kendi yenileme hızı
const unsigned long MAX_STEP_MS = 60; // gecikmede bile tek adım bundan uzun sayılmaz
const int ARM_JOINTS = 4;           // ilk dört eklem kol; itici ayrıdır
const int START_DELAY_MS = 300;     // servolar sırayla kalkar: kalkış akımları üst üste binmez
bool armActive = false;             // açılışta kola sinyal gitmez
const int PWM_HZ = 50;
const int IR_STATION_PIN = 34;      // yalnız giriş pinleri
const int IR_POCKET_PIN = 35;
const int PWM_BITS = 16;
const int PWM_PERIOD_US = 1000000 / PWM_HZ;
unsigned long lastStep = 0;

void writeAngle(const Joint& j, float deg) {
  float us = j.minUs + (j.maxUs - j.minUs) * deg / 180.0f;
  ledcWrite(j.pin, (uint32_t)lroundf(us * (1 << PWM_BITS) / PWM_PERIOD_US));
}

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
  Serial.printf(" kol=%s  omuzMin=%d  hiz=%d\n", armActive ? "acik" : "KAPALI", minSafeShoulderFor((int)round(joints[J_DIRSEK].current)), (int)speedDegPerSec);
}

void setTarget(char key, int angle) {
  for (int i = 0; i < JOINT_COUNT; i++) {
    if (joints[i].key != key) continue;
    if (i < ARM_JOINTS && !armReady()) return;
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
  Serial.println("Bilinmeyen eklem (t, o, d, k, i)");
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

bool armReady() {
  if (!armActive) Serial.println("KOL KAPALI: once basla");
  return armActive;
}

// Kolu verilen duruşta açar. Servonun gerçek yeri bilinmediği için ilk hareket hızlıdır:
// kol önceden elle bu duruşa yakın tutulmalı.
void startArm(int tDeg, int oDeg, int dDeg, int kDeg) {
  if (armActive) { Serial.println("Kol zaten acik"); return; }
  int pose[ARM_JOINTS] = {tDeg, oDeg, dDeg, kDeg};
  for (int i = 0; i < ARM_JOINTS; i++) {
    if (pose[i] < joints[i].lowDeg || pose[i] > joints[i].highDeg) {
      Serial.printf("GUVENLIK: %s=%d sinir disinda, kol acilmadi\n", joints[i].name, pose[i]);
      return;
    }
  }
  if (dDeg - oDeg > MAX_ELBOW_MINUS_SHOULDER) {
    Serial.println("GUVENLIK: dirsek - omuz > 34, kol acilmadi");
    return;
  }
  for (int i = 0; i < ARM_JOINTS; i++) {
    joints[i].current = pose[i];
    joints[i].target = pose[i];
    joints[i].velocity = 0;
    writeAngle(joints[i], pose[i]);
    delay(START_DELAY_MS);
  }
  armActive = true;
  Serial.println("Kol acildi");
  printState();
}

void stopArm() {
  armActive = false;
  for (int i = 0; i < ARM_JOINTS; i++) {
    joints[i].target = (int)lroundf(joints[i].current);
    joints[i].current = joints[i].target;
    joints[i].velocity = 0;
    ledcWrite(joints[i].pin, 0);
  }
  Serial.println("Kol kapatildi");
}

// IR çıkışı analog okunur (aynı pinde digitalRead + analogRead karışınca dijital değer bozuluyor).
// İki eşik arasında eski durum korunur: gürültüde açılıp kapanmaz.
struct IrSensor {
  const char* name;
  int pin;
  bool high;
};
IrSensor irSensors[] = {{"istasyon", IR_STATION_PIN, false}, {"cep", IR_POCKET_PIN, false}};
const uint32_t IR_LOW_MV = 1000;
const uint32_t IR_HIGH_MV = 2300;
const unsigned long IR_READ_MS = 50;
unsigned long lastIrRead = 0;

void printIr() {
  for (IrSensor& ir : irSensors) {
    Serial.printf("IR %s=%d %lu mV\n", ir.name, ir.high, (unsigned long)analogReadMilliVolts(ir.pin));
  }
}

void readIr() {   // yalnızca değişince yazar
  for (IrSensor& ir : irSensors) {
    uint32_t mv = analogReadMilliVolts(ir.pin);
    bool now = ir.high ? mv > IR_LOW_MV : mv > IR_HIGH_MV;
    if (now == ir.high) continue;
    ir.high = now;
    Serial.printf("IR %s=%d %lu mV\n", ir.name, ir.high, (unsigned long)mv);
  }
}

// Bant motoru (L298N A kanalı). Açılışta durur.
const int BELT_ENA_PIN = 25;
const int BELT_IN1_PIN = 26;
const int BELT_IN2_PIN = 27;
const int BELT_PWM_HZ = 1000;            // L298N yavaş: yüksek frekansta ısınır
const int BELT_PWM_BITS = 10;
const float BELT_RAMP_PCT_PER_S = 200;   // yarım saniyede tam güç: kalkış akımı ve küp kayması azalır
int beltTarget = 0;                      // -100..100
float beltPower = 0;

void setBelt(int percent) {
  beltTarget = constrain(percent, -100, 100);
  Serial.printf("bant=%d\n", beltTarget);
}

void stepBelt(float dt) {
  if (beltPower == beltTarget) return;
  float maxChange = BELT_RAMP_PCT_PER_S * dt;
  beltPower += constrain(beltTarget - beltPower, -maxChange, maxChange);
  digitalWrite(BELT_IN1_PIN, beltPower > 0);
  digitalWrite(BELT_IN2_PIN, beltPower < 0);
  ledcWrite(BELT_ENA_PIN, (uint32_t)lroundf(fabsf(beltPower) * ((1 << BELT_PWM_BITS) - 1) / 100.0f));
}

void handleCommand(String text) {
  text.trim();
  if (text.length() == 0) return;
  if (text == "basla") {
    startArm(90, 90, 90, 90);
  } else if (text.startsWith("basla ")) {
    int tDeg, oDeg, dDeg, kDeg;
    if (sscanf(text.c_str() + 6, "%d %d %d %d", &tDeg, &oDeg, &dDeg, &kDeg) == 4) {
      startArm(tDeg, oDeg, dDeg, kDeg);
    } else {
      Serial.println("Kullanim: basla <taban> <omuz> <dirsek> <tutucu>");
    }
  } else if (text == "kapat") {
    stopArm();
  } else if (text == "orta") {
    if (armReady()) setPose(90, 90, 90, 90);
  } else if (text == "durum") {
    printState();
  } else if (text.startsWith("bant ")) {
    setBelt(text.substring(5).toInt());   // sayı değilse 0: durur
  } else if (text == "ir") {
    printIr();
  } else if (text.startsWith("hiz ")) {
    speedDegPerSec = constrain(text.substring(4).toInt(), 5, 120);
    printState();
  } else if (text.startsWith("git ")) {
    int tDeg, oDeg, dDeg, kDeg;
    if (sscanf(text.c_str() + 4, "%d %d %d %d", &tDeg, &oDeg, &dDeg, &kDeg) == 4) {
      if (armReady()) setPose(tDeg, oDeg, dDeg, kDeg);
    } else {
      Serial.println("Kullanim: git <taban> <omuz> <dirsek> <tutucu>");
    }
  } else if (text.length() >= 3 && text.charAt(1) == ' ') {
    setTarget(text.charAt(0), text.substring(2).toInt());
  } else {
    Serial.println("Komutlar: t/o/d/k/i <aci>, git <t> <o> <d> <k>, orta, durum, bant <-100..100>, ir, hiz <derece/sn>");
  }
}

// Her 20 ms'de her eklemi hedefe yaklaştırır: ivmeyle hızlanır, durma mesafesine girince yavaşlar.
// Ara adımda (dirsek - omuz > 34) oluşacaksa çarpışmaya giden eklemi bekletir, diğerinin yolu açmasını sağlar.
void stepJoints(float dt) {
  float nextPos[JOINT_COUNT];
  bool moving[JOINT_COUNT];
  for (int i = 0; i < JOINT_COUNT; i++) {
    Joint& j = joints[i];
    float diff = j.target - j.current;
    moving[i] = fabsf(diff) > 0 || j.velocity != 0;
    nextPos[i] = j.current;
    if (!moving[i]) continue;
    float wanted = min(speedDegPerSec, sqrtf(2 * ACCEL_DEG_PER_S2 * fabsf(diff)));
    if (diff < 0) wanted = -wanted;
    float maxChange = ACCEL_DEG_PER_S2 * dt;
    j.velocity += constrain(wanted - j.velocity, -maxChange, maxChange);
    nextPos[i] = j.current + j.velocity * dt;
    bool passed = (j.target - nextPos[i]) * diff <= 0;   // bu adımda hedefe vardı ya da geçti
    if (passed || fabsf(j.target - nextPos[i]) < ARRIVE_DEG) nextPos[i] = j.target;
    nextPos[i] = constrain(nextPos[i], (float)j.lowDeg, (float)j.highDeg);
  }

  // Ara adım çarpışma koruması (omuz & dirsek)
  if (nextPos[J_DIRSEK] - nextPos[J_OMUZ] > MAX_ELBOW_MINUS_SHOULDER) {
    // Dirsek yükseliyorsa onu beklet; yetmezse alçalan omzu beklet
    if (nextPos[J_DIRSEK] > joints[J_DIRSEK].current) {
      nextPos[J_DIRSEK] = max(joints[J_DIRSEK].current, nextPos[J_OMUZ] + (float)MAX_ELBOW_MINUS_SHOULDER);
      joints[J_DIRSEK].velocity = 0;
    }
    if (nextPos[J_DIRSEK] - nextPos[J_OMUZ] > MAX_ELBOW_MINUS_SHOULDER &&
        nextPos[J_OMUZ] < joints[J_OMUZ].current) {
      nextPos[J_OMUZ] = min(joints[J_OMUZ].current, nextPos[J_DIRSEK] - (float)MAX_ELBOW_MINUS_SHOULDER);
      joints[J_OMUZ].velocity = 0;
    }
  }

  for (int i = 0; i < JOINT_COUNT; i++) {
    if (!moving[i]) continue;
    joints[i].current = nextPos[i];
    writeAngle(joints[i], joints[i].current);
    if (joints[i].current == joints[i].target) {
      joints[i].velocity = 0;
      Serial.printf("%s %d dereceye geldi\n", joints[i].name, joints[i].target);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(BELT_IN1_PIN, OUTPUT);
  pinMode(BELT_IN2_PIN, OUTPUT);
  digitalWrite(BELT_IN1_PIN, LOW);
  digitalWrite(BELT_IN2_PIN, LOW);
  if (!ledcAttach(BELT_ENA_PIN, BELT_PWM_HZ, BELT_PWM_BITS)) Serial.println("HATA: bant PWM baslamadi");
  ledcWrite(BELT_ENA_PIN, 0);
  for (int i = 0; i < JOINT_COUNT; i++) {
    if (!ledcAttach(joints[i].pin, PWM_HZ, PWM_BITS)) Serial.printf("HATA: %s PWM baslamadi\n", joints[i].name);
    ledcWrite(joints[i].pin, 0);   // sinyal yok: servo hareket etmez
  }
  writeAngle(joints[J_ITICI], joints[J_ITICI].current);   // itici geri konumda (90) bekler
  Serial.println("Hazir. KOL KAPALI: acmak icin basla");
  printState();
}

void loop() {
  if (Serial.available()) handleCommand(Serial.readStringUntil('\n'));
  unsigned long now = millis();
  if (now - lastIrRead >= IR_READ_MS) {
    lastIrRead = now;
    readIr();
  }
  if (now - lastStep >= STEP_MS) {
    float dt = min(now - lastStep, MAX_STEP_MS) / 1000.0f;   // gerçek geçen süre: hız ayarı doğru tutar
    lastStep = now;
    stepJoints(dt);
    stepBelt(dt);
  }
}
