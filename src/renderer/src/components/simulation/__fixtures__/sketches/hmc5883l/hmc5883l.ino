#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_HMC5883_U.h>

Adafruit_HMC5883_Unified pusula = Adafruit_HMC5883_Unified(12345);

void setup() {
  Serial.begin(9600);
  if (!pusula.begin()) {
    Serial.println("YOK");
    return;
  }
  Serial.println("OK");
}

void loop() {
  sensors_event_t event;
  pusula.getEvent(&event);
  Serial.print(event.magnetic.x, 2);
  Serial.print(",");
  Serial.print(event.magnetic.y, 2);
  Serial.print(",");
  Serial.println(event.magnetic.z, 2);
  delay(100);
}
