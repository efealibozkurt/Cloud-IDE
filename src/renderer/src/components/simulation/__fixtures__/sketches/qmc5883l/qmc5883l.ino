#include <Wire.h>
#include <QMC5883LCompass.h>

QMC5883LCompass pusula;

void setup() {
  Serial.begin(9600);
  pusula.init();
  Serial.println("OK");
}

void loop() {
  pusula.read();
  Serial.print(pusula.getX());
  Serial.print(",");
  Serial.print(pusula.getY());
  Serial.print(",");
  Serial.println(pusula.getZ());
  delay(100);
}
