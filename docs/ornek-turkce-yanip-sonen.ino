// cloudide:türkçe
// Dahili LED'i yakıp söndürür ve kaç kez yandığını seri porta yazar.

sabit tam SÜRE = 500;
tam sayaç = 0;

boş yanıpSön(tam süre) {
  dijitalYaz(DAHİLİ_LED, YÜKSEK);
  bekle(süre);
  dijitalYaz(DAHİLİ_LED, DÜŞÜK);
  bekle(süre);
}

boş kurulum() {
  Seri.başlat(9600);
  pinAyarla(DAHİLİ_LED, ÇIKIŞ);
}

boş döngü() {
  yanıpSön(SÜRE);
  sayaç++;
  eğer (sayaç == 10) {
    Seri.satırYaz("On kez yandı");
    sayaç = 0;
  } değilse {
    Seri.satırYaz(sayaç);
  }
}
