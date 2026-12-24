import type { OtaProtocol } from './types'

/**
 * OTA (kablosuz .bin yükleme) için saf paylaşılan yardımcılar:
 * - Hedef IP / `.local` özel ağ güvenlik doğrulaması
 * - Derleme klasöründen doğru uygulama `.bin` dosyasını seçme
 * - Sketch kaynak kodunda OTA hazırlık durumu denetimi
 */

export interface OtaKaynakDosya {
  dosya: string
  icerik: string
}

export interface OtaHazirlikSonucu {
  hazir: boolean
  onerilenProtokol: OtaProtocol
  arduinoOtaVar: boolean
  arduinoOtaHandleVar: boolean
  httpOtaVar: boolean
  httpOtaLoopVar: boolean
  wifiVar: boolean
  eksikler: string[]
}

const YARDIMCI_BIN_DESENI = /(bootloader|partitions|boot_app|merged|factory|otadata|spiffs|littlefs|filesystem)/i

/** IPv4 adresinin RFC1918 özel ağ veya link-local aralığında olup olmadığını doğrular. */
export function ozelIpv4Mu(ip: string, izinVerLoopback = false): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip.trim())
  if (!m) return false
  const oktetler = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])]
  if (oktetler.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) return false
  const [a, b] = oktetler
  if (a === 10) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 169 && b === 254) return true
  if (izinVerLoopback && a === 127) return true
  return false
}

/**
 * OTA hedefinin güvenli yerel ağ adresi olduğunu doğrular.
 * İnternet (public IP / genel alan adı) hedefleri güvenlik nedeniyle reddedilir.
 */
export function otaHedefDogrula(hamHost: string, izinVerLoopback = false): { ok: true; host: string } | { ok: false; hata: string } {
  const host = hamHost.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '')
  if (!host || host.length > 253) {
    return { ok: false, hata: 'Geçerli bir yerel IP adresi veya .local cihaz adı girin.' }
  }
  if (/[\s/\\?#@]/.test(host)) {
    return { ok: false, hata: 'Hedef adres geçersiz karakter içeriyor.' }
  }
  if (ozelIpv4Mu(host, izinVerLoopback)) return { ok: true, host }
  if (/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.local$/i.test(host)) {
    return { ok: true, host }
  }
  if (izinVerLoopback && host.toLowerCase() === 'localhost') return { ok: true, host: '127.0.0.1' }
  return {
    ok: false,
    hata: 'Güvenlik nedeniyle OTA yalnızca yerel ağ (192.168.x.x, 10.x.x.x, 172.16–31.x.x, 169.254.x.x) veya .local adreslerine gönderilebilir.'
  }
}

/**
 * `arduino-cli --output-dir` çıktısındaki `.bin` dosyalarından ana firmware imajını seçer.
 * `bootloader`, `partitions`, `boot_app`, `merged`, `spiffs` gibi yardımcı imajlar elenir.
 */
export function firmwareBinSec(dosyaAdlari: string[], sketchAdi?: string, target: 'firmware' | 'filesystem' = 'firmware'): string | null {
  const binler = dosyaAdlari.filter((ad) => ad.toLowerCase().endsWith('.bin'))
  if (binler.length === 0) return null

  const tabanAdi = (yol: string): string => yol.split(/[\\/]/).pop() ?? yol

  if (target === 'filesystem') {
    const fsBin = binler.find((ad) => /(littlefs|spiffs|filesystem)/i.test(tabanAdi(ad)))
    return fsBin ?? null
  }

  const adaylar = binler.filter((ad) => !YARDIMCI_BIN_DESENI.test(tabanAdi(ad)))
  if (adaylar.length === 0) return null

  if (sketchAdi) {
    const beklenen = `${sketchAdi.toLowerCase()}.ino.bin`
    const tam = adaylar.find((ad) => tabanAdi(ad).toLowerCase() === beklenen)
    if (tam) return tam
    const onek = adaylar.find((ad) => tabanAdi(ad).toLowerCase().startsWith(sketchAdi.toLowerCase()))
    if (onek) return onek
  }

  const inoBin = adaylar.find((ad) => tabanAdi(ad).toLowerCase().endsWith('.ino.bin'))
  return inoBin ?? adaylar[0]
}

/** Yorum satırlarını temizleyerek OTA kurulum durumunu analiz eder. */
function yorumsuz(kod: string): string {
  return kod.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ')
}

export function otaHazirlikDenetle(dosyalar: OtaKaynakDosya[]): OtaHazirlikSonucu {
  const birlesik = dosyalar.map((d) => yorumsuz(d.icerik)).join('\n')

  const arduinoOtaVar = /#include\s*[<"]ArduinoOTA\.h[>"]/.test(birlesik) || /\bArduinoOTA\.begin\s*\(/.test(birlesik)
  const arduinoOtaHandleVar = /\bArduinoOTA\.handle\s*\(/.test(birlesik)

  const elegantOtaVar = /#include\s*[<"]ElegantOTA\.h[>"]/.test(birlesik) || /\bElegantOTA\.begin\s*\(/.test(birlesik)
  const httpUpdateServerVar =
    /#include\s*[<"](?:ESP8266)?HTTPUpdateServer\.h[>"]/.test(birlesik) || /\bUpdate\.begin\s*\(/.test(birlesik)
  const httpOtaVar = elegantOtaVar || httpUpdateServerVar
  const httpOtaLoopVar = !elegantOtaVar || /\bElegantOTA\.loop\s*\(/.test(birlesik)

  const wifiVar = /\bWiFi\.begin\s*\(/.test(birlesik) || /\bWiFi\.softAP\s*\(/.test(birlesik) || /\bWiFiMulti\b/.test(birlesik)

  const eksikler: string[] = []
  if (!wifiVar) eksikler.push('Wi-Fi bağlantısı (WiFi.begin / softAP) görünmüyor.')
  if (!arduinoOtaVar && !httpOtaVar) {
    eksikler.push('Kodda OTA kütüphanesi (#include <ArduinoOTA.h> veya ElegantOTA.h) bulunamadı.')
  } else {
    if (arduinoOtaVar && !arduinoOtaHandleVar) {
      eksikler.push('loop() içinde ArduinoOTA.handle() çağrısı eksik.')
    }
    if (elegantOtaVar && !httpOtaLoopVar) {
      eksikler.push('loop() içinde ElegantOTA.loop() çağrısı eksik.')
    }
  }

  const onerilenProtokol: OtaProtocol = httpOtaVar && !arduinoOtaVar ? 'http-update' : 'arduino-ota'
  const hazir = wifiVar && ((arduinoOtaVar && arduinoOtaHandleVar) || (httpOtaVar && httpOtaLoopVar))

  return {
    hazir,
    onerilenProtokol,
    arduinoOtaVar,
    arduinoOtaHandleVar,
    httpOtaVar,
    httpOtaLoopVar,
    wifiVar,
    eksikler
  }
}

export function varsayilanOtaPortu(protocol: OtaProtocol, fqbn?: string | null): number {
  if (protocol === 'http-update') return 80
  if (fqbn && /esp8266/i.test(fqbn)) return 8266
  return 3232
}

/** Proje koduna ArduinoOTA iskeleti ekler (mevcut kodu bozmadan). */
export function arduinoOtaKoduEkle(mevcutKod: string): string {
  let kod = mevcutKod
  const includeSatiri = '#include <ArduinoOTA.h>'
  if (!kod.includes(includeSatiri)) {
    const wifiSatiri = '#include <WiFi.h>'
    if (kod.includes(wifiSatiri)) {
      kod = kod.replace(wifiSatiri, `${wifiSatiri}\n${includeSatiri}`)
    } else if (/void\s+setup\s*\(/.test(kod)) {
      kod = kod.replace(/(\bvoid\s+setup\s*\()/, `${includeSatiri}\n\n$1`)
    } else {
      kod = `${includeSatiri}\n\n${kod}`
    }
  }

  if (!/\bArduinoOTA\.begin\s*\(/.test(kod)) {
    const setupMatch = /\bvoid\s+setup\s*\([^)]*\)\s*\{/.exec(kod)
    if (setupMatch) {
      const ek =
        '\n  // OTA kablosuz yükleme\n  ArduinoOTA.setHostname("cloud-ide-cihaz");\n  // Güvenlik için parola önerilir: ArduinoOTA.setPassword("parola");\n  ArduinoOTA.begin();\n'
      const sonIndex = kod.indexOf('}', setupMatch.index + setupMatch[0].length)
      if (sonIndex > -1) {
        kod = `${kod.slice(0, sonIndex)}${ek}${kod.slice(sonIndex)}`
      }
    }
  }

  if (!/\bArduinoOTA\.handle\s*\(/.test(kod)) {
    const loopMatch = /\bvoid\s+loop\s*\([^)]*\)\s*\{/.exec(kod)
    if (loopMatch) {
      const pos = loopMatch.index + loopMatch[0].length
      kod = `${kod.slice(0, pos)}\n  ArduinoOTA.handle();${kod.slice(pos)}`
    }
  }

  return kod
}
