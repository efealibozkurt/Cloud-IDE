import { execFile } from 'child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { promisify } from 'util'
import { afterAll, describe, expect, it } from 'vitest'
import { blokIskeleti, bloklardanKod } from '@shared/bloktanKod'
import { HER_BLOK } from '@shared/bloktanKod.ornek'
import { DERSLER, dersKarti } from '@shared/dersler'
import { tariftenBloklar } from '@shared/blokTarifi'
import { HER_KOMUT } from '@shared/blokTarifi.ornek'
import { turkceKoduCevir } from '@shared/turkceKod'
import { eklentiBasligi, eklentiDogrula, eklentiDosyaAdi, HAZIR_EKLENTILER } from '@shared/eklenti'
import dht from '../../../docs/ornek-eklenti-dht22.json'
import { ornekEklentiProgrami, tumKomutlarProgrami } from '@shared/eklenti.ornek'

/**
 * Türkçe örneği gerçek derleyiciyle derler ve elle yazılmış C++ karşılığıyla karşılaştırır. Yavaştır;
 * yalnızca TURKCE_DERLEME=1 verildiğinde çalışır (Arduino AVR ve Deneyap çekirdekleri kurulu olmalı):
 *   TURKCE_DERLEME=1 npx vitest run src/main/services/turkceKod.derleme.gercek.test.ts
 */

const etkin = process.env.TURKCE_DERLEME === '1'
const CLI = join(process.cwd(), 'resources', 'arduino-cli', process.platform === 'win32' ? 'arduino-cli.exe' : 'arduino-cli')
const UNO = 'arduino:avr:uno'
const DENEYAP = 'deneyap:esp32:deneyapminiv2'
// Bu iki Deneyap kütüphanesi Serial.printf kullanır; AVR'de derlenmez (açıklamalarında da yazar)
const ESP_GEREKTIREN = ['deneyap_role', 'deneyap_kumanda_kolu']

const ORNEK = readFileSync(join(process.cwd(), 'docs', 'ornek-turkce-yanip-sonen.ino'), 'utf-8')

const ELLE_CPP = `
const int SURE = 500;
int sayac = 0;

void yanipSon(int sure) {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(sure);
  digitalWrite(LED_BUILTIN, LOW);
  delay(sure);
}

void setup() {
  Serial.begin(9600);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  yanipSon(SURE);
  sayac++;
  if (sayac == 10) {
    Serial.println("On kez yandı");
    sayac = 0;
  } else {
    Serial.println(sayac);
  }
}
`

const TMP = mkdtempSync(join(tmpdir(), 'cloudide-turkce-'))
afterAll(() => rmSync(TMP, { recursive: true, force: true }))

interface Derleme {
  /** "Sketch uses …" ve "Global variables use …" satırlarındaki bayt sayıları */
  boyutlar: string[]
  klasor: string
}

// Arduino IDE'nin hazır kütüphaneleri (Servo vb.) komut satırındaki arduino-cli'nin varsayılan yolunda değildir
const HAZIR_KUTUPHANELER = join(process.env.LOCALAPPDATA ?? '', 'Arduino15', 'libraries')
// EKLENTI_KUTUPHANELERI: eklenti kütüphanelerinin kurulu olduğu klasörler (noktalı virgülle ayrılır)
const KUTUPHANE_SECENEGI = [HAZIR_KUTUPHANELER, ...(process.env.EKLENTI_KUTUPHANELERI?.split(';') ?? [])]
  .filter((k) => k && existsSync(k))
  .flatMap((k) => ['--libraries', k])

async function derle(kaynak: string, fqbn: string, ekDosyalar: Record<string, string> = {}): Promise<Derleme> {
  const kok = mkdtempSync(join(TMP, 'd-'))
  const sketch = join(kok, 'ornek')
  const klasor = join(kok, 'build')
  mkdirSync(sketch)
  for (const [ad, icerik] of Object.entries(ekDosyalar)) writeFileSync(join(sketch, ad), icerik)
  writeFileSync(join(sketch, 'ornek.ino'), kaynak)
  const { stdout } = await promisify(execFile)(CLI, ['compile', '--fqbn', fqbn, ...KUTUPHANE_SECENEGI, '--build-path', klasor, sketch], {
    maxBuffer: 20 * 1024 * 1024
  })
  return { boyutlar: stdout.match(/(?<=uses? )\d+(?= bytes)/g) ?? [], klasor }
}

function turkceden(kaynak: string): string {
  const { kod, hatalar } = turkceKoduCevir(kaynak)
  expect(hatalar).toEqual([])
  return kod
}

describe.runIf(etkin)('Türkçe kod gerçek derleyiciyle', () => {
  it('Uno: elle yazılan C++ ile birebir aynı ikili dosyayı üretir', { timeout: 300_000 }, async () => {
    const turkce = await derle(turkceden(ORNEK), UNO)
    const elle = await derle(ELLE_CPP, UNO)
    const hex = (d: Derleme): string => readFileSync(join(d.klasor, 'ornek.ino.hex'), 'utf-8')
    expect(hex(turkce)).toBe(hex(elle))
    console.log('Uno boyutları (program, değişken):', turkce.boyutlar, elle.boyutlar)
  })

  it('Deneyap Mini v2: aynı program ve bellek boyutunu üretir', { timeout: 900_000 }, async () => {
    const turkce = await derle(turkceden(ORNEK), DENEYAP)
    const elle = await derle(ELLE_CPP, DENEYAP)
    expect(turkce.boyutlar).toHaveLength(2)
    expect(turkce.boyutlar).toEqual(elle.boyutlar)
    console.log('Deneyap boyutları (program, değişken):', turkce.boyutlar, elle.boyutlar)
  })

  it('Uno: Servo, Wire ve EEPROM kütüphaneleriyle derlenir', { timeout: 300_000 }, async () => {
    const kaynak = `
#include <Servo.h>
#include <Wire.h>
#include <EEPROM.h>

Servo kol;
tam açı = 90;

boş kurulum() {
  kol.attach(9);
  Wire.begin();
  açı = EEPROM.read(0);
}

boş döngü() {
  kol.write(sınırla(açı, 0, 180));
  bekle(1000);
}
`
    expect((await derle(turkceden(kaynak), UNO)).boyutlar).toHaveLength(2)
  })

  it('Deneyap Mini v2: WiFi kütüphanesiyle derlenir', { timeout: 900_000 }, async () => {
    const kaynak = `
#include <WiFi.h>

boş kurulum() {
  Seri.başlat(115200);
  WiFi.begin("ag", "parola");
  sürece (WiFi.status() != WL_CONNECTED) {
    bekle(500);
  }
  Seri.satırYaz(WiFi.localIP());
}

boş döngü() {}
`
    expect((await derle(turkceden(kaynak), DENEYAP)).boyutlar).toHaveLength(2)
  })

  it.each([UNO, DENEYAP])('%s: blokların ürettiği kod derlenir', { timeout: 900_000 }, async (fqbn) => {
    for (const durum of [HER_BLOK, blokIskeleti(), tariftenBloklar(HER_KOMUT)]) {
      expect((await derle(turkceden(bloklardanKod(durum)), fqbn)).boyutlar).toHaveLength(2)
    }
  })

  // Uno'da 2 KB RAM var; OLED arabelleği ile servo birlikte sığmalı. ESP32 için ESP32Servo kurulu olmalı
  it.each([UNO])('%s: eklenti bloklarının ürettiği kod derlenir', { timeout: 900_000 }, async (fqbn) => {
    const basliklar = Object.fromEntries(HAZIR_EKLENTILER.map((e) => [eklentiDosyaAdi(e.id), eklentiBasligi(e)]))
    const { boyutlar } = await derle(turkceKoduCevir(bloklardanKod(ornekEklentiProgrami())).kod, fqbn, basliklar)
    expect(boyutlar.length).toBeGreaterThan(0)
  })

  it.each([DENEYAP])('%s: OLED eklentisi derlenir', { timeout: 900_000 }, async (fqbn) => {
    const durum = ornekEklentiProgrami()
    durum.eklentiler = durum.eklentiler?.filter((e) => e.id !== 'servo')
    const basliklar = Object.fromEntries(HAZIR_EKLENTILER.map((e) => [eklentiDosyaAdi(e.id), eklentiBasligi(e)]))
    // Servo blokları tanımsız kalır; OLED'e servo açısı yazdıran satır bu programda boş metin olur
    const { boyutlar } = await derle(turkceKoduCevir(bloklardanKod(durum)).kod, fqbn, basliklar)
    expect(boyutlar.length).toBeGreaterThan(0)
  })

  // Her eklentinin kütüphanesi kurulu olmalı (EKLENTI_KUTUPHANELERI)
  it.each([UNO, DENEYAP].flatMap((fqbn) => HAZIR_EKLENTILER.filter((e) => e.id !== 'servo' && !(fqbn === UNO && ESP_GEREKTIREN.includes(e.id))).map((e) => [e.id, fqbn, e] as const)))(
    '%s eklentisinin bütün komutları %s için derlenir',
    { timeout: 900_000 },
    async (_id, fqbn, e) => {
      const kod = turkceKoduCevir(bloklardanKod(tumKomutlarProgrami(e))).kod
      expect((await derle(kod, fqbn, { [eklentiDosyaAdi(e.id)]: eklentiBasligi(e) })).boyutlar).toHaveLength(2)
    }
  )

  // "DHT sensor library" kurulu olmalı
  it.each([UNO, DENEYAP])('%s: belgedeki örnek eklenti derlenir', { timeout: 900_000 }, async (fqbn) => {
    const e = eklentiDogrula(dht)
    const kod = bloklardanKod({
      eklentiler: [e],
      blocks: {
        blocks: [
          {
            type: 'bi_dongu',
            inputs: { GOVDE: { block: { type: 'bi_yazdir', inputs: { DEGER: { block: { type: 'ek.dht22.sıcaklık' } } } } } }
          }
        ]
      }
    })
    const { boyutlar } = await derle(turkceKoduCevir(kod).kod, fqbn, { [eklentiDosyaAdi(e.id)]: eklentiBasligi(e) })
    expect(boyutlar.length).toBeGreaterThan(0)
  })

  it.each([UNO, DENEYAP])('%s: hazır derslerin çözümleri derlenir', { timeout: 1_800_000 }, async (fqbn) => {
    for (const ders of DERSLER) {
      const { cozum } = ders.icerik(dersKarti(fqbn))
      expect((await derle(turkceden(cozum), fqbn)).boyutlar, ders.id).toHaveLength(2)
    }
  })
})
