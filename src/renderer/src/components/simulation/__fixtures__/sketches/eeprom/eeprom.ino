#include <EEPROM.h>

void setup() {
  Serial.begin(9600);
  int once = EEPROM.read(0);
  Serial.print("ONCE:");
  Serial.println(once);
  EEPROM.write(0, 42);
  Serial.print("SONRA:");
  Serial.println(EEPROM.read(0));
  EEPROM.write(1, 123);
  Serial.print("IKI:");
  Serial.println(EEPROM.read(1));
}

void loop() {
  delay(100);
}
