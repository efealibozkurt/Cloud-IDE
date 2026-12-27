// Arduino Uno tam demo:
// D2 buton -> D13 LED, D8 role, D7 aktif buzzer
// A0 potansiyometre -> D9 servo + LCD + RGB kirmizi
// A1 LDR -> RGB yesil
// D4/A5 HC-SR04 -> LCD mesafe
// D10-D12 + A2-A4 LCD 16x2 (4 bit)
// Serial 9600: periyodik durum + gelen karakteri yankilar
#include <LiquidCrystal.h>
#include <Servo.h>

const int BUTON = 2;
const int LED = 13;
const int ROLE = 8;
const int BUZZER = 7;
const int SERVO = 9;
const int RGB_R = 5;
const int RGB_G = 6;
const int RGB_B = 3;
const int TRIG = 4;
const int ECHO = A5;
const int POT = A0;
const int LDR = A1;

LiquidCrystal lcd(10, 11, 12, A2, A3, A4);
Servo servo;

void setup() {
  pinMode(BUTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  pinMode(ROLE, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(RGB_R, OUTPUT);
  pinMode(RGB_G, OUTPUT);
  pinMode(RGB_B, OUTPUT);
  Serial.begin(9600);
  lcd.begin(16, 2);
  servo.attach(SERVO);
  lcd.print("Arduino Uno");
  Serial.println("HAZIR");
}

void loop() {
  bool basili = digitalRead(BUTON) == LOW;
  digitalWrite(LED, basili ? HIGH : LOW);
  digitalWrite(ROLE, basili ? HIGH : LOW);
  digitalWrite(BUZZER, basili ? HIGH : LOW);

  int pot = analogRead(POT);
  int isik = analogRead(LDR);
  analogWrite(RGB_R, map(pot, 0, 1023, 0, 255));
  analogWrite(RGB_G, map(isik, 0, 1023, 0, 255));
  analogWrite(RGB_B, basili ? 255 : 0);
  servo.write(map(pot, 0, 1023, 0, 180));

  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long sure = pulseIn(ECHO, HIGH, 20000);
  int mesafe = sure / 58;

  lcd.setCursor(0, 0);
  lcd.print("Pot:");
  lcd.print(pot);
  lcd.print("        ");
  lcd.setCursor(0, 1);
  lcd.print("Mes:");
  lcd.print(mesafe);
  lcd.print("cm      ");

  if (Serial.available() > 0) {
    char c = Serial.read();
    Serial.print("GELEN:");
    Serial.println(c);
  }
  static unsigned long son = 0;
  if (millis() - son >= 500) {
    son = millis();
    Serial.print("BUTON:");
    Serial.print(basili ? 1 : 0);
    Serial.print(" POT:");
    Serial.println(pot);
  }
  delay(40);
}
