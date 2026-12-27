#include <Wire.h>

void setup() {
  Serial.begin(9600);
  Wire.begin();
  int bulunan = 0;
  for (byte adres = 1; adres < 127; adres++) {
    Wire.beginTransmission(adres);
    byte hata = Wire.endTransmission();
    if (hata == 0) {
      Serial.print("BULUNDU:");
      Serial.println(adres);
      bulunan++;
    }
  }
  Serial.print("TARAMA_BITTI:");
  Serial.println(bulunan);
}

void loop() {
  delay(100);
}
