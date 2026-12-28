import { yorumlariTemizle } from './pinCheck'

/**
 * Uno simülasyonunda karşılığı olmayan donanım/yazılım kullanımlarını kaynak metninden
 * yakalar. Amaç kullanıcıyı "simülasyon sessizce dondu" durumunda bırakmamak; panelde
 * hangi özelliğin desteklenmediğini açıkça yazmak.
 *
 * Desteklenenler (bilerek listede yok): analogRead/analogWrite, Serial, EEPROM, Wire
 * (TWI/I2C), Servo, LiquidCrystal (paralel 4 bit), tone/noTone, pulseIn, HC-SR04,
 * buzzer, LCD, indirilebilir I2C sensör modelleri (BME280/BMP280/MPU6050/HMC/QMC) ve
 * UART GPS (TinyGPSPlus).
 */
const DESTEKLENMEYEN_KURALLAR: Array<{ etiket: string; desen: RegExp }> = [
  { etiket: 'SPI (SPI.h)', desen: /#\s*include\s*<\s*SPI\.h\s*>|\bSPI\s*\.\s*begin\s*\(/ },
  { etiket: 'SoftwareSerial', desen: /#\s*include\s*<\s*SoftwareSerial\.h\s*>|\bSoftwareSerial\s+\w+\s*\(/ },
  { etiket: 'SD / Ethernet / Wi-Fi', desen: /#\s*include\s*<\s*(SD|Ethernet|WiFi|ESP8266WiFi)\.h\s*>/ },
  { etiket: 'NeoPixel / FastLED', desen: /#\s*include\s*<\s*(Adafruit_NeoPixel|FastLED)\.h\s*>/ },
  { etiket: 'I2C LCD (LiquidCrystal_I2C)', desen: /#\s*include\s*<\s*LiquidCrystal_I2C\.h\s*>/ },
  { etiket: 'OLED / grafik ekran', desen: /#\s*include\s*<\s*(Adafruit_SSD1306|Adafruit_GFX|U8g2lib)\.h\s*>/ },
  { etiket: 'DHT sensörü', desen: /#\s*include\s*<\s*(DHT|DHT_U)\.h\s*>/ },
  { etiket: 'OneWire / DS18B20', desen: /#\s*include\s*<\s*(OneWire|DallasTemperature)\.h\s*>/ },
  { etiket: 'LoRa / RF24 / RFID (SPI)', desen: /#\s*include\s*<\s*(LoRa|RF24|MFRC522)\.h\s*>/ }
]

/** Kaynak kodda desteklenmeyen özelliklerin etiketlerini döner (yorumlar yok sayılır) */
export function desteklenmeyenOzellikler(kod: string): string[] {
  if (!kod.trim()) return []
  const temiz = yorumlariTemizle(kod)
  const sonuc: string[] = []
  for (const kural of DESTEKLENMEYEN_KURALLAR) {
    if (kural.desen.test(temiz) && !sonuc.includes(kural.etiket)) sonuc.push(kural.etiket)
  }
  return sonuc
}
