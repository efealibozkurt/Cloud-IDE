/**
 * Cloud IDE içine gömülü uygulama demoları (Örnekler menüsündeki "Demolar" bölümü).
 * Demo, ilk açılışta kullanıcı verisi altındaki `demolar/<ad>/<ad>.ino` dosyasına yazılır;
 * kullanıcı düzenlediyse dosya ezilmez.
 */

export interface UygulamaDemolari {
  ad: string
  aciklama: string
  /** Sketch'in tam kaynak kodu */
  icerik: string
  /** Demo açıldığında seçilecek temel FQBN */
  fqbn?: string
  /** Kart seçenekleri (ör. STM32 için pnum) */
  boardOptions?: Record<string, string>
}

const FLASOR_KODU = `// Demo_Flasor — STM32F407 polis flaşörü
// LD5 kırmızı = PD14, LD6 mavi = PD15; LD3 yeşil (PD12) ve LD4 turuncu (PD13) sönük
// Donanım: STM32F4 Discovery uyumlu (ST-Link V2 üzerinden yüklenir)

void setup() {
  pinMode(PD12, OUTPUT);
  pinMode(PD13, OUTPUT);
  pinMode(PD14, OUTPUT);
  pinMode(PD15, OUTPUT);
  digitalWrite(PD12, LOW);
  digitalWrite(PD13, LOW);
  digitalWrite(PD14, LOW);
  digitalWrite(PD15, LOW);
}

void loop() {
  // Kırmızı çift çakma (LD5 / PD14)
  digitalWrite(PD14, HIGH);
  digitalWrite(PD15, LOW);
  delay(120);
  digitalWrite(PD14, LOW);
  digitalWrite(PD15, LOW);
  delay(60);
  digitalWrite(PD14, HIGH);
  digitalWrite(PD15, LOW);
  delay(120);
  digitalWrite(PD14, LOW);
  digitalWrite(PD15, LOW);
  delay(180);

  // Mavi çift çakma (LD6 / PD15)
  digitalWrite(PD14, LOW);
  digitalWrite(PD15, HIGH);
  delay(120);
  digitalWrite(PD14, LOW);
  digitalWrite(PD15, LOW);
  delay(60);
  digitalWrite(PD14, LOW);
  digitalWrite(PD15, HIGH);
  delay(120);
  digitalWrite(PD14, LOW);
  digitalWrite(PD15, LOW);
  delay(180);
}
`

export const UYGULAMA_DEMOLARI: UygulamaDemolari[] = [
  {
    ad: 'Demo_Flasor',
    aciklama: 'STM32F407 polis flaşörü — LD5 kırmızı (PD14) / LD6 mavi (PD15)',
    icerik: FLASOR_KODU,
    fqbn: 'STMicroelectronics:stm32:GenF4',
    boardOptions: { pnum: 'BLACK_F407VG' }
  }
]
