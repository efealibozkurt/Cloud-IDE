#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_BMP280.h>

Adafruit_BMP280 bmp;

void setup() {
  Serial.begin(9600);
  if (!bmp.begin(0x76)) {
    Serial.println("YOK");
    return;
  }
  Serial.println("OK");
}

void loop() {
  Serial.print(bmp.readTemperature(), 2);
  Serial.print(",");
  Serial.println(bmp.readPressure() / 100.0F, 2);
  delay(100);
}
