// Hat ve kol (ESP32 #1): bant, IR'lar, itici ve robot kolun asıl kodu.
// Mesajlar Wi-Fi üzerinden MQTT ile gider gelir (server/SOZLESME.md); denemede USB'den de yazılabilir.
// Kalibrasyon komutları da burada durur: kol_panel.html bu kodla çalışır.
//
// Bağlantı (spesifikasyon 2A.3, ESP32 #1):
//   taban  -> GPIO 17     omuz -> GPIO 18     dirsek -> GPIO 19     tutucu -> GPIO 23 (SG92R)
//   itici -> GPIO 16 (SG92R)
//   bant motoru: L298N ENA -> GPIO 25, IN1 -> GPIO 26, IN2 -> GPIO 27 (motor OUT1/OUT2)
//   Servoların 5 V'u ATX PSU +5 V (kırmızı) hattından gelir, ESP32'den DEĞİL.
//   PSU GND'si (siyah) ile ESP32 GND'si birbirine bağlı olmalı; USB takılıyken VIN boş kalır.
//
// Kolun sınırları (31 Aralık, dirsek servosu değiştikten sonra; başlık yeniden takılırsa geçersiz olur):
//   - kullanıcının denediği duruşlar: cep 0/146/64, bekleme 0/116/64, hazne 40/156/84 (taban/omuz/dirsek)
//   - dirsek + yukarı, - aşağı. omuz 146'yı geçince dirseğin en azı artar: tutucu zemine çarpmasın (tahmin).
//
// Komutlar (Seri Port Ekranı 115200 baud, satır sonu: "Newline"):
//   t 100              taban 100 dereceye      o 80    omuz 80 dereceye
//   d 95               dirsek 95 dereceye      k 60    tutucu 60 dereceye
//   i 100              itici 100 dereceye
//   bant 50            bant motoru %50 güçle ileri (-50 geri, 0 durur)
//   ir                 iki IR sensörünün çıkışı (istasyon GPIO 34, cep GPIO 35)
//   git 90 90 90 90    dört eklemi birden güvenli sırayla hedefe götür (t o d k)
//   basla              kola sinyal ver, kayıtlı bekleme duruşunda başlat (açılışta kol KAPALI, hareket etmez)
//   basla 90 100 80 90 kola sinyal ver, bu duruşta başlat (t o d k)
//   kapat              kol servolarının sinyalini kes (kol gevşer, elle tut)
//   orta               bekleme duruşuna git       durum   şu anki açılar
//   poz                kayıtlı duruşlar
//   kaydet cep         şu anki duruşu kaydet: bekleme cepust cep hazneust hazne1..hazne4
//   kaydet acik        şu anki tutucu açısını kaydet (acik / kapali)
//   al                 cepten al, hazneye bırak (deneme)
//   ayar ortalama 300  ürün ışına girdikten sonra bandın yürüyeceği süre (ms); ayar hiz 50; ayar yon -1
//   hiz 30             hız (derece/saniye, 5-120)
// Yumuşak hareket: ESP32Servo 10 bit PWM üretiyordu (en küçük adım ~1,8 derece). Burada LEDC 16 bit
// doğrudan kullanılır (~0,03 derece) ve eklemler ivmeyle kalkıp yavaşlayarak durur.

#include <Preferences.h>
#include <FabrikaAg.h>

enum ArmStep { STEP_NONE, STEP_ABOVE_POCKET, STEP_POCKET, STEP_GRIP, STEP_LIFT, STEP_ABOVE_BIN, STEP_BIN, STEP_RELEASE, STEP_LEAVE_BIN, STEP_HOME };
enum LineStep { L_RUN, L_CENTER, L_DECIDE, L_WAIT_POCKET, L_PUSH, L_RETRACT, L_LEAVE };
ArmStep armStep = STEP_NONE;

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
  {"omuz",   'o', 18, 500, 2500, 114, 160, 116, 116, 0}, // denenen aralık
  {"dirsek", 'd', 19, 500, 2500, 64,  94, 64, 64, 0}, // alt sınır omuza bağlı: minElbowFor
  {"tutucu", 'k', 23, 500, 2400, 10,  90, 90, 90, 0}, // SG92R max 90
  {"itici",  'i', 16, 500, 2400, 60, 120, 90, 90, 0}, // SG92R sarkaç; ölçüldü (31 Aralık): geri = 90, ileri (küp cepte) = 67
};
const int JOINT_COUNT = sizeof(joints) / sizeof(joints[0]);

float speedDegPerSec = 40;          // yavaş başla; MG996R yüksüz ~300 derece/sn yapabilir
const float ACCEL_DEG_PER_S2 = 90;  // kalkış ve duruş ivmesi: küçüldükçe hareket yumuşar
const float ARRIVE_DEG = 0.02;      // hedefe bu kadar yaklaşınca varılmış sayılır
const unsigned long STEP_MS = 20;   // 50 Hz: servonun kendi yenileme hızı
const unsigned long MAX_STEP_MS = 60; // gecikmede bile tek adım bundan uzun sayılmaz
const float PUSHER_SPEED = 60;       // itici hızı (derece/sn)
const int ARM_JOINTS = 4;           // ilk dört eklem kol; itici ayrıdır
const int START_DELAY_MS = 300;     // servolar sırayla kalkar: kalkış akımları üst üste binmez
bool alarmActive = false;
bool armFaulted = false;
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

// Omuz açısına göre dirseğin inebileceği en küçük açı
const float REACH_SHOULDER = 146, REACH_ELBOW = 64;   // cep: denenen en alçak duruş

// Servo takarken deneme: dirsek 0-180, katlanma koruması yok. Yalnız bellekte, kart yeniden başlayınca kapanır.
bool elbowFree = false;
const int ELBOW_LOW = 64, ELBOW_HIGH = 94;

float minElbowFor(float shoulder) {
  if (elbowFree) return 0;
  return REACH_ELBOW + max(0.0f, shoulder - REACH_SHOULDER);
}

void printState() {
  for (int i = 0; i < JOINT_COUNT; i++) {
    Serial.printf("%s=%d (%d-%d)  ", joints[i].name, (int)round(joints[i].current), joints[i].lowDeg, joints[i].highDeg);
  }
  Serial.printf(" kol=%s  dirsekMin=%d  hiz=%d\n", armActive ? "acik" : "KAPALI", (int)ceilf(minElbowFor(joints[J_OMUZ].current)), (int)speedDegPerSec);
}

struct SmoothMove { bool active; float from[ARM_JOINTS]; float elapsed, duration; };
SmoothMove smoothMove = {};

void setElbowFree(bool on) {
  Joint& d = joints[J_DIRSEK];
  if (!on && elbowFree) {
    elbowFree = false;
    int low = max(ELBOW_LOW, (int)ceilf(minElbowFor(joints[J_OMUZ].current)));
    if (armActive && (d.current < low || d.current > ELBOW_HIGH || d.target < low || d.target > ELBOW_HIGH)) {
      elbowFree = true;   // sınır dışındayken koruma açılırsa kol birden sıçrar
      Serial.printf("GUVENLIK: once dirsegi %d-%d arasina getir\n", low, ELBOW_HIGH);
      return;
    }
  }
  elbowFree = on;
  d.lowDeg = on ? 0 : ELBOW_LOW;
  d.highDeg = on ? 180 : ELBOW_HIGH;
  if (!armActive) { d.current = constrain(d.current, (float)d.lowDeg, (float)d.highDeg); d.target = lroundf(d.current); }
  Serial.printf("dirsek serbest=%d\n", elbowFree);
}

void setTarget(char key, int angle) {
  for (int i = 0; i < JOINT_COUNT; i++) {
    if (joints[i].key != key) continue;
    if (i < ARM_JOINTS && !armReady()) return;
    if (i < ARM_JOINTS && armStep != STEP_NONE) { Serial.println("Kol gorevde"); return; }
    int limited = constrain(angle, joints[i].lowDeg, joints[i].highDeg);
    if (limited != angle) {
      Serial.printf("%s sinirda: %d yerine %d\n", joints[i].name, angle, limited);
    }

    // Katlanma koruması: omuz geri giderken dirsek gerekirse kendiliğinden açılır
    if (i == J_OMUZ) {
      int need = (int)ceilf(minElbowFor(limited));
      if (joints[J_DIRSEK].target < need) {
        Serial.printf("GUVENLIK: omuz=%d icin dirsek %d -> %d\n", limited, joints[J_DIRSEK].target, need);
        joints[J_DIRSEK].target = need;
      }
    } else if (i == J_DIRSEK) {
      int need = (int)ceilf(minElbowFor(joints[J_OMUZ].target));
      if (limited < need) {
        Serial.printf("GUVENLIK: omuz=%d iken dirsek en az %d (%d reddedildi)\n", joints[J_OMUZ].target, need, limited);
        limited = need;
      }
    }

    if (i < ARM_JOINTS) smoothMove.active = false;   // elle komut: eklem kendi başına, kalan yol aynı hedefe
    joints[i].target = limited;
    return;
  }
  Serial.println("Bilinmeyen eklem (t, o, d, k, i)");
}

// Eşgüdümlü yumuşak hareket: dört eklem birlikte başlar, birlikte biter (en az sarsıntı eğrisi:
// hız ve ivme başta ve sonda sıfır). Güvenli bölge dışbükey olduğundan iki güvenli duruş arasındaki yol da güvenlidir.
const float PEAK_SPEED = 1.875f;           // eğrinin en yüksek hızı / ortalama hızı
const float PEAK_ACCEL = 5.774f;
const float GRIPPER_SPEED_FACTOR = 3;      // tutucu hafif: kolu bekletmesin

void startSmoothMove() {
  float duration = 0;
  for (int i = 0; i < ARM_JOINTS; i++) {
    float distance = fabsf(joints[i].target - joints[i].current);
    float speed = i == J_TUTUCU ? speedDegPerSec * GRIPPER_SPEED_FACTOR : speedDegPerSec;
    float accel = i == J_TUTUCU ? ACCEL_DEG_PER_S2 * GRIPPER_SPEED_FACTOR : ACCEL_DEG_PER_S2;
    duration = max(duration, max(PEAK_SPEED * distance / speed, sqrtf(PEAK_ACCEL * distance / accel)));
    smoothMove.from[i] = joints[i].current;
  }
  smoothMove.elapsed = 0;
  smoothMove.duration = duration;
  smoothMove.active = duration > 0;
}

void stepSmoothMove(float dt) {
  smoothMove.elapsed += dt;
  float x = min(smoothMove.elapsed / smoothMove.duration, 1.0f);
  float eased = x * x * x * (10 + x * (6 * x - 15));
  bool done = x >= 1;
  for (int i = 0; i < ARM_JOINTS; i++) {
    Joint& j = joints[i];
    if (smoothMove.from[i] == j.target) continue;
    float next = done ? j.target : smoothMove.from[i] + (j.target - smoothMove.from[i]) * eased;
    j.velocity = done ? 0 : (next - j.current) / dt;   // yarıda elle komut gelirse hız sürekliliği korunur
    j.current = next;
    writeAngle(j, next);
    if (done) Serial.printf("%s %d dereceye geldi\n", j.name, j.target);
  }
  if (done) smoothMove.active = false;
}

// Dört eklemi tek komutta güvenli hedefe ayarlar: git <t> <o> <d> <k>
void setPose(int tDeg, int oDeg, int dDeg, int kDeg) {
  tDeg = constrain(tDeg, joints[J_TABAN].lowDeg,  joints[J_TABAN].highDeg);
  oDeg = constrain(oDeg, joints[J_OMUZ].lowDeg,   joints[J_OMUZ].highDeg);
  dDeg = constrain(dDeg, joints[J_DIRSEK].lowDeg, joints[J_DIRSEK].highDeg);
  kDeg = constrain(kDeg, joints[J_TUTUCU].lowDeg, joints[J_TUTUCU].highDeg);

  int need = (int)ceilf(minElbowFor(oDeg));
  if (dDeg < need) {
    Serial.printf("GUVENLIK (git): omuz=%d icin dirsek %d -> %d\n", oDeg, dDeg, need);
    dDeg = need;
  }

  joints[J_TABAN].target  = tDeg;
  joints[J_OMUZ].target   = oDeg;
  joints[J_DIRSEK].target = dDeg;
  joints[J_TUTUCU].target = kDeg;
  startSmoothMove();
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
  if (dDeg < minElbowFor(oDeg)) {
    Serial.println("GUVENLIK: dirsek bu omuzda katlanir, kol acilmadi");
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
  armFaulted = false;
  Serial.println("Kol acildi");
  printState();
}

void stopArm() {
  armActive = false;
  smoothMove.active = false;
  for (int i = 0; i < ARM_JOINTS; i++) {
    joints[i].target = (int)lroundf(joints[i].current);
    joints[i].current = joints[i].target;
    joints[i].velocity = 0;
    ledcWrite(joints[i].pin, 0);
  }
  armStep = STEP_NONE;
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

Preferences store;
int beltSpeed = 50;                      // %
int beltDirection = 1;
int centerMs = 300;                      // ışından istasyon ortasına yürüme süresi

void setBelt(int percent) {
  beltTarget = constrain(percent, -100, 100);
}

void stepBelt(float dt) {
  if (beltPower == beltTarget) return;
  float maxChange = BELT_RAMP_PCT_PER_S * dt;
  beltPower += constrain(beltTarget - beltPower, -maxChange, maxChange);
  digitalWrite(BELT_IN1_PIN, beltPower * beltDirection > 0);
  digitalWrite(BELT_IN2_PIN, beltPower * beltDirection < 0);
  ledcWrite(BELT_ENA_PIN, (uint32_t)lroundf(fabsf(beltPower) * ((1 << BELT_PWM_BITS) - 1) / 100.0f));
}

// ---- Kayıtlı duruşlar (kartın kalıcı belleğinde) ----
struct Pose { const char* name; int t, o, d; bool saved; };
// Buradaki açılar başlangıç değeridir; panelden kaydedilen duruş bunların yerine geçer.
// cepust ve hazneust hesapla seçildi, makette denenecek.
Pose poses[] = {{"bekleme", 0, 116, 64, true}, {"cepust", 0, 126, 80, true}, {"cep", 0, 146, 64, true}, {"hazneust", 40, 140, 92, true},
                {"hazne1", 40, 156, 84, true}, {"hazne2"}, {"hazne3"}, {"hazne4"}};
enum PoseIdx { P_HOME, P_ABOVE_POCKET, P_POCKET, P_ABOVE_BIN, P_BIN1 };
const int BIN_SLOTS = 4;
int gripOpen = 80, gripClosed = 10;      // ölçüldü (31 Aralık); -1: kayıtlı değil

void loadStore() {
  store.begin("hat", false);
  for (Pose& p : poses) {
    int v[3];
    if (store.getBytes(p.name, v, sizeof(v)) == sizeof(v)) { p.saved = true; p.t = v[0]; p.o = v[1]; p.d = v[2]; }
  }
  gripOpen = store.getInt("acik", gripOpen);
  gripClosed = store.getInt("kapali", gripClosed);
  beltSpeed = store.getInt("hiz", beltSpeed);
  beltDirection = store.getInt("yon", beltDirection);
  centerMs = store.getInt("ortalama", centerMs);
}

void printPoses() {
  for (const Pose& p : poses) {
    if (p.saved) Serial.printf("poz %s: %d %d %d\n", p.name, p.t, p.o, p.d);
    else Serial.printf("poz %s: YOK\n", p.name);
  }
  Serial.printf("poz acik: %d  kapali: %d  (-1 = YOK)\nayar hiz=%d yon=%d ortalama=%d ms\n", gripOpen, gripClosed, beltSpeed, beltDirection, centerMs);
}

void savePose(const String& name) {
  if (!armReady()) return;
  int v[3] = {joints[J_TABAN].target, joints[J_OMUZ].target, joints[J_DIRSEK].target};
  int grip = joints[J_TUTUCU].target;
  if (name == "acik") { gripOpen = grip; store.putInt("acik", grip); }
  else if (name == "kapali") { gripClosed = grip; store.putInt("kapali", grip); }
  else {
    Pose* found = nullptr;
    for (Pose& p : poses) if (name == p.name) found = &p;
    if (!found) { Serial.println("Bilinmeyen poz: bekleme cepust cep hazneust hazne1-4 acik kapali"); return; }
    found->t = v[0]; found->o = v[1]; found->d = v[2];
    found->saved = store.putBytes(found->name, v, sizeof(v)) == sizeof(v);
  }
  Serial.printf("Kaydedildi: %s\n", name.c_str());
  printPoses();
}

// pozyaz <ad> <taban> <omuz> <dirsek>: kolu oynatmadan kayıtlı duruşu değiştirir (Wi-Fi'dan da gelir)
void writePose(const char* args) {
  char name[12];
  int v[3];
  if (sscanf(args, "%11s %d %d %d", name, &v[0], &v[1], &v[2]) != 4) { Serial.println("Kullanim: pozyaz <ad> <taban> <omuz> <dirsek>"); return; }
  bool safe = v[0] >= joints[J_TABAN].lowDeg && v[0] <= joints[J_TABAN].highDeg && v[1] >= joints[J_OMUZ].lowDeg && v[1] <= joints[J_OMUZ].highDeg &&
              v[2] >= ELBOW_LOW && v[2] <= ELBOW_HIGH && v[2] >= REACH_ELBOW + max(0.0f, v[1] - REACH_SHOULDER);
  if (!safe) { Serial.println("GUVENLIK: poz sinir disinda, kaydedilmedi"); return; }
  for (Pose& p : poses) {
    if (strcmp(name, p.name) != 0) continue;
    p.t = v[0]; p.o = v[1]; p.d = v[2];
    p.saved = store.putBytes(p.name, v, sizeof(v)) == sizeof(v);
    printPoses();
    return;
  }
  Serial.println("Bilinmeyen poz");
}

const char* missingPose() {
  for (int i = 0; i <= P_BIN1; i++) if (!poses[i].saved) return poses[i].name;
  if (gripOpen < 0) return "acik";
  if (gripClosed < 0) return "kapali";
  return nullptr;
}

// ---- Yayınlar ----
String lineState = "durdu";
String armState = "kapali";
bool pocketFull = false;

bool cubeAtStation() { return !irSensors[0].high; }   // ışın kesilince çıkış 0

void sendLine(bool alive) {
  ag::publish("fabrika/konveyor/durum", "{\"durum\":\"%s\",\"bant\":\"%s\",\"hiz\":%d,\"ir\":%s%s}", lineState.c_str(),
              beltTarget != 0 ? "calisiyor" : "durdu", beltSpeed, cubeAtStation() ? "true" : "false", alive ? ",\"canli\":true" : "");
}

void publishLine(const char* state) {
  lineState = state;
  sendLine(false);
}

void publishPocket() {
  ag::publish("fabrika/tampon/durum", "{\"durum\":\"%s\",\"cepIr\":%s}", pocketFull ? "dolu" : "bos", pocketFull ? "true" : "false");
}

void publishArm(const char* state, const char* reason = nullptr, int slot = 0) {
  armState = state;
  String extra;
  if (reason) extra += String(",\"neden\":\"") + reason + "\"";
  if (slot) extra += String(",\"hedefSlot\":") + slot;
  ag::publish("fabrika/depo/durum", "{\"kol\":\"A\",\"durum\":\"%s\"%s}", state, extra.c_str());
}

// ---- Kol görevi: cepten al, hazneye bırak ----
const int PICK_RETRIES = 2;
const unsigned long ARM_SETTLE_MS = 250;    // cepte ve haznede sallantı dinsin
const unsigned long PASS_SETTLE_MS = 40;    // ara duruşta neredeyse beklemez
const unsigned long GRIP_MS = 500;
int binSlot = 0;                            // sıradaki göz (0-3)
int pickRetry = 0;
unsigned long arrivedAt = 0;

bool armMoving() {
  for (int i = 0; i < ARM_JOINTS; i++) if (joints[i].current != joints[i].target || joints[i].velocity != 0) return true;
  return false;
}

bool armInPocket() { return armStep >= STEP_ABOVE_POCKET && armStep <= STEP_LIFT; }

void goStep(ArmStep step) {
  armStep = step;
  arrivedAt = 0;
  const Pose& bin = poses[P_BIN1 + binSlot].saved ? poses[P_BIN1 + binSlot] : poses[P_BIN1];
  const Pose* p = nullptr;
  int grip = joints[J_TUTUCU].target;
  switch (step) {
    case STEP_ABOVE_POCKET: p = &poses[P_ABOVE_POCKET]; grip = gripOpen; break;
    case STEP_POCKET: p = &poses[P_POCKET]; break;
    case STEP_GRIP: grip = gripClosed; break;
    case STEP_LIFT: p = &poses[P_ABOVE_POCKET]; break;
    case STEP_ABOVE_BIN: case STEP_LEAVE_BIN: p = &poses[P_ABOVE_BIN]; break;
    case STEP_BIN: p = &bin; break;
    case STEP_RELEASE: grip = gripOpen; break;
    case STEP_HOME: p = &poses[P_HOME]; break;
    default: return;
  }
  if (p) setPose(p->t, p->o, p->d, grip);
  else setPose(joints[J_TABAN].target, joints[J_OMUZ].target, joints[J_DIRSEK].target, grip);
}

void armFault(const char* reason) {
  armFaulted = true;
  publishArm("ariza", reason);
}

void startPick() {
  if (alarmActive) { Serial.println("ALARM: kol komutu reddedildi"); return; }
  if (!armActive) { publishArm("kapali", "once kolu baslat"); return; }
  if (armStep != STEP_NONE) { Serial.println("Kol gorevde"); return; }
  if (const char* missing = missingPose()) { armFault((String("kayitsiz poz: ") + missing).c_str()); return; }
  armFaulted = false;
  pickRetry = 0;
  publishArm("mesgul", nullptr, binSlot + 1);
  goStep(STEP_ABOVE_POCKET);
}

void goHome() {
  if (alarmActive || !armReady() || armStep != STEP_NONE) return;
  if (!poses[P_HOME].saved) { armFault("kayitsiz poz: bekleme"); return; }
  armFaulted = false;
  pickRetry = -1;                           // görev değil, yalnız bekleme duruşu
  publishArm("mesgul");
  goStep(STEP_HOME);
}

void startArmDefault() {
  if (alarmActive) { Serial.println("ALARM: kol acilmadi"); return; }
  const Pose& h = poses[P_HOME];
  if (h.saved) startArm(h.t, h.o, h.d, gripOpen >= 0 ? gripOpen : 90);
  else { armFault("once bekleme durusunu kaydet"); return; }   // kayıtsız kol asla kendiliğinden bir yere gitmez
  if (armActive) publishArm("hazir");
}

void stepArmTask(unsigned long now) {
  if (armStep == STEP_NONE || alarmActive) return;
  if (armMoving()) { arrivedAt = 0; return; }
  if (arrivedAt == 0) { arrivedAt = now; return; }
  bool gripStep = armStep == STEP_GRIP || armStep == STEP_RELEASE;
  bool passing = armStep == STEP_ABOVE_BIN || armStep == STEP_LEAVE_BIN || armStep == STEP_HOME;
  if (now - arrivedAt < (gripStep ? GRIP_MS : passing ? PASS_SETTLE_MS : ARM_SETTLE_MS)) return;
  switch (armStep) {
    case STEP_LIFT:
      if (!pocketFull) { publishArm("urun_tutuldu", nullptr, binSlot + 1); goStep(STEP_ABOVE_BIN); }
      else if (pickRetry < PICK_RETRIES) { pickRetry++; publishArm("tekrar_deniyor"); goStep(STEP_ABOVE_POCKET); }
      else { armFault("urun tutulamadi"); pickRetry = -2; goStep(STEP_HOME); }
      break;
    case STEP_HOME:
      armStep = STEP_NONE;
      if (pickRetry == -1) publishArm("hazir");
      else if (pickRetry >= 0) { publishArm("tamam", nullptr, binSlot + 1); binSlot = (binSlot + 1) % BIN_SLOTS; }
      break;
    default:
      goStep((ArmStep)(armStep + 1));
  }
}

// ---- Hat ----
const unsigned long DECISION_MS = 5000;     // karar gelmezse ürün hatalı sayılır (2A.4)
const unsigned long PUSH_HOLD_MS = 300;
const unsigned long LEAVE_CLEAR_MS = 700;   // ışın bu kadar boş kalınca ürün istasyondan çıkmıştır
const unsigned long POCKET_DEBOUNCE_MS = 300;
const int PUSHER_BACK = 90;
const int PUSHER_FORWARD = 67;
LineStep lineStep = L_RUN;
bool beltWanted = false;
unsigned long lineSince = 0;
unsigned long clearSince = 0;
unsigned long pocketSince = 0;

void setLine(LineStep step) { lineStep = step; lineSince = millis(); clearSince = 0; }
void runBelt(bool on) { setBelt(on && !alarmActive ? beltSpeed : 0); }

bool pusherAt(int angle) {
  Joint& j = joints[J_ITICI];
  j.target = angle;
  return j.current == angle && j.velocity == 0;
}

void stepPocket(unsigned long now) {
  bool full = !irSensors[1].high;
  if (full == pocketFull) { pocketSince = now; return; }
  if (now - pocketSince < POCKET_DEBOUNCE_MS) return;
  pocketFull = full;
  publishPocket();
}

void stepLine(unsigned long now) {
  if (alarmActive) { lineSince = now; return; }
  switch (lineStep) {
    case L_RUN:
      if (beltWanted && cubeAtStation()) { setLine(L_CENTER); publishLine("ir_algiladi"); }
      break;
    case L_CENTER:
      if (!beltWanted) { lineSince = now; break; }
      if (now - lineSince < (unsigned long)centerMs) break;
      runBelt(false);
      setLine(L_DECIDE);
      publishLine("istasyonda_durdu");
      break;
    case L_DECIDE:
      if (now - lineSince < DECISION_MS) break;
      runBelt(beltWanted);
      setLine(L_LEAVE);
      publishLine("karar_zaman_asimi");
      break;
    case L_WAIT_POCKET:
      if (pocketFull || armInPocket()) break;
      setLine(L_PUSH);
      publishLine("itici_ileri");
      break;
    case L_PUSH:
      if (!pusherAt(PUSHER_FORWARD)) { lineSince = now; break; }
      if (now - lineSince >= PUSH_HOLD_MS) setLine(L_RETRACT);
      break;
    case L_RETRACT:
      if (!pusherAt(PUSHER_BACK)) break;
      publishLine("itici_hazir");
      runBelt(beltWanted);
      setLine(L_LEAVE);
      break;
    case L_LEAVE:
      if (cubeAtStation() || !beltWanted) { clearSince = 0; break; }
      if (clearSince == 0) clearSince = now;
      if (now - clearSince < LEAVE_CLEAR_MS) break;
      setLine(L_RUN);
      publishLine("calisiyor");
      break;
  }
}

void decide(bool ok) {
  if (lineStep != L_DECIDE || alarmActive) { Serial.println("Karar beklenmiyor"); return; }
  if (!ok) { runBelt(beltWanted); setLine(L_LEAVE); publishLine("calisiyor"); return; }
  setLine(L_WAIT_POCKET);
  if (pocketFull || armInPocket()) publishLine("cep_dolu_bekliyor");
}

void wantBelt(bool on) {
  if (on && alarmActive) { Serial.println("ALARM: bant acilmadi"); return; }
  beltWanted = on;
  bool holding = lineStep >= L_DECIDE && lineStep <= L_RETRACT;   // istasyonda ürün var, bant beklemeli
  if (!holding) { runBelt(on); publishLine(on ? "calisiyor" : "durdu"); }
}

void setAlarm(bool active) {
  if (active == alarmActive) return;
  alarmActive = active;
  if (active) {
    beltWanted = false;                     // alarm kalkınca bant kendiliğinden başlamaz
    beltTarget = 0;
    beltPower = 0;
    digitalWrite(BELT_IN1_PIN, LOW);
    digitalWrite(BELT_IN2_PIN, LOW);
    ledcWrite(BELT_ENA_PIN, 0);
    publishLine("alarm_durdu");
    if (armActive) publishArm("alarm_durdu");
  } else {
    publishLine("durdu");
    publishArm(!armActive ? "kapali" : armStep != STEP_NONE ? "mesgul" : armFaulted ? "ariza" : "hazir");
  }
}

// ---- Gelen mesajlar ----
String jsonText(const String& json, const char* key) {
  int i = json.indexOf(String("\"") + key + "\"");
  if (i < 0 || (i = json.indexOf(':', i)) < 0) return "";
  i++;
  while (json[i] == ' ') i++;
  if (json[i] == '"') return json.substring(i + 1, json.indexOf('"', i + 1));
  int end = i;
  while (end < (int)json.length() && json[end] != ',' && json[end] != '}') end++;
  return json.substring(i, end);
}

void handleCommand(String text);

void handleMessage(const String& topic, const String& json) {
  if (topic == "fabrika/konveyor/komut") {
    String speed = jsonText(json, "hiz"), cmd = jsonText(json, "komut");
    if (speed.length()) {
      beltSpeed = constrain(speed.toInt(), 0, 100);
      if (beltTarget != 0) runBelt(true);
      if (!cmd.length()) sendLine(true);
    }
    if (cmd == "baslat") wantBelt(true);
    else if (cmd == "durdur") wantBelt(false);
    else if (cmd == "sifirla") { joints[J_ITICI].target = PUSHER_BACK; setLine(L_LEAVE); wantBelt(false); }
  } else if (topic == "fabrika/konveyor/karar") {
    decide(jsonText(json, "sonuc") == "OK");
  } else if (topic == "fabrika/depo/komut") {
    String cmd = jsonText(json, "komut"), target = jsonText(json, "hedef"), setting = jsonText(json, "ayar");
    // Kablosuz ince ayar: kalibrasyon komutları (git, d 72, kaydet cep...). Sınırlar aynen geçerli; koruma buradan kapatılamaz.
    if (setting.length() && !setting.startsWith("serbest") && !setting.startsWith("fabrika/")) handleCommand(setting);
    else if (cmd == "basla") startArmDefault();
    else if (cmd == "kapat") { stopArm(); publishArm("kapali"); }
    else if (target == "hazne") startPick();
    else if (target == "bekleme") goHome();
  } else if (topic == "fabrika/yangin/alarm") {
    String state = jsonText(json, "durum");
    if (state == "aktif") setAlarm(true);
    else if (state == "normal") setAlarm(false);
  }
}

const char* const SUBSCRIBE_TO[] = {"fabrika/konveyor/komut", "fabrika/konveyor/karar", "fabrika/depo/komut", "fabrika/yangin/alarm"};

void publishAll() {
  Serial.println("# kart=hat");
  sendLine(true);   // yeniden bağlanma ikinci ürün açmasın
  publishPocket();
  publishArm(armState.c_str());
}

void setOption(const String& text) {
  int space = text.indexOf(' ');
  String name = text.substring(0, space);
  int value = text.substring(space + 1).toInt();
  if (name == "hiz") beltSpeed = value = constrain(value, 0, 100);
  else if (name == "yon") beltDirection = value = value < 0 ? -1 : 1;
  else if (name == "ortalama") centerMs = value = constrain(value, 0, 5000);
  else { Serial.println("Ayarlar: hiz, yon, ortalama"); return; }
  store.putInt(name.c_str(), value);
  printPoses();
}

void handleCommand(String text) {
  text.trim();
  if (text.length() == 0) return;
  if (text.startsWith("fabrika/")) {
    int space = text.indexOf(' ');
    if (space > 0) handleMessage(text.substring(0, space), text.substring(space + 1));
    return;
  }
  if (text == "kimlik") { publishAll(); return; }
  if (text == "poz") { printPoses(); return; }
  if (text.startsWith("kaydet ")) { savePose(text.substring(7)); return; }
  if (text.startsWith("pozyaz ")) { writePose(text.c_str() + 7); return; }
  if (text.startsWith("ayar ")) { setOption(text.substring(5)); return; }
  if (text == "serbest 1" || text == "serbest 0") { setElbowFree(text.endsWith("1")); return; }
  if (text == "al" && elbowFree) { Serial.println("GUVENLIK: once dirsek serbest modunu kapat"); return; }
  if (text == "al") { startPick(); return; }
  if (text == "bekle") { goHome(); return; }
  if (text == "basla") {
    startArmDefault();
  } else if (text.startsWith("basla ")) {
    int tDeg, oDeg, dDeg, kDeg;
    if (sscanf(text.c_str() + 6, "%d %d %d %d", &tDeg, &oDeg, &dDeg, &kDeg) == 4) {
      if (!alarmActive) startArm(tDeg, oDeg, dDeg, kDeg);
      if (armActive) publishArm("hazir");
    } else {
      Serial.println("Kullanim: basla <taban> <omuz> <dirsek> <tutucu>");
    }
  } else if (text == "kapat") {
    stopArm();
    publishArm("kapali");
  } else if (text == "orta") {
    goHome();
  } else if (text == "durum") {
    printState();
  } else if (text.startsWith("bant ")) {
    if (!alarmActive) setBelt(text.substring(5).toInt());   // elle deneme; sayı değilse 0: durur
    Serial.printf("bant=%d\n", beltTarget);
  } else if (text == "ir") {
    printIr();
  } else if (text.startsWith("hiz ")) {
    speedDegPerSec = constrain(text.substring(4).toInt(), 5, 120);
    printState();
  } else if (text.startsWith("git ")) {
    int tDeg, oDeg, dDeg, kDeg;
    if (sscanf(text.c_str() + 4, "%d %d %d %d", &tDeg, &oDeg, &dDeg, &kDeg) == 4) {
      if (armReady() && armStep == STEP_NONE) setPose(tDeg, oDeg, dDeg, kDeg);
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
// Kol katlanacaksa ona götüren eklem bekler, diğeri yolu açar.
void stepJoints(float dt) {
  if (alarmActive) smoothMove.active = false;   // alarm kalkınca kalan yol yumuşak kalkışla tamamlanır
  if (smoothMove.active) stepSmoothMove(dt);
  bool smoothing = smoothMove.active;
  float nextPos[JOINT_COUNT];
  bool moving[JOINT_COUNT];
  for (int i = 0; i < JOINT_COUNT; i++) {
    Joint& j = joints[i];
    float diff = j.target - j.current;
    moving[i] = fabsf(diff) > 0 || j.velocity != 0;
    nextPos[i] = j.current;
    if (!moving[i]) continue;
    if (smoothing && i < ARM_JOINTS) { moving[i] = false; continue; }
    if (alarmActive && i < ARM_JOINTS) { j.velocity = 0; moving[i] = false; continue; }   // alarmda kol olduğu yerde bekler
    float limit = i == J_ITICI ? PUSHER_SPEED : speedDegPerSec;
    float wanted = min(limit, sqrtf(2 * ACCEL_DEG_PER_S2 * fabsf(diff)));
    if (diff < 0) wanted = -wanted;
    float maxChange = ACCEL_DEG_PER_S2 * dt;
    j.velocity += constrain(wanted - j.velocity, -maxChange, maxChange);
    nextPos[i] = j.current + j.velocity * dt;
    bool passed = (j.target - nextPos[i]) * diff <= 0;   // bu adımda hedefe vardı ya da geçti
    if (passed || fabsf(j.target - nextPos[i]) < ARRIVE_DEG) nextPos[i] = j.target;
    nextPos[i] = constrain(nextPos[i], (float)j.lowDeg, (float)j.highDeg);
  }

  // Ara adım katlanma koruması: önce kapanan dirsek, yetmezse geri giden omuz bekler
  if (nextPos[J_DIRSEK] < minElbowFor(nextPos[J_OMUZ])) {
    if (nextPos[J_DIRSEK] < joints[J_DIRSEK].current) {
      nextPos[J_DIRSEK] = min(joints[J_DIRSEK].current, minElbowFor(nextPos[J_OMUZ]));
      joints[J_DIRSEK].velocity = 0;
    }
    if (nextPos[J_DIRSEK] < minElbowFor(nextPos[J_OMUZ]) && nextPos[J_OMUZ] < joints[J_OMUZ].current) {
      nextPos[J_OMUZ] = joints[J_OMUZ].current;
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
  loadStore();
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
  for (IrSensor& ir : irSensors) ir.high = analogReadMilliVolts(ir.pin) > IR_HIGH_MV;
  pocketFull = !irSensors[1].high;
  ag::begin(SUBSCRIBE_TO, 4);
  publishAll();
}

const unsigned long ALIVE_MS = 2000;
unsigned long lastAlive = 0;
String rx;

void loop() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') { handleCommand(rx); rx = ""; }
    else if (rx.length() < 256) rx += c;
  }
  unsigned long now = millis();
  if (now - lastAlive >= ALIVE_MS) { lastAlive = now; sendLine(true); }
  ag::Message m;
  while (ag::receive(m)) handleMessage(m.topic, m.json);
  if (ag::connectedNow()) publishAll();
  stepPocket(now);
  stepLine(now);
  stepArmTask(now);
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
