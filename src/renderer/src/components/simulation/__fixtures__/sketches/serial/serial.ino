void setup() {
  Serial.begin(9600);
  Serial.println("HAZIR");
}
void loop() {
  if (Serial.available() > 0) {
    char c = Serial.read();
    Serial.print("GELEN:");
    Serial.println(c);
  }
}
