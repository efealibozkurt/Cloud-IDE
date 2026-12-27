// Arduino Mega 2560 — iki butonlu çıkış testi (Cloud IDE görsel pin testi)
// D2: anlık buton (GND) — basılı tutunca çıkış çalışır, bırakınca durur
// D3: mandallı buton (GND) — her basıp bırakmada çalışır/durur (aç/kapa)
// D8: röle / çıkış (veya LED)
//
// Cloud IDE'de Mega 2560 seçiliyken:
//   Bileşenler: Buton (D2, ANLIK), Buton (D3, MANDAL), Röle (D8)
//   Başlat → D2'yi basılı tut: röle ÇEKTİ; bırak: BIRAKTI.
//   D3'e bir kez bas: röle ÇEKTİ (bırakınca da kalır); tekrar bas: BIRAKTI.

const int BUTON_ANLIK = 2;
const int BUTON_MANDAL = 3;
const int CIKIS = 8;

void setup() {
  pinMode(BUTON_ANLIK, INPUT_PULLUP);
  pinMode(BUTON_MANDAL, INPUT_PULLUP);
  pinMode(CIKIS, OUTPUT);
}

void loop() {
  // Anlık buton: basılı tutulduğu sürece çıkışı yüksek tut
  if (digitalRead(BUTON_ANLIK) == LOW) {
    digitalWrite(CIKIS, HIGH);
  }
  // Mandallı buton: pin mandal olarak LOW kaldığı sürece çıkışı yüksek tut
  if (digitalRead(BUTON_MANDAL) == LOW) {
    digitalWrite(CIKIS, HIGH);
  }
}
