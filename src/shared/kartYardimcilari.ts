import { asciiAd } from './turkceKod'

/**
 * Karttaki RGB LED ve düğme için Türkçe komutlar. Kartlar bunları farklı pinlere ve farklı yollarla
 * bağladığı için kod kartı derleyicinin tanımlarından öğrenir; blok ve yazılı kod aynı komutu kullanır.
 * Başlık dosyası yalnız derleme kopyasına yazılır, kullanıcının klasöründe görünmez.
 */
export const KART_BASLIGI_ADI = 'cloudide_kart.h'

export const RGB_KOMUTU = 'rgbYak'
export const BUTON_KOMUTU = 'butonBasılıMı'

export function kartBasligi(): string {
  const buton = asciiAd(BUTON_KOMUTU)
  return `// Cloud IDE bu dosyayı derleme sırasında üretir: karttaki RGB LED ve düğme.
#pragma once
#include <Arduino.h>

#if defined(RGB_BUILTIN)
inline void ${RGB_KOMUTU}(int kirmizi, int yesil, int mavi) {
  neopixelWrite(RGB_BUILTIN, kirmizi, yesil, mavi);
}
#elif defined(ARDUINO_DYDK) || defined(ARDUINO_DYM)
// Deneyap Kart ve Mini'de RGB LED üç ayrı pindedir; Kart'ta LOW, Mini'de HIGH yakar
inline void ${RGB_KOMUTU}(int kirmizi, int yesil, int mavi) {
#if defined(ARDUINO_DYDK)
  const int yak = LOW;
#else
  const int yak = HIGH;
#endif
  const int pinler[] = {LEDR, LEDG, LEDB};
  const int degerler[] = {kirmizi, yesil, mavi};
  for (int i = 0; i < 3; i++) {
    pinMode(pinler[i], OUTPUT);
    digitalWrite(pinler[i], degerler[i] > 0 ? yak : !yak);
  }
}
#else
template <int N = 0>
void ${RGB_KOMUTU}(int, int, int) { static_assert(N != 0, "Bu kartta RGB LED yok"); }
#endif

#if defined(ARDUINO_ARCH_ESP32)
inline bool ${buton}() {
#if defined(KEY_BUILTIN)
  const int pin = KEY_BUILTIN;
#elif defined(CONFIG_IDF_TARGET_ESP32C3) || defined(CONFIG_IDF_TARGET_ESP32C6)
  const int pin = 9;
#else
  const int pin = 0;
#endif
  pinMode(pin, INPUT_PULLUP);
  return digitalRead(pin) == LOW;
}
#else
template <int N = 0>
bool ${buton}() { static_assert(N != 0, "Bu kartta programdan okunabilen düğme yok"); return false; }
#endif
`
}

/**
 * Çevrilmiş (C++) kodun başına gereken hazırlık. `#line 1` sayesinde derleyicinin satır numaraları
 * kullanıcının dosyasıyla aynı kalır. Hiçbir şey gerekmiyorsa boş döner.
 */
export function kartOnEki(cpp: string): { onEk: string; baslik: boolean } {
  const kullanir = (ad: string): boolean =>
    new RegExp(`\\b${ad}\\s*\\(`).test(cpp) && !new RegExp(`\\b(void|bool|int)\\s+${ad}\\s*\\(`).test(cpp)
  const baslik = kullanir(RGB_KOMUTU) || kullanir(asciiAd(BUTON_KOMUTU))
  const led = /\bLED_BUILTIN\b/.test(cpp) && !/#\s*define\s+LED_BUILTIN\b/.test(cpp)
  if (!baslik && !led) return { onEk: '', baslik }
  const satirlar = ['#include <Arduino.h>']
  // Klasik ESP32 geliştirme kartında LED_BUILTIN tanımlı değildir; karttaki LED çoğunda GPIO 2'dedir
  if (led) satirlar.push('#if defined(ARDUINO_ARCH_ESP32) && !defined(LED_BUILTIN)', '#define LED_BUILTIN 2', '#endif')
  if (baslik) satirlar.push(`#include "${KART_BASLIGI_ADI}"`)
  return { onEk: [...satirlar, '#line 1', ''].join('\n'), baslik }
}
