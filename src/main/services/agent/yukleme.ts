/**
 * Agent'ın "yükle ve doğrula" aracı için saf yardımcılar: kodun seri hızını bulmak, yükleme
 * hatasını sınıflandırıp kullanıcıya/modele yapılacak işi söylemek.
 */

/** Koddaki Serial.begin hızı; yorumlar yok sayılır. Hiç Serial.begin yoksa null (seri çıktı beklenmez) */
export function baudBul(kaynak: string): number | null {
  const kod = kaynak.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '')
  const m = kod.match(/\bSerial\s*\.\s*begin\s*\(\s*(\d{3,7})\s*[),]/)
  if (m) return Number(m[1])
  // Serial.begin(BAUD) / Serial.begin(SERI_HIZ) gibi sabit üzerinden
  const ad = kod.match(/\bSerial\s*\.\s*begin\s*\(\s*([A-Za-z_]\w*)\s*[),]/)?.[1]
  if (ad) {
    const tanim =
      kod.match(new RegExp(`#\\s*define\\s+${ad}\\s+(\\d{3,7})\\b`)) ??
      kod.match(new RegExp(`\\b${ad}\\s*=\\s*(\\d{3,7})\\s*[;,]`))
    if (tanim) return Number(tanim[1])
    return 115200
  }
  return null
}

/** Yükleme günlüğünden bilinen hata nedenini ve çözümünü çıkarır */
export function yuklemeHatasiIpucu(gunluk: string): string | null {
  const g = gunluk.toLowerCase()
  if (/failed to connect to esp32|wrong boot mode|waiting for packet header|no serial data received/.test(g)) {
    return 'Kart yükleme moduna girmedi (ESP32). Kullanıcıdan karttaki BOOT tuşunu basılı tutmasını, yükleme "Connecting..." aşamasındayken bırakmasını isteyip tekrar dene. USB kablosunun veri kablosu olduğundan da emin olunmalı.'
  }
  if (/access is denied|erişim engellendi|resource busy|port is busy|permission denied|could not open port|opening .* failed/.test(g)) {
    return 'Seri port başka bir program tarafından kullanılıyor ya da erişim izni yok. Kullanıcıdan Arduino IDE / başka seri monitör gibi portu tutan programları kapatmasını iste.'
  }
  if (/no such file or directory|cannot find the file|port .* not found|could not find|system cannot find/.test(g) && /port|com\d|tty/.test(g)) {
    return 'Seçili port bulunamadı: kart çıkarılmış ya da farklı bir porta geçmiş olabilir. Kullanıcıdan kartı takıp üst çubuktan portu yeniden seçmesini iste.'
  }
  if (/not in sync|programmer is not responding|stk500/.test(g)) {
    return 'Kart yanıt vermedi (AVR). Seçili kart türü ya da port yanlış olabilir, ya da pinlere (0/1 RX-TX) bağlı bir modül yüklemeyi engelliyor olabilir.'
  }
  if (/a fatal error occurred: .*chip|invalid head of packet|md5 of file does not match/.test(g)) {
    return 'Yükleme sırasında iletişim bozuldu. Kısa ve kaliteli bir USB kablosuyla, gerekirse daha düşük yükleme hızıyla tekrar denenmeli.'
  }
  return null
}

/** Çıktıda kodun gerçekten çalıştığına işaret eden satır var mı (önyükleyici gürültüsü hariç) */
export function anlamliSatirlar(satirlar: string[], bootloaderDeseni: RegExp): string[] {
  return satirlar.filter((s) => s.trim() && !bootloaderDeseni.test(s))
}
