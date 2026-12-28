#include <Servo.h>
Servo s;
void setup() { s.attach(9); s.write(90); }
void loop() { delay(20); }
