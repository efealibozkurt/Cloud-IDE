#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_BME280.h>

Adafruit_BME280 bme;

void setup() {
  Serial.begin(9600);
  if (!bme.begin(0x76)) {
    Serial.println("YOK");
    return;
  }
  Serial.println("OK");
}

void loop() {
  Serial.print(bme.readTemperature(), 2);
  Serial.print(",");
  Serial.print(bme.readHumidity(), 2);
  Serial.print(",");
  Serial.println(bme.readPressure() / 100.0F, 2);
  delay(100);
}
