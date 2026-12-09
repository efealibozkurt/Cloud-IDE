import type { KutuphaneSembolKaydi, KutuphaneUyeSembolu } from '@shared/types'
import type { KartKimligi } from '../kartKimligi'

/**
 * Anlamsal denetim: sketch kaynağını ve derleme hatalarını, kurulu çekirdekten okunan kart kimliğiyle
 * karşılaştırır. İki çıktısı vardır:
 *  - ipuclari: derleme hatasının kart özelindeki gerçek nedeni ve doğru adı ("D_RGB yok → RGB_BUILTIN").
 *    Modelin hatayı anlamak için onlarca kez belge araması yapmasını önler.
 *  - uyarilar: DERLENEN ama kartta yanlış çalışacak kod (ör. Adafruit_NeoPixel'e sanal pin vermek).
 *    Derleyici bunları yakalayamaz.
 * Kurulu kütüphanelerin imzaları verilirse olmayan metot, yanlış parametre ve eksik #include için
 * kurulu sürümden doğrusunu söyler (kart kimliği olmasa da). Saf fonksiyondur; dosya okumaz, model
 * çağırmaz. Kart kimliği yoksa karta dair hiçbir şey söylemez (yanlış alarm vermez).
 */

export interface DenetimGirdisi {
  /** Sketch'in .ino/.cpp/.h dosyalarının birleşik içeriği */
  kaynak: string
  /** Derleme hata iletileri (gcc `mesaj` alanı) */
  hatalar: string[]
  kimlik: KartKimligi | null
  /** Kullanıcının isteği (niyet gerektiren denetimler için; ör. ortam sıcaklığı) */
  istek?: string
  /** Kurulu kütüphanelerin başlıklarından çıkarılmış sınıf/metot imzaları (kütüphane kimliği) */
  kutuphaneler?: KutuphaneSembolKaydi[]
}

export interface DenetimSonucu {
  ipuclari: string[]
  uyarilar: string[]
  /** Her uyarının kodda yerini bulmak için aranacak ifade (uyarilar ile aynı sırada) */
  uyariIzleri?: string[]
}

/** Yorumları ve dize/karakter sabitlerinin İÇERİĞİNİ atar (Serial.println("neopixelWrite(") kod sayılmasın) */
function yorumsuz(kaynak: string): string {
  return kaynak.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) =>
    m.startsWith('"') ? '""' : m.startsWith("'") ? "''" : ' '
  )
}

function tanimliMi(k: KartKimligi, ad: string): boolean {
  return k.pinler.has(ad) || k.takmaAdlar.has(ad)
}

function gpioOf(k: KartKimligi, ad: string): number | null {
  let a = ad
  for (let i = 0; i < 6 && k.takmaAdlar.has(a); i++) a = k.takmaAdlar.get(a)!
  return k.pinler.get(a)?.gpio ?? null
}

interface LedBilgisi {
  tur: 'adreslenebilir' | 'ayrik' | 'tek' | 'yok'
  gpio: number | null
}

function ledBilgisi(k: KartKimligi): LedBilgisi {
  const led = k.pinler.get('LED_BUILTIN')
  if (led?.sanal) return { tur: 'adreslenebilir', gpio: led.gpio }
  if (tanimliMi(k, 'LEDR') && tanimliMi(k, 'LEDG') && tanimliMi(k, 'LEDB')) return { tur: 'ayrik', gpio: led?.gpio ?? null }
  if (led) return { tur: 'tek', gpio: led.gpio }
  return { tur: 'yok', gpio: null }
}

function ledOzeti(k: KartKimligi): string {
  const l = ledBilgisi(k)
  if (l.tur === 'adreslenebilir')
    return `Bu kartın dahili LED'i tek bir adreslenebilir RGB LED: RGB_BUILTIN (= LED_BUILTIN, fiziksel GPIO ${l.gpio}); renk için neopixelWrite(RGB_BUILTIN, r, g, b).`
  if (l.tur === 'ayrik')
    return `Bu kartın dahili LED'i 3 ayrı LED: LEDR (GPIO ${gpioOf(k, 'LEDR')}), LEDG (GPIO ${gpioOf(k, 'LEDG')}), LEDB (GPIO ${gpioOf(k, 'LEDB')}); her biri digitalWrite/PWM ile sürülür.`
  if (l.tur === 'tek') return `Bu kartın dahili LED'i LED_BUILTIN (pin ${l.gpio}).`
  return "Bu kartın varyant dosyasında dahili LED tanımlı değil."
}

function butonAdi(k: KartKimligi): string | null {
  return ['GPKEY', 'KEY_BUILTIN', 'BUILTIN_KEY', 'USER_BTN', 'BOOT'].find((a) => tanimliMi(k, a)) ?? null
}

/** Derleyicinin bildirdiği tanımsız adları toplar */
export function tanimsizAdlar(hatalar: string[]): string[] {
  const adlar = new Set<string>()
  for (const h of hatalar) {
    for (const m of h.matchAll(/[‘'`"]([A-Za-z_]\w*)[’'`"] (?:was not declared in this scope|is not declared|undeclared)/g)) adlar.add(m[1])
    const uye = h.match(/has no member named [‘'`"]([A-Za-z_]\w*)[’'`"]/)
    if (uye) adlar.add(uye[1])
  }
  return [...adlar]
}

const RGB_BENZERI = /^(D_?RGB|RGB(_?LED)?(_?PIN)?|LED_?RGB|BUILTIN_?RGB|RGB_?BUILTIN_?LED|NEOPIXEL(_?PIN)?|PIN_?NEOPIXEL|LED_?(R|G|B)|LED_?(RED|GREEN|BLUE)|LED(R|G|B)|RGBLED|RGB_BUILTIN)$/i
const BUTON_BENZERI = /^(GP_?KEY|KEY_?BUILTIN|BUILTIN_?KEY|BUTTON(_?BUILTIN)?|BUILTIN_?BUTTON|USER_?(BTN|BUTTON)|BOOT(_?BUTTON)?|BTN(_?BUILTIN)?)$/i

function adIpucu(k: KartKimligi, ad: string): string | null {
  if (RGB_BENZERI.test(ad) || /^D_?LED/i.test(ad)) {
    return `'${ad}' bu kartta (${k.kartAdi}) tanımlı DEĞİL. ${ledOzeti(k)}`
  }
  if (BUTON_BENZERI.test(ad)) {
    const b = butonAdi(k)
    return b
      ? `'${ad}' bu kartta tanımlı DEĞİL. Dahili buton: ${b} (GPIO ${gpioOf(k, b)}); pinMode(${b}, INPUT_PULLUP), basılıyken LOW.`
      : `'${ad}' bu kartta tanımlı DEĞİL ve kartın varyant dosyasında dahili buton tanımı yok.`
  }
  if (/^[DA]\d+$/.test(ad)) {
    const ayni = [...k.pinler.keys()].filter((p) => p[0] === ad[0] && /^\w\d+$/.test(p))
    return `'${ad}' bu kartta tanımlı DEĞİL. Bu karttaki ${ad[0] === 'D' ? 'dijital' : 'analog'} pin adları: ${ayni.join(', ') || '(yok — GPIO numarası kullan)'}.`
  }
  return null
}

function apiIpucu(k: KartKimligi, ad: string, kaynak: string): string | null {
  const var_ = (f: string): boolean => k.apiVar.includes(f)
  if (ad === 'rgbLedWrite' && var_('neopixelWrite'))
    return `rgbLedWrite bu çekirdekte (${k.platform} ${k.surum}) YOK; aynı imzayla neopixelWrite(RGB_BUILTIN, r, g, b) kullan.`
  if (ad === 'neopixelWrite' && var_('rgbLedWrite'))
    return `neopixelWrite bu çekirdekte YOK; rgbLedWrite(RGB_BUILTIN, r, g, b) kullan.`
  if (ad === 'ledcAttach' && var_('ledcSetup'))
    return `ledcAttach bu çekirdekte (${k.platform} ${k.surum}, ESP32 Arduino 2.x API) YOK. Kullan: ledcSetup(kanal, frekans, cozunurluk); ledcAttachPin(pin, kanal); ledcWrite(kanal, deger) — ledcWrite'a pin değil KANAL verilir.`
  if ((ad === 'ledcSetup' || ad === 'ledcAttachPin') && var_('ledcAttach'))
    return `${ad} bu çekirdekte (ESP32 Arduino 3.x API) YOK. Kullan: ledcAttach(pin, frekans, cozunurluk); ledcWrite(pin, deger).`
  if (ad === 'IMU') {
    const lib = k.kutuphaneler.find((l) => l.siniflar.includes('LSM6DSM'))
    const pinVar = [...k.pinler.keys()].some((p) => p.startsWith('IMU'))
    if (lib && pinVar) {
      const include = /#\s*include\s*[<"]lsm6dsm\.h[>"]/.test(kaynak) ? '' : '#include "lsm6dsm.h" ekle ve '
      return `Hazır bir 'IMU' nesnesi yok (deneyap.h bunu sağlamaz). ${include}global olarak "LSM6DSM IMU;" tanımla; setup'ta IMU.begin() çağır. Okuma: IMU.readFloatAccelX/Y/Z(), IMU.readFloatGyroX/Y/Z(), IMU.readTempC().`
    }
    if (!pinVar) return `Bu kartta (${k.kartAdi}) dahili IMU YOK; 'IMU' kullanmak için harici bir IMU modülü ve onun kütüphanesi gerekir.`
  }
  if (ad === 'readAcceleration' || ad === 'readGyroscope') {
    if (k.kutuphaneler.some((l) => l.siniflar.includes('LSM6DSM')))
      return `LSM6DSM sınıfında ${ad} yok; readFloatAccelX/Y/Z() ve readFloatGyroX/Y/Z() kullan.`
  }
  return null
}

// ── Kütüphane kimliği ──

/** İki ad arasındaki düzenleme uzaklığı (büyük/küçük harf duyarsız) */
function uzaklik(a: string, b: string): number {
  const x = a.toLowerCase()
  const y = b.toLowerCase()
  const onceki = Array.from({ length: y.length + 1 }, (_, i) => i)
  for (let i = 1; i <= x.length; i++) {
    let solUst = onceki[0]
    onceki[0] = i
    for (let j = 1; j <= y.length; j++) {
      const gecici = onceki[j]
      onceki[j] = Math.min(onceki[j] + 1, onceki[j - 1] + 1, solUst + (x[i - 1] === y[j - 1] ? 0 : 1))
      solUst = gecici
    }
  }
  return onceki[y.length]
}

function sinifiBul(kutuphaneler: KutuphaneSembolKaydi[], sinif: string): KutuphaneSembolKaydi | undefined {
  return kutuphaneler.find((l) => l.siniflar.includes(sinif))
}

/** Sınıfın metotlarını, aranan ada en yakın olanlar başta olacak şekilde imzalarıyla listeler */
function uyeListesi(l: KutuphaneSembolKaydi, sinif: string, aranan?: string, sinir = 14): string {
  const uyeler = l.uyeler.filter((u) => u.sinif === sinif && !u.kurucu)
  const tekil = new Map<string, KutuphaneUyeSembolu>()
  for (const u of uyeler) if (!tekil.has(u.imza)) tekil.set(u.imza, u)
  // Aranan adı içeren (readTemp → readTemperature) önce, sonra düzenleme uzaklığına göre
  const icerir = (u: KutuphaneUyeSembolu): number =>
    aranan && u.ad.toLowerCase().includes(aranan.toLowerCase()) ? 0 : 1
  const sirali = [...tekil.values()].sort((a, b) =>
    aranan ? icerir(a) - icerir(b) || uzaklik(a.ad, aranan) - uzaklik(b.ad, aranan) || a.ad.localeCompare(b.ad) : 0
  )
  const gosterilen = sirali.slice(0, sinir).map((u) => u.imza)
  return gosterilen.join('; ') + (sirali.length > sinir ? `; … (+${sirali.length - sinir})` : '')
}

/** Sınıfın başlık dosyası: adı sınıfa ya da kütüphaneye en çok benzeyen başlık */
function baslikSec(l: KutuphaneSembolKaydi, sinif: string): string | undefined {
  const sade = (s: string): string => s.toLowerCase().replace(/\.(h|hpp)$/, '').replace(/[^a-z0-9]/g, '')
  return (
    l.basliklar.find((b) => sade(b) === sade(sinif)) ??
    l.basliklar.find((b) => sade(l.kutuphane).includes(sade(b)) || sade(b).includes(sade(sinif))) ??
    l.basliklar[0]
  )
}

/**
 * Derleme hatalarını kurulu kütüphanelerin gerçek API'siyle karşılaştırır: olmayan metot, yanlış
 * parametreler ve eksik #include için kurulu sürümden doğrusunu söyler. Model böylece kütüphane
 * API'sini (sürümler arası değişenler dahil) tahmin etmek ya da defalarca aramak zorunda kalmaz.
 */
export function kutuphaneIpuclari(hatalar: string[], kaynak: string, kutuphaneler: KutuphaneSembolKaydi[]): string[] {
  if (kutuphaneler.length === 0) return []
  const ipuclari: string[] = []
  const ekle = (s: string): void => {
    if (!ipuclari.includes(s)) ipuclari.push(s)
  }
  const tirnak = `[‘'\`"]`
  const kapan = `[’'\`"]`
  for (const h of hatalar) {
    // 1) Olmayan üye: 'class DHT' has no member named 'readTemp'
    const uye = h.match(new RegExp(`${tirnak}(?:class|struct) (\\w+)${kapan} has no member named ${tirnak}(\\w+)${kapan}`))
    if (uye) {
      const [, sinif, ad] = uye
      const l = sinifiBul(kutuphaneler, sinif)
      if (l) ekle(`${sinif} sınıfında '${ad}' yok (kurulu ${l.kutuphane} ${l.surum}). Bu sürümdeki metotlar: ${uyeListesi(l, sinif, ad)}`)
      continue
    }
    // 2) Yanlış parametreler: no matching function for call to 'DHT::DHT(int)' / 'Servo::attach()'
    const cagri = h.match(new RegExp(`no matching function for call to ${tirnak}(\\w+)::(\\w+)\\(`))
    if (cagri) {
      const [, sinif, ad] = cagri
      const l = sinifiBul(kutuphaneler, sinif)
      if (l) {
        const adaylar = [...new Set(l.uyeler.filter((u) => u.sinif === sinif && (ad === sinif ? u.kurucu : u.ad === ad)).map((u) => u.imza))]
        if (adaylar.length)
          ekle(`${sinif}::${ad} için kurulu ${l.kutuphane} ${l.surum} sürümündeki imzalar: ${adaylar.slice(0, 6).join('; ')}. Parametreleri buna göre ver.`)
      }
      continue
    }
    // 3) Eksik include: 'DHT' was not declared in this scope / 'Adafruit_SSD1306' does not name a type
    const tanimsiz = h.match(new RegExp(`${tirnak}(\\w+)${kapan} (?:was not declared in this scope|does not name a type|has not been declared)`))
    if (tanimsiz) {
      const sinif = tanimsiz[1]
      const l = sinifiBul(kutuphaneler, sinif)
      const baslik = l && baslikSec(l, sinif)
      if (l && baslik && !new RegExp(`#\\s*include\\s*[<"]${baslik.replace(/\./g, '\\.')}[>"]`).test(kaynak)) {
        ekle(`${sinif}, kurulu ${l.kutuphane} ${l.surum} kütüphanesindedir: dosyanın başına #include <${baslik}> ekle.`)
      }
    }
  }
  return ipuclari
}

export function anlamsalDenetle(g: DenetimGirdisi): DenetimSonucu {
  const ipuclari: string[] = []
  const uyarilar: string[] = []
  const uyariIzleri: string[] = []
  const uyar = (mesaj: string, iz: string): void => {
    uyarilar.push(mesaj)
    uyariIzleri.push(iz)
  }
  // Kurulu kütüphanelerin gerçek API'si: kart kimliğinden bağımsızdır, her kartta çalışır
  for (const ip of kutuphaneIpuclari(g.hatalar, g.kaynak, g.kutuphaneler ?? [])) if (!ipuclari.includes(ip)) ipuclari.push(ip)
  const k = g.kimlik
  if (!k) return { ipuclari, uyarilar, uyariIzleri }
  const kod = yorumsuz(g.kaynak)

  // ── Derleme hatası ipuçları ──
  for (const ad of tanimsizAdlar(g.hatalar)) {
    if (tanimliMi(k, ad)) continue
    // include denetimi dize içeriğine bakar: yorumsuz() dizeleri boşalttığı için ham kaynak verilir
    const ip = apiIpucu(k, ad, g.kaynak.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ')) ?? adIpucu(k, ad)
    if (ip && !ipuclari.includes(ip)) ipuclari.push(ip)
  }

  // ── Derlenen ama yanlış çalışan kod ──
  const led = ledBilgisi(k)
  const sanalAdlar = ['LED_BUILTIN', 'RGB_BUILTIN', 'RGBLED', 'BUILTIN_LED'].filter((a) => tanimliMi(k, a))

  // Adafruit_NeoPixel / FastLED'e sanal pin
  if (led.tur === 'adreslenebilir') {
    const neo = [...kod.matchAll(/Adafruit_NeoPixel\s+\w+\s*\(\s*[^,]+,\s*([A-Za-z_]\w*)/g)].map((m) => m[1])
    const fast = [...kod.matchAll(/addLeds\s*<[^>]*?,\s*([A-Za-z_]\w*)/g)].map((m) => m[1])
    const pinSabitleri = new Map([...kod.matchAll(/#\s*define\s+(\w+)\s+([A-Za-z_]\w*)\b/g)].map((m) => [m[1], m[2]]))
    for (const m of kod.matchAll(/(?:const\s+)?(?:int|uint8_t|byte|uint16_t)\s+(\w+)\s*=\s*([A-Za-z_]\w*)\s*;/g)) pinSabitleri.set(m[1], m[2])
    for (const p of [...neo, ...fast]) {
      const gercek = pinSabitleri.get(p) ?? p
      if (sanalAdlar.includes(gercek)) {
        uyar(
          `${p === gercek ? gercek : `${p} (= ${gercek})`} bir "sanal" pindir (SOC_GPIO_PIN_COUNT + ${led.gpio}); Adafruit_NeoPixel/FastLED bunu tanımaz ve LED yanmaz. ` +
            `Ya kütüphaneye fiziksel pin ${led.gpio} ver ya da kütüphanesiz neopixelWrite(RGB_BUILTIN, r, g, b) kullan.`,
          neo.includes(p) ? 'Adafruit_NeoPixel' : 'addLeds'
        )
        break
      }
    }
  }

  // Ayrık LED'li kartta adreslenebilir LED API'si
  if (led.tur === 'ayrik') {
    const m = kod.match(/\b(neopixelWrite|rgbLedWrite)\s*\(|(Adafruit_NeoPixel)\s+\w+\s*\([^)]*\b(?:LED_BUILTIN|LEDR|LEDG|LEDB|RGB_BUILTIN)\b/)
    if (m) {
      uyar(`Bu kartta (${k.kartAdi}) adreslenebilir RGB LED YOK; neopixelWrite / Adafruit_NeoPixel dahili LED'i yakmaz. ${ledOzeti(k)}`, m[1] ?? m[2])
    }
  }

  // Ortam sıcaklığı isteniyor ama çip sıcaklığı okunuyor
  if (/\btemperatureRead\s*\(/.test(kod) && g.istek && /ortam|oda|hava|çevre|cevre|ambient|room/i.test(g.istek) && !/çip|(^|[^a-zçğıöşü])cip|chip|işlemci|islemci|mcu/i.test(g.istek)) {
    const imu = k.kutuphaneler.some((l) => l.siniflar.includes('LSM6DSM')) && [...k.pinler.keys()].some((p) => p.startsWith('IMU'))
    uyar(
      `temperatureRead() çipin İÇ sıcaklığıdır, ortam/oda sıcaklığı değildir (çip ısındıkça yüksek okur). ` +
        (imu ? 'Bu kartta dahili IMU var: IMU.readTempC() (lsm6dsm.h) ortama daha yakın değer verir.' : 'Bu kartta dahili ortam sensörü yok; harici sensör (DHT22, DS18B20, SHT3x, BME280) gerekir — kullanıcıya belirt.'),
      'temperatureRead'
    )
  }

  return { ipuclari, uyarilar, uyariIzleri }
}

/** Ajan için tek metin bloğu; boşsa boş dize */
export function denetimMetni(s: DenetimSonucu): string {
  const parcalar: string[] = []
  if (s.ipuclari.length) parcalar.push(`KART İPUCU (kurulu çekirdekten):\n${s.ipuclari.map((i) => `- ${i}`).join('\n')}`)
  if (s.uyarilar.length)
    parcalar.push(`ANLAMSAL UYARI (kod derlense de kartta yanlış çalışır, düzelt):\n${s.uyarilar.map((i) => `- ${i}`).join('\n')}`)
  return parcalar.join('\n\n')
}
