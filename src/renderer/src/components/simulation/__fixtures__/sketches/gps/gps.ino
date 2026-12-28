#include <TinyGPS++.h>

TinyGPSPlus gps;

void setup() {
  Serial.begin(9600);
}

void loop() {
  while (Serial.available() > 0) gps.encode(Serial.read());
  if (gps.location.isUpdated()) {
    Serial.print("KONUM,");
    Serial.print(gps.location.lat(), 2);
    Serial.print(",");
    Serial.print(gps.location.lng(), 2);
    Serial.print(",");
    Serial.println(gps.speed.kmph(), 1);
  }
  delay(10);
}
