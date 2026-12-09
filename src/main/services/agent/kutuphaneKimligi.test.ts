import { execFile } from 'child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { KutuphaneSembolKaydi, LibraryInfo } from '@shared/types'

vi.mock('electron', () => ({ app: { getPath: () => tmpdir(), getAppPath: () => process.cwd(), isPackaged: false } }))

import { KutuphaneSembolServisi } from '../KutuphaneSembolServisi'
import { stderrdenHatalariCikar } from '../compileInfo'
import { resolveArduinoCliPath } from '../../utils/cliPath'
import { anlamsalDenetle, kutuphaneIpuclari } from './anlamsalDenetim'

/**
 * Kütüphane kimliği: kütüphane kayıtları elle yazılmaz; uygulamanın editör otomatik tamamlaması için
 * kullandığı KutuphaneSembolServisi ile gerçek başlık dosyalarından üretilir.
 */

// DHT sensor library 1.4.x DHT.h ve Servo.h'den kesitler
const DHT_H = `
#ifndef DHT_H
#define DHT_H
#include "Arduino.h"
#define DHT11 11
#define DHT22 22
class DHT {
 public:
  DHT(uint8_t pin, uint8_t type, uint8_t count = 6);
  void begin(uint8_t usec = 55);
  float readTemperature(bool S = false, bool force = false);
  float convertCtoF(float);
  float computeHeatIndex(bool isFahrenheit = true);
  float readHumidity(bool force = false);
  bool read(bool force = false);
 private:
  uint32_t expectPulse(bool level);
};
#endif
`
const SERVO_H = `
class Servo {
public:
  Servo();
  uint8_t attach(int pin);
  uint8_t attach(int pin, int min, int max);
  void detach();
  void write(int value);
  int read();
  bool attached();
};
`

async function kayitlarUret(kok: string, kutuphaneler: Array<{ ad: string; surum: string; dosyalar: Record<string, string> }>): Promise<KutuphaneSembolKaydi[]> {
  const bilgiler: LibraryInfo[] = []
  for (const k of kutuphaneler) {
    const dizin = join(kok, k.ad.replace(/\s/g, '_'))
    mkdirSync(join(dizin, 'src'), { recursive: true })
    for (const [ad, icerik] of Object.entries(k.dosyalar)) writeFileSync(join(dizin, 'src', ad), icerik)
    bilgiler.push({ name: k.ad, version: k.surum, installDir: dizin } as LibraryInfo)
  }
  return (await new KutuphaneSembolServisi({ listLibraries: async () => bilgiler }).sembolleriGetir()).kutuphaneler
}

describe('kutuphaneIpuclari (KutuphaneSembolServisi ile üretilen kayıtlar)', () => {
  let kok = ''
  let kayitlar: KutuphaneSembolKaydi[] = []
  beforeAll(async () => {
    kok = mkdtempSync(join(tmpdir(), 'kutuphane-kimligi-'))
    kayitlar = await kayitlarUret(kok, [
      { ad: 'DHT sensor library', surum: '1.4.6', dosyalar: { 'DHT.h': DHT_H } },
      { ad: 'Servo', surum: '1.2.2', dosyalar: { 'Servo.h': SERVO_H } }
    ])
  })
  afterAll(() => rmSync(kok, { recursive: true, force: true }))

  it('olmayan metot: kurulu sürümün metotlarını, aranana en yakını başta olacak şekilde verir', () => {
    const ip = kutuphaneIpuclari(["'class DHT' has no member named 'readTemp'; did you mean 'readTemperature'?"], '', kayitlar)
    expect(ip).toHaveLength(1)
    expect(ip[0]).toContain("DHT sınıfında 'readTemp' yok (kurulu DHT sensor library 1.4.6)")
    expect(ip[0]).toMatch(/Bu sürümdeki metotlar: float readTemperature\(bool S = false, bool force = false\)/)
    expect(ip[0]).not.toContain('expectPulse') // özel üye listelenmez
  })

  it('yanlış parametre: kurucu ve metot imzalarını verir', () => {
    const kurucu = kutuphaneIpuclari(["no matching function for call to 'DHT::DHT(int)'"], '', kayitlar)
    expect(kurucu[0]).toContain('DHT::DHT için kurulu DHT sensor library 1.4.6 sürümündeki imzalar')
    expect(kurucu[0]).toContain('uint8_t type')
    const metot = kutuphaneIpuclari(["no matching function for call to 'Servo::attach()'"], '', kayitlar)
    expect(metot[0]).toContain('attach(int pin)')
    expect(metot[0]).toContain('attach(int pin, int min, int max)')
  })

  it('eksik include: hangi kütüphane ve başlık olduğunu söyler; include varsa susar', () => {
    expect(kutuphaneIpuclari(["'DHT' does not name a type"], 'void setup(){}', kayitlar)[0]).toContain('#include <DHT.h>')
    expect(kutuphaneIpuclari(["'Servo' was not declared in this scope"], '', kayitlar)[0]).toContain('#include <Servo.h>')
    expect(kutuphaneIpuclari(["'DHT' does not name a type"], '#include "DHT.h"', kayitlar)).toEqual([])
  })

  it('bilinmeyen sınıf ya da kütüphane yoksa hiçbir şey söylemez', () => {
    expect(kutuphaneIpuclari(["'class Foo' has no member named 'bar'"], '', kayitlar)).toEqual([])
    expect(kutuphaneIpuclari(["'class DHT' has no member named 'readTemp'"], '', [])).toEqual([])
  })

  it('anlamsalDenetle kart kimliği olmadan da kütüphane ipucunu üretir', () => {
    const r = anlamsalDenetle({ kaynak: '', hatalar: ["'class DHT' has no member named 'readTemp'"], kimlik: null, kutuphaneler: kayitlar })
    expect(r.ipuclari).toHaveLength(1)
    expect(r.uyarilar).toEqual([])
  })
})

// ── Gerçek kurulu kütüphaneler + gerçek gcc iletileri (yalnızca BILGI_DERLEME=1) ──

const VERI = join(process.env.APPDATA ?? '', 'Cloud IDE', 'arduino-cli-data')
const KUTUPHANELER = join(VERI, 'user', 'libraries')
const etkin = process.env.BILGI_DERLEME === '1' && existsSync(join(KUTUPHANELER, 'DHT_sensor_library')) && existsSync(join(VERI, 'packages', 'arduino'))

describe.runIf(etkin)('kütüphane kimliği: gerçek DHT kütüphanesi ve gerçek derleyici iletileri', () => {
  let cli: string | null = null
  let kayitlar: KutuphaneSembolKaydi[] = []
  const tmp = mkdtempSync(join(tmpdir(), 'kutuphane-gercek-'))
  const yaml = join(tmp, 'arduino-cli.yaml')

  beforeAll(async () => {
    cli = await resolveArduinoCliPath(null)
    if (!cli) throw new Error('arduino-cli bulunamadı')
    writeFileSync(yaml, ['directories:', `  data: '${VERI}'`, `  downloads: '${join(VERI, 'staging')}'`, `  user: '${join(VERI, 'user')}'`, ''].join('\n'))
    const bilgiler = readdirSync(KUTUPHANELER).map((ad) => {
      const ozellik = readFileSync(join(KUTUPHANELER, ad, 'library.properties'), 'utf-8')
      return {
        name: /^name=(.*)$/m.exec(ozellik)?.[1]?.trim() ?? ad,
        version: /^version=(.*)$/m.exec(ozellik)?.[1]?.trim() ?? '',
        installDir: join(KUTUPHANELER, ad)
      } as LibraryInfo
    })
    kayitlar = (await new KutuphaneSembolServisi({ listLibraries: async () => bilgiler }).sembolleriGetir()).kutuphaneler
  })
  afterAll(() => rmSync(tmp, { recursive: true, force: true }))

  async function derleHatalari(kod: string): Promise<string[]> {
    const klasor = join(tmp, `sk${Math.random().toString(36).slice(2, 7)}`)
    mkdirSync(klasor)
    const ad = klasor.split(/[\\/]/).pop()!
    writeFileSync(join(klasor, `${ad}.ino`), kod)
    try {
      await promisify(execFile)(cli!, ['compile', '--fqbn', 'arduino:avr:uno', '--config-file', yaml, klasor], { maxBuffer: 32 * 1024 * 1024 })
      return []
    } catch (e) {
      return stderrdenHatalariCikar((e as { stderr?: string }).stderr ?? '').filter((h) => h.tur === 'error').map((h) => h.mesaj)
    }
  }

  it('olmayan metot (readTemp) → gerçek metot listesi', async () => {
    const kod = '#include <DHT.h>\nDHT dht(2, DHT22);\nvoid setup(){ dht.begin(); }\nvoid loop(){ float t = dht.readTemp(); }\n'
    const hatalar = await derleHatalari(kod)
    expect(hatalar.length).toBeGreaterThan(0)
    const ip = kutuphaneIpuclari(hatalar, kod, kayitlar)
    expect(ip.join('\n'), hatalar.join('\n')).toMatch(/DHT sınıfında 'readTemp' yok[^\n]*readTemperature/)
  }, 180_000)

  it('eksik include → #include <DHT.h>', async () => {
    const kod = 'DHT dht(2, DHT22);\nvoid setup(){ dht.begin(); }\nvoid loop(){}\n'
    const hatalar = await derleHatalari(kod)
    expect(kutuphaneIpuclari(hatalar, kod, kayitlar).join('\n'), hatalar.join('\n')).toContain('#include <DHT.h>')
  }, 180_000)

  it('yanlış kurucu parametresi → kurulu imzalar', async () => {
    const kod = '#include <DHT.h>\nDHT dht;\nvoid setup(){}\nvoid loop(){}\n'
    const hatalar = await derleHatalari(kod)
    expect(kutuphaneIpuclari(hatalar, kod, kayitlar).join('\n'), hatalar.join('\n')).toMatch(/DHT::DHT için[^\n]*uint8_t pin/)
  }, 180_000)
})
