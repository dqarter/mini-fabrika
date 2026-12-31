// İki kartın ortak ağ katmanı: Wi-Fi + MQTT (ESP32 çekirdeğindeki esp_mqtt; ek kütüphane yok).
// Bağlanma arka planda sürer, hat ve kol ağı beklemez. Her mesaj USB seri hattına da yazılır.
#pragma once
#include <WiFi.h>
#include <WiFiMulti.h>
#include <mqtt_client.h>
#include <stdarg.h>

struct WifiNet { const char* ssid; const char* pass; const char* host; };
#if __has_include("gizli.h")
#include "gizli.h"
#define AG_VAR 1
#else
#define AG_VAR 0   // gizli.h yok (py server/ag_kur.py): kart yalnız USB seri ile çalışır
#endif

namespace ag {

const int JSON_MAX = 256;
const int TOPIC_MAX = 48;
const int QUEUE_LEN = 12;
const unsigned long RETRY_MS = 5000;
struct Message { char topic[TOPIC_MAX]; char json[JSON_MAX]; };

inline QueueHandle_t inbox = nullptr;
inline esp_mqtt_client_handle_t client = nullptr;
inline volatile bool online = false;
inline volatile bool justConnected = false;
inline const char* const* topics = nullptr;
inline int topicCount = 0;
inline char brokerUri[64];

inline void onEvent(void*, esp_event_base_t, int32_t id, void* data) {
  auto* e = (esp_mqtt_event_handle_t)data;
  if (id == MQTT_EVENT_CONNECTED) {
    for (int i = 0; i < topicCount; i++) esp_mqtt_client_subscribe(e->client, topics[i], 1);
    online = true;
    justConnected = true;
  } else if (id == MQTT_EVENT_DISCONNECTED) {
    online = false;
  } else if (id == MQTT_EVENT_DATA) {
    if (e->current_data_offset != 0 || e->data_len != e->total_data_len) return;   // parçalı mesaj beklenmez
    if (e->topic_len >= TOPIC_MAX || e->data_len >= JSON_MAX) return;
    Message m;
    memcpy(m.topic, e->topic, e->topic_len); m.topic[e->topic_len] = 0;
    memcpy(m.json, e->data, e->data_len); m.json[e->data_len] = 0;
    xQueueSend(inbox, &m, 0);
  }
}

#if AG_VAR
inline void task(void*) {
  WiFiMulti multi;
  for (const WifiNet& n : WIFI_NETS) multi.addAP(n.ssid, n.pass);
  for (;;) {
    if (WiFi.status() != WL_CONNECTED) {
      if (multi.run(RETRY_MS) == WL_CONNECTED) {
        String host = WiFi.gatewayIP().toString();
        for (const WifiNet& n : WIFI_NETS) if (WiFi.SSID() == n.ssid && n.host[0]) host = n.host;
        snprintf(brokerUri, sizeof(brokerUri), "mqtt://%s:%d", host.c_str(), MQTT_PORT);
        Serial.printf("# wifi=%s ip=%s sunucu=%s\n", WiFi.SSID().c_str(), WiFi.localIP().toString().c_str(), brokerUri);
        if (client) esp_mqtt_client_set_uri(client, brokerUri);
        else {
          esp_mqtt_client_config_t cfg = {};
          cfg.broker.address.uri = brokerUri;
          cfg.credentials.username = MQTT_USER;
          cfg.credentials.authentication.password = MQTT_PASS;
          cfg.session.keepalive = 10;
          cfg.network.reconnect_timeout_ms = 3000;
          client = esp_mqtt_client_init(&cfg);
          esp_mqtt_client_register_event(client, MQTT_EVENT_ANY, onEvent, nullptr);
          esp_mqtt_client_start(client);
        }
      } else Serial.println("# wifi yok, yeniden denenecek");
    }
    vTaskDelay(pdMS_TO_TICKS(1000));
  }
}
#endif

inline void begin(const char* const* subscribeTo, int count) {
  topics = subscribeTo;
  topicCount = count;
  inbox = xQueueCreate(QUEUE_LEN, sizeof(Message));
#if AG_VAR
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  xTaskCreatePinnedToCore(task, "ag", 6144, nullptr, 1, nullptr, 0);   // loop() 1. çekirdekte
#else
  Serial.println("# gizli.h yok: yalniz USB");
#endif
}

inline bool receive(Message& m) { return xQueueReceive(inbox, &m, 0) == pdTRUE; }

/** Bağlantı yeni kurulduysa bir kez true: kart son durumunu yeniden yayınlar. */
inline bool connectedNow() {
  if (!justConnected) return false;
  justConnected = false;
  return true;
}

inline void publish(const char* topic, const char* format, ...) {
  char json[JSON_MAX];
  va_list args;
  va_start(args, format);
  vsnprintf(json, sizeof(json), format, args);
  va_end(args);
  Serial.printf("%s %s\n", topic, json);
  if (online) esp_mqtt_client_enqueue(client, topic, json, 0, 0, 0, true);
}

}  // namespace ag
