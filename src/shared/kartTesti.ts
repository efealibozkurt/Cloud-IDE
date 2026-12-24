/** "Kartımı test et": bilinen sağlam bir test programı ve onun seri çıktısının okunması. */

export const KART_TESTI_BAUD = 115200

export function kartTestiKodu(fqbn: string): string {
  const mimari = fqbn.split(':')[1]
  const wifi = mimari === 'esp32' || mimari === 'esp8266'
  return `// Cloud IDE kart testi. Ağ şifresi kullanmaz, yalnızca çevredeki ağları listeler.
#include <Wire.h>
${mimari === 'esp32' ? '#include <WiFi.h>\n' : mimari === 'esp8266' ? '#include <ESP8266WiFi.h>\n' : ''}
void setup() {
  Serial.begin(${KART_TESTI_BAUD});
  Wire.begin();
${mimari === 'esp32' ? '  Wire.setTimeOut(20);\n' : ''}#ifdef LED_BUILTIN
  pinMode(LED_BUILTIN, OUTPUT);
#endif
${wifi ? '  WiFi.mode(WIFI_STA);\n  WiFi.disconnect();\n' : ''}}

void ledTesti() {
#ifdef LED_BUILTIN
  Serial.println(F("[TEST] LED var"));
  for (int i = 0; i < 3; i++) {
    digitalWrite(LED_BUILTIN, HIGH);
    delay(200);
    digitalWrite(LED_BUILTIN, LOW);
    delay(200);
  }
#else
  Serial.println(F("[TEST] LED yok"));
#endif
}

void i2cTesti() {
  int bulunan = 0;
  Serial.println(F("[TEST] ADIM i2c"));
  for (byte adres = 1; adres < 127; adres++) {
    Wire.beginTransmission(adres);
    if (Wire.endTransmission() == 0) {
      Serial.print(F("[TEST] I2C 0x"));
      if (adres < 16) Serial.print('0');
      Serial.println(adres, HEX);
      bulunan++;
    }
  }
  Serial.print(F("[TEST] I2C_SAYI "));
  Serial.println(bulunan);
}
${
  wifi
    ? `
void wifiTesti() {
  Serial.println(F("[TEST] ADIM wifi"));
  int sayi = WiFi.scanNetworks();
  Serial.print(F("[TEST] WIFI_SAYI "));
  Serial.println(sayi);
  for (int i = 0; i < sayi && i < 10; i++) {
    Serial.print(F("[TEST] WIFI "));
    Serial.print(WiFi.RSSI(i));
    Serial.print(' ');
    Serial.println(WiFi.SSID(i));
  }
  WiFi.scanDelete();
}
`
    : ''
}
void loop() {
  Serial.println(F("[TEST] BASLA"));
${
  mimari === 'esp32'
    ? `  Serial.printf("[TEST] CIP %s, %u MHz, flash %u MB, bos RAM %u KB, PSRAM %u KB\\n", ESP.getChipModel(),
                (unsigned)ESP.getCpuFreqMHz(), (unsigned)(ESP.getFlashChipSize() / 1048576),
                (unsigned)(ESP.getFreeHeap() / 1024), (unsigned)(ESP.getPsramSize() / 1024));
`
    : mimari === 'esp8266'
      ? `  Serial.printf("[TEST] CIP ESP8266, %u MHz, flash %u MB, bos RAM %u KB\\n", (unsigned)ESP.getCpuFreqMHz(),
                (unsigned)(ESP.getFlashChipRealSize() / 1048576), (unsigned)(ESP.getFreeHeap() / 1024));
`
      : ''
}  ledTesti();
  i2cTesti();
${wifi ? '  wifiTesti();\n' : ''}  Serial.println(F("[TEST] BITTI"));
  delay(2000);
}
`
}

export interface KartTestSonucu {
  bitti: boolean
  cip?: string
  led?: boolean
  i2c?: string[]
  wifi?: { sayi: number; aglar: { ad: string; sinyal: number }[] }
  /** Sonuç yarıda kaldıysa hangi adımda */
  adim?: 'i2c' | 'wifi'
}

/** Son test turunun satırlarını okur; hiç test satırı yoksa null */
export function kartTestiCoz(satirlar: string[]): KartTestSonucu | null {
  let sonuc: KartTestSonucu | null = null
  let tamTur: KartTestSonucu | null = null
  for (const satir of satirlar) {
    const m = satir.match(/\[TEST\] (\w+) ?(.*)$/)
    if (!m) continue
    const [, tur, deger] = m
    if (tur === 'BASLA') sonuc = { bitti: false }
    sonuc ??= { bitti: false }
    if (tur === 'CIP') sonuc.cip = deger.trim()
    else if (tur === 'LED') sonuc.led = deger.trim() === 'var'
    else if (tur === 'ADIM') sonuc.adim = deger.trim() as 'i2c' | 'wifi'
    else if (tur === 'I2C') (sonuc.i2c ??= []).push(deger.trim())
    else if (tur === 'I2C_SAYI') sonuc.i2c ??= []
    else if (tur === 'WIFI_SAYI') sonuc.wifi = { sayi: Number(deger), aglar: [] }
    else if (tur === 'WIFI') {
      const ag = deger.match(/^(-?\d+) (.*)$/)
      if (ag) sonuc.wifi?.aglar.push({ sinyal: Number(ag[1]), ad: ag[2] })
    } else if (tur === 'BITTI') {
      sonuc.bitti = true
      tamTur = sonuc
    }
  }
  // Yeni tur yarıda görünüyorsa tamamlanmış olanı göster
  return tamTur ?? sonuc
}
