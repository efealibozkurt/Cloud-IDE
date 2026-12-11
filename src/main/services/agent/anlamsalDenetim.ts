import type { KutuphaneSembolKaydi, KutuphaneUyeSembolu } from '@shared/types'
import { gpioIcinKartEtiketi, kartPinAnalizi, mcuPinKisitlari, type KartKimligi } from '../kartKimligi'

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

// ── Pin ve çevre birimi çözümleme ──

interface PinReferansKullanimi {
  token: string
  rol: 'cikis' | 'giris' | 'diger'
  cagri: string
  iz: string
}

interface CozulenPin {
  gpio: number | null
  hamSayiMi: boolean
  kaynakAd: string
}

function sabitKaynakHaritasi(kod: string): Map<string, string> {
  const harita = new Map<string, string>()
  for (const m of kod.matchAll(/#\s*define\s+([A-Za-z_]\w*)\s+([^\s/]+)\b/g)) {
    if (!harita.has(m[1])) harita.set(m[1], m[2].trim())
  }
  for (const m of kod.matchAll(
    /\b(?:(?:constexpr|const|static|volatile)\s+)*(?:unsigned\s+)?(?:uint8_t|int|byte|uint16_t|int8_t|short|long|gpio_num_t)\s+([A-Za-z_]\w*)\s*=\s*([^;]+);/g
  )) {
    if (!/\b(?:constexpr|const)\b/.test(m[0])) {
      const oncesi = kod.slice(0, m.index ?? 0)
      if ((oncesi.match(/\{/g)?.length ?? 0) !== (oncesi.match(/\}/g)?.length ?? 0)) continue
    }
    const deger = m[2].trim()
    if (/^(?:\d+|-1|[A-Za-z_]\w*)$/.test(deger) && !harita.has(m[1])) {
      harita.set(m[1], deger)
    }
  }
  return harita
}

function pinTokenCoz(
  token: string,
  k: KartKimligi,
  sabitler: Map<string, string>,
  derinlik = 0,
  hamZorla = false
): CozulenPin {
  const t = token.trim()
  if (!t || t === '-1' || derinlik > 6) return { gpio: null, hamSayiMi: false, kaynakAd: t }
  if (/^\d+$/.test(t)) return { gpio: Number(t), hamSayiMi: true, kaynakAd: t }
  if (tanimliMi(k, t)) return { gpio: gpioOf(k, t), hamSayiMi: false, kaynakAd: t }
  const sonraki = sabitler.get(t)
  if (sonraki) {
    const r = pinTokenCoz(sonraki, k, sabitler, derinlik + 1, hamZorla)
    return { gpio: r.gpio, hamSayiMi: r.hamSayiMi, kaynakAd: derinlik === 0 ? t : r.kaynakAd }
  }
  return { gpio: null, hamSayiMi: false, kaynakAd: t }
}

function pinKullanimlariniTopla(kod: string): PinReferansKullanimi[] {
  const liste: PinReferansKullanimi[] = []
  const ekle = (tok: string | undefined, rol: PinReferansKullanimi['rol'], cagri: string, iz: string): void => {
    const t = tok?.trim()
    if (!t || t === '-1' || !/^(?:\d+|[A-Za-z_]\w*)$/.test(t)) return
    liste.push({ token: t, rol, cagri, iz })
  }

  for (const m of kod.matchAll(/\bpinMode\s*\(\s*([^,)]+)\s*,\s*([^,)]+)\s*\)/g)) {
    const mod = m[2].trim()
    const rol: PinReferansKullanimi['rol'] = mod === 'OUTPUT' || mod === 'OUTPUT_OPEN_DRAIN' ? 'cikis' : 'giris'
    ekle(m[1], rol, 'pinMode', 'pinMode')
  }
  for (const m of kod.matchAll(/\b(digitalWrite|analogWrite|ledcAttachPin|ledcAttach|dacWrite)\s*\(\s*([^,)]+)\s*,/g)) {
    ekle(m[2], 'cikis', m[1], m[1])
  }
  for (const m of kod.matchAll(/\b(digitalRead|analogRead|touchRead)\s*\(\s*([^,)]+)\s*\)/g)) {
    ekle(m[2], 'giris', m[1], m[1])
  }
  for (const m of kod.matchAll(/\battachInterrupt\s*\(\s*digitalPinToInterrupt\s*\(\s*([^,)]+)\s*\)/g)) {
    ekle(m[1], 'giris', 'attachInterrupt', 'attachInterrupt')
  }
  for (const m of kod.matchAll(/\bLoRa\s*\.\s*setPins\s*\(\s*([^,)]+)\s*,\s*([^,)]+)\s*,\s*([^,)]+)\s*\)/g)) {
    ekle(m[1], 'cikis', 'LoRa.setPins', 'LoRa')
    ekle(m[2], 'cikis', 'LoRa.setPins', 'LoRa')
    ekle(m[3], 'giris', 'LoRa.setPins', 'LoRa')
  }
  for (const m of kod.matchAll(/\bSPI\s*\.\s*begin\s*\(\s*([^,)]+)\s*,\s*([^,)]+)\s*,\s*([^,)]+)(?:\s*,\s*([^,)]+))?\s*\)/g)) {
    ekle(m[1], 'cikis', 'SPI.begin', 'SPI')
    ekle(m[2], 'giris', 'SPI.begin', 'SPI')
    ekle(m[3], 'cikis', 'SPI.begin', 'SPI')
    ekle(m[4], 'cikis', 'SPI.begin', 'SPI')
  }
  for (const m of kod.matchAll(/\bWire\s*\.\s*begin\s*\(\s*([^,)]+)\s*,\s*([^,)]+)\s*\)/g)) {
    ekle(m[1], 'diger', 'Wire.begin', 'Wire')
    ekle(m[2], 'diger', 'Wire.begin', 'Wire')
  }
  for (const m of kod.matchAll(/\bRF24\s+\w+\s*\(\s*([^,)]+)\s*,\s*([^,)]+)\s*\)/g)) {
    ekle(m[1], 'cikis', 'RF24', 'RF24')
    ekle(m[2], 'cikis', 'RF24', 'RF24')
  }
  for (const m of kod.matchAll(/\bMFRC522\s+\w+\s*\(\s*([^,)]+)\s*,\s*([^,)]+)\s*\)/g)) {
    ekle(m[1], 'cikis', 'MFRC522', 'MFRC522')
    ekle(m[2], 'cikis', 'MFRC522', 'MFRC522')
  }
  for (const m of kod.matchAll(/\bSerial[12]\s*\.\s*begin\s*\(\s*[^,)]+\s*,\s*[^,)]+\s*,\s*([^,)]+)\s*,\s*([^,)]+)\s*\)/g)) {
    ekle(m[1], 'giris', 'Serial.begin', 'begin')
    ekle(m[2], 'cikis', 'Serial.begin', 'begin')
  }
  return liste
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

  // ── Pin dili, yasaklı/sadece-giriş pinler ve özel SPI denetimi ──
  const analiz = kartPinAnalizi(k)
  const sabitler = sabitKaynakHaritasi(kod)
  const kullanimlar = pinKullanimlariniTopla(kod)
  const kisit = mcuPinKisitlari(k.mcu)
  const guvenliListe = analiz.guvenliPinler.join(', ') || 'kart kimliğindeki boş pinler'
  const tumGpio = new Set<number>()
  for (const v of k.pinler.values()) {
    if (!v.sanal && v.gpio !== null) tumGpio.add(v.gpio)
  }

  const tanimsizGpiolar = new Set<number>()
  let tanimsizIz = ''
  const hamGpioOnerileri = new Set<string>()
  let hamGpioIz = ''
  let flashUyari: { gpio: number; iz: string } | null = null
  let girisUyari: { ad: string; gpio: number; iz: string } | null = null

  for (const kul of kullanimlar) {
    const coz = pinTokenCoz(kul.token, k, sabitler)
    if (coz.gpio === null) continue

    if (!flashUyari && kisit.flash.has(coz.gpio)) {
      flashUyari = { gpio: coz.gpio, iz: kul.iz }
    }
    if (!girisUyari && kul.rol === 'cikis' && kisit.sadeceGiris.has(coz.gpio)) {
      girisUyari = { ad: coz.kaynakAd, gpio: coz.gpio, iz: kul.iz }
    }

    if (analiz.dijitalMakrolar.length >= 2 && coz.hamSayiMi) {
      if (tumGpio.size >= 4 && !tumGpio.has(coz.gpio)) {
        tanimsizGpiolar.add(coz.gpio)
        if (!tanimsizIz) tanimsizIz = kul.iz
      } else {
        const etiket = gpioIcinKartEtiketi(k, coz.gpio)
        if (etiket) {
          hamGpioOnerileri.add(`${coz.gpio} → ${etiket}`)
          if (!hamGpioIz) hamGpioIz = kul.iz
        }
      }
    }
  }

  if (tanimsizGpiolar.size > 0) {
    uyar(
      `Kodda kullanılan GPIO ${[...tanimsizGpiolar].join(', ')} bu kartın (${k.kartAdi}) pin haritasında bulunmuyor. Kart kimliğindeki geçerli pin makrolarını (${analiz.guvenliPinler.join(', ') || 'D*'}) kullan.`,
      tanimsizIz
    )
  }
  if (hamGpioOnerileri.size > 0) {
    uyar(
      `Bu kartta (${k.kartAdi}) ham GPIO numarası yerine kart üstü pin makrolarını kullan: ${[...hamGpioOnerileri].slice(0, 6).join(', ')}.`,
      hamGpioIz
    )
  }
  if (flashUyari) {
    uyar(
      `GPIO ${flashUyari.gpio} kartın flash belleğine bağlıdır; kullanılırsa kart kilitlenir. Yerine güvenli pinlerden birini (${guvenliListe}) kullan.`,
      flashUyari.iz
    )
  }
  if (girisUyari) {
    uyar(
      `${girisUyari.ad} (GPIO ${girisUyari.gpio}) yalnızca giriş (input-only) pinidir; çıkış/CS/RST/SPI olarak çalışmaz. Yerine güvenli pinlerden birini (${guvenliListe}) kullan.`,
      girisUyari.iz
    )
  }

  if (analiz.ozelSpi) {
    const spiModulu = g.kaynak.match(/#\s*include\s*[<"](LoRa|RF24|MFRC522|RadioLib)\.h[>"]/) ?? kod.match(/\b(LoRa)\s*\.\s*begin\s*\(/)
    if (spiModulu && !/\bSPI\s*\.\s*begin\s*\([^)]*,[^)]*,[^)]+\)/.test(kod)) {
      uyar(
        `Bu kartın (${k.kartAdi}) SPI pinleri standart ESP32'den farklıdır. Modülü başlatmadan önce SPI.begin(SCK, MISO, MOSI, SS); çağır (aksi halde derlense de haberleşme çalışmaz).`,
        spiModulu[1]
      )
    }
  }

  return { ipuclari, uyarilar, uyariIzleri }
}

function sayisalSabitler(kod: string): Map<string, number> {
  const m = new Map<string, number>()
  const sayi = (s: string): number | null => {
    const t = s.trim()
    if (/^0x[0-9a-f]+$/i.test(t)) return Number.parseInt(t, 16)
    if (/^\d+(?:e\d+)?$/i.test(t)) return Number(t)
    return null
  }
  for (const x of kod.matchAll(/#\s*define\s+([A-Za-z_]\w*)\s+([^\s/]+)/g)) {
    const v = sayi(x[2])
    if (v !== null && Number.isFinite(v)) m.set(x[1], v)
  }
  for (const x of kod.matchAll(/\b(?:constexpr|const)\s+(?:unsigned\s+)?(?:long|int|uint32_t|uint16_t|uint8_t|byte|double|float)\s+([A-Za-z_]\w*)\s*=\s*([^;]+);/g)) {
    const v = sayi(x[2])
    if (v !== null && Number.isFinite(v)) m.set(x[1], v)
  }
  return m
}

function ifadeSayisi(ifade: string, sabitler: Map<string, number>): number | null {
  const t = ifade.trim()
  if (/^0x[0-9a-f]+$/i.test(t)) return Number.parseInt(t, 16)
  if (/^\d+(?:e\d+)?$/i.test(t)) return Number(t)
  return sabitler.get(t) ?? null
}

/**
 * Aynı projedeki birden fazla sketch arasında LoRa haberleşme parametrelerinin (frekans, syncWord,
 * spreading factor) birbiriyle uyuşup uyuşmadığını kontrol eder. Saf fonksiyondur.
 */
export function cokluSketchDenetle(sketchler: Array<{ ad: string; kaynak: string }>): string[] {
  if (sketchler.length < 2) return []
  const loraKayitlar: Array<{ ad: string; freq: number; sync?: number; sf?: number }> = []

  for (const s of sketchler) {
    const kod = yorumsuz(s.kaynak)
    const beg = kod.match(/\bLoRa\s*\.\s*begin\s*\(\s*([^)]+)\s*\)/)
    if (!beg) continue
    const sabitler = sayisalSabitler(kod)
    const freq = ifadeSayisi(beg[1], sabitler)
    if (freq === null) continue
    const sw = kod.match(/\bLoRa\s*\.\s*setSyncWord\s*\(\s*([^)]+)\s*\)/)
    const sf = kod.match(/\bLoRa\s*\.\s*setSpreadingFactor\s*\(\s*([^)]+)\s*\)/)
    loraKayitlar.push({
      ad: s.ad,
      freq,
      sync: sw ? (ifadeSayisi(sw[1], sabitler) ?? undefined) : undefined,
      sf: sf ? (ifadeSayisi(sf[1], sabitler) ?? undefined) : undefined
    })
  }

  if (loraKayitlar.length < 2) return []
  const uyarilar: string[] = []

  const frekanslar = new Set(loraKayitlar.map((r) => r.freq))
  if (frekanslar.size > 1) {
    const ozet = loraKayitlar.map((r) => `${r.ad}: ${r.freq >= 1e6 ? `${r.freq / 1e6} MHz` : r.freq}`).join(', ')
    uyarilar.push(`Alıcı/Verici LoRa frekansları uyuşmuyor (${ozet}); iki kart haberleşemez. Her iki sketch'te aynı frekansı kullan.`)
  }

  const syncVar = loraKayitlar.some((r) => r.sync !== undefined)
  if (syncVar) {
    const syncDegerleri = new Set(loraKayitlar.map((r) => (r.sync !== undefined ? `0x${r.sync.toString(16).toUpperCase()}` : 'varsayılan')))
    if (syncDegerleri.size > 1) {
      const ozet = loraKayitlar.map((r) => `${r.ad}: ${r.sync !== undefined ? `0x${r.sync.toString(16).toUpperCase()}` : 'varsayılan'}`).join(', ')
      uyarilar.push(`Alıcı/Verici LoRa syncWord ayarları uyuşmuyor (${ozet}); iki kart birbirinin paketini görmez.`)
    }
  }

  const sfVar = loraKayitlar.some((r) => r.sf !== undefined)
  if (sfVar) {
    const sfDegerleri = new Set(loraKayitlar.map((r) => (r.sf !== undefined ? String(r.sf) : 'varsayılan(7)')))
    if (sfDegerleri.size > 1) {
      const ozet = loraKayitlar.map((r) => `${r.ad}: ${r.sf !== undefined ? `SF${r.sf}` : 'varsayılan(7)'}`).join(', ')
      uyarilar.push(`Alıcı/Verici LoRa SpreadingFactor ayarları uyuşmuyor (${ozet}); her iki tarafta aynı olmalı.`)
    }
  }

  return uyarilar
}

/** Ajan için tek metin bloğu; boşsa boş dize */
export function denetimMetni(s: DenetimSonucu): string {
  const parcalar: string[] = []
  if (s.ipuclari.length) parcalar.push(`KART İPUCU (kurulu çekirdekten):\n${s.ipuclari.map((i) => `- ${i}`).join('\n')}`)
  if (s.uyarilar.length)
    parcalar.push(`ANLAMSAL UYARI (kod derlense de kartta yanlış çalışır, düzelt):\n${s.uyarilar.map((i) => `- ${i}`).join('\n')}`)
  return parcalar.join('\n\n')
}
